-- À coller dans Supabase : SQL Editor, New query, Run. Peut être relancé sans risque.

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  pseudo text not null check (pseudo ~ '^[A-Za-z0-9_-]{3,16}$'),
  country text not null check (country ~ '^[a-z]{2}$'),
  elo int not null default 1200,
  games int not null default 0
);
create unique index if not exists profiles_pseudo on public.profiles (lower(pseudo));

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  white uuid references public.profiles on delete set null,
  black uuid references public.profiles on delete set null,
  base int not null,                    -- secondes par joueur
  inc int not null,                     -- secondes ajoutées par coup
  moves text[] not null default '{}',
  white_ms int not null,
  black_ms int not null,
  last_at timestamptz not null default now(), -- début du tour en cours
  status text not null default 'active' check (status in ('waiting', 'active', 'over')),
  winner text check (winner in ('w', 'b')),
  reason text,                          -- mate, resign, time, draw..., cancelled
  draw_by text check (draw_by in ('w', 'b')),
  rematch_by text check (rematch_by in ('w', 'b')),
  rematch_id uuid,
  white_elo int, black_elo int,         -- classements au début de la partie
  white_delta int, black_delta int,
  version int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists games_white on public.games (white, status);
create index if not exists games_black on public.games (black, status);

create table if not exists public.queue (
  id uuid primary key references public.profiles on delete cascade,
  base int not null, inc int not null,
  since timestamptz not null default now(),
  seen timestamptz not null default now(),
  game uuid
);

-- Le navigateur peut seulement lire. Toute écriture passe par la fonction « partie ».
alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.queue enable row level security;
revoke all on public.profiles, public.games, public.queue from anon, authenticated;
grant select on public.profiles, public.games to authenticated;
grant all on public.profiles, public.games, public.queue to service_role;
drop policy if exists "profils visibles" on public.profiles;
create policy "profils visibles" on public.profiles for select to authenticated using (true);
drop policy if exists "mes parties" on public.games;
create policy "mes parties" on public.games for select to authenticated using ((select auth.uid()) in (white, black));

do $$ begin
  alter publication supabase_realtime add table public.games;
exception when duplicate_object then null; end $$;

-- Crée une partie entre deux joueurs, couleurs tirées au sort si demandé.
create or replace function public.new_game(a uuid, b uuid, p_base int, p_inc int, shuffle boolean) returns uuid
language plpgsql set search_path = '' as $$
declare g uuid; w uuid := a; n uuid := b;
begin
  if shuffle and random() < 0.5 then w := b; n := a; end if;
  insert into public.games (white, black, base, inc, white_ms, black_ms, status, white_elo, black_elo)
  values (w, n, p_base, p_inc, p_base * 1000, p_base * 1000, case when a is null or b is null then 'waiting' else 'active' end,
    (select elo from public.profiles where id = w), (select elo from public.profiles where id = n))
  returning id into g;
  return g;
end $$;

-- Cherche un adversaire proche. L'écart accepté grandit avec l'attente : 100, puis 20 points par seconde.
create or replace function public.seek(me uuid, p_base int, p_inc int) returns uuid
language plpgsql set search_path = '' as $$
declare mine public.queue; other uuid; g uuid; my_elo int;
begin
  perform pg_advisory_xact_lock(7201);
  delete from public.queue where seen < now() - interval '12 seconds';
  select * into mine from public.queue where id = me;
  if mine.game is not null then delete from public.queue where id = me; return mine.game; end if;
  insert into public.queue (id, base, inc) values (me, p_base, p_inc)
    on conflict (id) do update set seen = now(), base = p_base, inc = p_inc,
      since = case when public.queue.base = p_base and public.queue.inc = p_inc then public.queue.since else now() end
    returning * into mine;
  select elo into my_elo from public.profiles where id = me;
  select q.id into other from public.queue q join public.profiles p on p.id = q.id
    where q.id <> me and q.game is null and q.base = p_base and q.inc = p_inc
      and abs(p.elo - my_elo) <= 100 + 20 * extract(epoch from now() - least(q.since, mine.since))
    order by abs(p.elo - my_elo), q.since limit 1;
  if other is null then return null; end if;
  g := public.new_game(me, other, p_base, p_inc, true);
  delete from public.queue where id = me;
  update public.queue set game = g, seen = now() + interval '20 seconds' where id = other;
  return g;
end $$;

-- Enregistre un changement si la partie n'a pas bougé entre-temps, et met à jour les classements à la fin.
create or replace function public.save_game(g uuid, v int, p jsonb) returns boolean
language plpgsql set search_path = '' as $$
declare o public.games; n public.games; ew float; sw float; dw int; db int; gw int; gb int;
begin
  select * into o from public.games where id = g for update;
  if not found or o.version <> v then return false; end if;
  n := jsonb_populate_record(o, p);
  if o.status = 'active' and n.status = 'over' and n.reason <> 'cancelled' and n.white is not null and n.black is not null then
    select elo, games into n.white_elo, gw from public.profiles where id = n.white;
    select elo, games into n.black_elo, gb from public.profiles where id = n.black;
    ew := 1 / (1 + power(10, (n.black_elo - n.white_elo) / 400.0));
    sw := case n.winner when 'w' then 1 when 'b' then 0 else 0.5 end;
    dw := round((case when gw < 20 then 40 else 20 end) * (sw - ew));
    db := round((case when gb < 20 then 40 else 20 end) * (ew - sw));
    n.white_delta := dw; n.black_delta := db;
    update public.profiles set elo = greatest(100, elo + dw), games = games + 1 where id = n.white;
    update public.profiles set elo = greatest(100, elo + db), games = games + 1 where id = n.black;
  end if;
  update public.games set white = n.white, black = n.black, moves = n.moves, white_ms = n.white_ms, black_ms = n.black_ms,
    last_at = n.last_at, status = n.status, winner = n.winner, reason = n.reason, draw_by = n.draw_by, rematch_by = n.rematch_by,
    rematch_id = n.rematch_id, white_elo = n.white_elo, black_elo = n.black_elo, white_delta = n.white_delta,
    black_delta = n.black_delta, version = v + 1 where id = g;
  return true;
end $$;

revoke all on function public.new_game, public.seek, public.save_game from public, anon, authenticated;
grant execute on function public.new_game, public.seek, public.save_game to service_role;

-- Leçons écrites par les joueurs. Chacun publie et retire les siennes ; trois signalements masquent une leçon.
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  author uuid not null default auth.uid() references public.profiles on delete cascade,
  title text not null check (char_length(title) between 3 and 60),
  steps jsonb not null check (jsonb_typeof(steps) = 'array' and length(steps::text) < 40000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists lessons_recent on public.lessons (created_at desc);
create index if not exists lessons_author on public.lessons (author);
create table if not exists public.lesson_reports (
  lesson uuid references public.lessons on delete cascade,
  reporter uuid default auth.uid() references public.profiles on delete cascade,
  primary key (lesson, reporter)
);
alter table public.lessons enable row level security;
alter table public.lesson_reports enable row level security;
revoke all on public.lessons, public.lesson_reports from anon, authenticated;
grant select, delete, insert (title, steps) on public.lessons to authenticated;
grant insert (lesson) on public.lesson_reports to authenticated;
grant all on public.lessons, public.lesson_reports to service_role;
drop policy if exists "leçons visibles" on public.lessons;
create policy "leçons visibles" on public.lessons for select to authenticated using (not hidden or author = (select auth.uid()));
drop policy if exists "publier la sienne" on public.lessons;
create policy "publier la sienne" on public.lessons for insert to authenticated with check (author = (select auth.uid()));
drop policy if exists "retirer la sienne" on public.lessons;
create policy "retirer la sienne" on public.lessons for delete to authenticated using (author = (select auth.uid()));
drop policy if exists "signaler" on public.lesson_reports;
create policy "signaler" on public.lesson_reports for insert to authenticated with check (reporter = (select auth.uid()));

create or replace function public.lesson_limit() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.author::text));
  if (select count(*) from public.lessons where author = new.author) >= 30 then raise exception 'trop de leçons'; end if;
  return new;
end $$;
create or replace function public.lesson_hide() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.lessons set hidden = true where id = new.lesson
    and (select count(*) from public.lesson_reports where lesson = new.lesson) >= 3;
  return new;
end $$;
revoke all on function public.lesson_limit, public.lesson_hide from public, anon, authenticated;
drop trigger if exists lesson_limit on public.lessons;
create trigger lesson_limit before insert on public.lessons for each row execute function public.lesson_limit();
drop trigger if exists lesson_hide on public.lesson_reports;
create trigger lesson_hide after insert on public.lesson_reports for each row execute function public.lesson_hide();
