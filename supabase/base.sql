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

-- Parties classées ou amicales.
alter table public.games add column if not exists rated boolean not null default true;
alter table public.queue add column if not exists rated boolean not null default true;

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
drop function if exists public.new_game(uuid, uuid, int, int, boolean);
drop function if exists public.seek(uuid, int, int);
create or replace function public.new_game(a uuid, b uuid, p_base int, p_inc int, shuffle boolean, p_rated boolean default true) returns uuid
language plpgsql set search_path = '' as $$
declare g uuid; w uuid := a; n uuid := b;
begin
  if shuffle and random() < 0.5 then w := b; n := a; end if;
  insert into public.games (white, black, base, inc, rated, white_ms, black_ms, status, white_elo, black_elo)
  values (w, n, p_base, p_inc, p_rated, p_base * 1000, p_base * 1000, case when a is null or b is null then 'waiting' else 'active' end,
    (select elo from public.profiles where id = w), (select elo from public.profiles where id = n))
  returning id into g;
  return g;
end $$;

-- Cherche un adversaire proche. L'écart accepté grandit avec l'attente : 100, puis 20 points par seconde.
create or replace function public.seek(me uuid, p_base int, p_inc int, p_rated boolean default true) returns uuid
language plpgsql set search_path = '' as $$
declare mine public.queue; other uuid; g uuid; my_elo int;
begin
  perform pg_advisory_xact_lock(7201);
  delete from public.queue where seen < now() - interval '12 seconds';
  select * into mine from public.queue where id = me;
  if mine.game is not null then
    delete from public.queue where id = me;
    -- Une partie déjà finie ne doit pas revenir quand on cherche un nouvel adversaire.
    if exists (select 1 from public.games where id = mine.game and status = 'active') then return mine.game; end if;
  end if;
  insert into public.queue (id, base, inc, rated) values (me, p_base, p_inc, p_rated)
    on conflict (id) do update set seen = now(), base = p_base, inc = p_inc, rated = p_rated,
      since = case when public.queue.base = p_base and public.queue.inc = p_inc and public.queue.rated = p_rated then public.queue.since else now() end
    returning * into mine;
  select elo into my_elo from public.profiles where id = me;
  select q.id into other from public.queue q join public.profiles p on p.id = q.id
    where q.id <> me and q.game is null and q.base = p_base and q.inc = p_inc and q.rated = p_rated
      and abs(p.elo - my_elo) <= 100 + 20 * extract(epoch from now() - least(q.since, mine.since))
    order by abs(p.elo - my_elo), q.since limit 1;
  if other is null then return null; end if;
  g := public.new_game(me, other, p_base, p_inc, true, p_rated);
  delete from public.queue where id = me;
  update public.queue set game = g, seen = now() + interval '20 seconds' where id = other;
  return g;
end $$;

-- Poids d'une partie dans le classement. Très fort au début, pour trouver vite le vrai niveau d'un nouveau joueur.
create or replace function public.weight(games int) returns int language sql immutable set search_path = '' as $$
  select case when games < 3 then 240 when games < 6 then 160 when games < 10 then 80 when games < 20 then 40 else 20 end
$$;

-- Enregistre un changement si la partie n'a pas bougé entre-temps, et met à jour les classements à la fin.
create or replace function public.save_game(g uuid, v int, p jsonb) returns boolean
language plpgsql set search_path = '' as $$
declare o public.games; n public.games; ew float; sw float; dw int; db int; gw int; gb int;
begin
  select * into o from public.games where id = g for update;
  if not found or o.version <> v then return false; end if;
  n := jsonb_populate_record(o, p);
  if o.status = 'active' and n.status = 'over' and n.reason <> 'cancelled' and o.rated and n.white is not null and n.black is not null then
    select elo, games into n.white_elo, gw from public.profiles where id = n.white;
    select elo, games into n.black_elo, gb from public.profiles where id = n.black;
    ew := 1 / (1 + power(10, (n.black_elo - n.white_elo) / 400.0));
    sw := case n.winner when 'w' then 1 when 'b' then 0 else 0.5 end;
    dw := round(public.weight(gw) * (sw - ew));
    db := round(public.weight(gb) * (ew - sw));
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

revoke all on function public.new_game, public.seek, public.save_game, public.weight from public, anon, authenticated;
grant execute on function public.new_game, public.seek, public.save_game, public.weight to service_role;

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

-- Amis. Une seule ligne par paire : « a » a demandé, « b » accepte. Lecture et écriture passent par les trois fonctions ci-dessous.
create table if not exists public.friends (
  a uuid not null references public.profiles on delete cascade,
  b uuid not null references public.profiles on delete cascade,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (a, b), check (a <> b)
);
create unique index if not exists friends_pair on public.friends (least(a, b), greatest(a, b));
create index if not exists friends_b on public.friends (b);
create table if not exists public.presence (id uuid primary key references public.profiles on delete cascade, seen timestamptz not null default now());
alter table public.friends enable row level security;
alter table public.presence enable row level security;
revoke all on public.friends, public.presence from anon, authenticated;
grant all on public.friends, public.presence to service_role;

-- Défi adressé à un ami : lui seul peut le voir et l'accepter.
alter table public.games add column if not exists invited uuid references public.profiles on delete cascade;
create index if not exists games_invited on public.games (invited) where status = 'waiting';
drop policy if exists "mes parties" on public.games;
create policy "mes parties" on public.games for select to authenticated using ((select auth.uid()) in (white, black, invited));

-- Renvoie « asked », « friends », ou la raison du refus.
create or replace function public.friend_add(p_pseudo text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); other uuid; f public.friends;
begin
  if not exists (select 1 from public.profiles where id = me) then return 'Choisis d’abord ton pseudo.'; end if;
  select id into other from public.profiles where lower(pseudo) = lower(trim(p_pseudo));
  if other is null then return 'Aucun joueur ne porte ce pseudo.'; end if;
  if other = me then return 'C’est ton propre pseudo.'; end if;
  perform pg_advisory_xact_lock(hashtext(least(me, other)::text || greatest(me, other)::text));
  select * into f from public.friends where (a = me and b = other) or (a = other and b = me);
  if f.accepted then return 'Vous êtes déjà amis.'; end if;
  if f.a = me then return 'Ta demande est déjà envoyée.'; end if;
  if f.a = other then update public.friends set accepted = true where a = other and b = me; return 'friends'; end if;
  if (select count(*) from public.friends where a = me and not accepted) >= 30 then return 'Tu as déjà 30 demandes en attente.'; end if;
  insert into public.friends (a, b) values (me, other);
  return 'asked';
end $$;

-- Retire un ami, refuse une demande ou annule la sienne.
create or replace function public.friend_remove(other uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friends where (a = auth.uid() and b = other) or (a = other and b = auth.uid());
$$;

-- Ma liste, et ma présence au passage. Seuls les amis acceptés voient si je suis là.
create or replace function public.friend_list() returns table (id uuid, pseudo text, country text, elo int, state text)
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if not exists (select 1 from public.profiles p where p.id = me) then return; end if;
  insert into public.presence as x (id) values (me) on conflict on constraint presence_pkey do update set seen = now() where x.seen < now() - interval '3 seconds';
  return query
    select p.id, p.pseudo, p.country, p.elo, case
      when not f.accepted then case when f.a = me then 'sent' else 'received' end
      when exists (select 1 from public.games g where g.status = 'active' and p.id in (g.white, g.black)
        and g.last_at > now() - interval '30 minutes') then 'playing'
      when s.seen > now() - interval '75 seconds' then 'online' else 'offline' end
    from public.friends f join public.profiles p on p.id = case when f.a = me then f.b else f.a end
    left join public.presence s on s.id = p.id
    where me in (f.a, f.b) order by lower(p.pseudo);
end $$;
revoke all on function public.friend_add, public.friend_remove, public.friend_list from public, anon;
grant execute on function public.friend_add, public.friend_remove, public.friend_list to authenticated;

-- Photos de profil. Une photo n'est visible des autres qu'une fois acceptée par un administrateur.
alter table public.profiles add column if not exists avatar text;
alter table public.profiles add column if not exists banned boolean not null default false;
alter table public.profiles add column if not exists admin boolean not null default false;
create table if not exists public.photos (id uuid primary key references public.profiles on delete cascade, image text not null, created_at timestamptz not null default now());
alter table public.photos enable row level security;
revoke all on public.photos from anon, authenticated;
grant select on public.photos to authenticated;
grant all on public.photos to service_role;
drop policy if exists "ma photo" on public.photos;
create policy "ma photo" on public.photos for select to authenticated using (id = (select auth.uid()));
drop policy if exists "publier la sienne" on public.lessons;
create policy "publier la sienne" on public.lessons for insert to authenticated
  with check (author = (select auth.uid()) and not (select banned from public.profiles where id = (select auth.uid())));

-- Tournois à double élimination : deux défaites et c'est fini. Tout passe par la fonction « partie ».
create table if not exists public.cups (
  id uuid primary key default gen_random_uuid(),
  key text unique,                      -- tournois du soir : une seule fois par date
  name text not null,
  base int not null, inc int not null,
  starts_at timestamptz not null,
  status text not null default 'open' check (status in ('open', 'live', 'over', 'off')),
  round int not null default 0,
  winner uuid references public.profiles on delete set null,
  creator uuid references public.profiles on delete set null
);
create table if not exists public.cup_players (
  cup uuid references public.cups on delete cascade,
  player uuid references public.profiles on delete cascade,
  losses int not null default 0, byes int not null default 0, place int,
  seen timestamptz not null default now(),
  primary key (cup, player)
);
create index if not exists cup_players_player on public.cup_players (player);
alter table public.games add column if not exists cup uuid references public.cups on delete set null;
alter table public.games add column if not exists round int;
create index if not exists games_cup on public.games (cup, round) where cup is not null;
alter table public.cups enable row level security;
alter table public.cup_players enable row level security;
revoke all on public.cups, public.cup_players from anon, authenticated;
grant all on public.cups, public.cup_players to service_role;

-- S'inscrire, dans la limite de 128 joueurs.
create or replace function public.cup_join(c uuid, me uuid) returns text language plpgsql set search_path = '' as $$
declare x public.cups;
begin
  select * into x from public.cups where id = c for update;
  if x.status is distinct from 'open' or x.starts_at <= now() then return 'Les inscriptions sont fermées.'; end if;
  if (select count(*) from public.cup_players where cup = c) >= 128 then return 'Ce tournoi est complet.'; end if;
  insert into public.cup_players (cup, player) values (c, me) on conflict (cup, player) do update set seen = now();
  return null;
end $$;
-- Passe au tour suivant en une seule fois. Renvoie faux si quelqu'un l'a déjà fait.
create or replace function public.cup_step(c uuid, r int, p_players jsonb, p_pairs jsonb, p_status text, p_winner uuid) returns boolean
language plpgsql set search_path = '' as $$
declare x public.cups; p jsonb; g uuid;
begin
  update public.cups set round = r + 1, status = p_status, winner = p_winner where id = c and round = r and status in ('open', 'live') returning * into x;
  if not found then return false; end if;
  delete from public.cup_players where cup = c and not exists (select 1 from jsonb_array_elements(p_players) e where (e ->> 'player')::uuid = player);
  update public.cup_players q set losses = (e ->> 'losses')::int, byes = (e ->> 'byes')::int, place = (e ->> 'place')::int
    from jsonb_array_elements(p_players) e where q.cup = c and q.player = (e ->> 'player')::uuid;
  for p in select * from jsonb_array_elements(p_pairs) loop
    g := public.new_game((p ->> 0)::uuid, (p ->> 1)::uuid, x.base, x.inc, false, false);
    update public.games set cup = c, round = r + 1 where id = g;
  end loop;
  return true;
end $$;
revoke all on function public.cup_join, public.cup_step from public, anon, authenticated;
grant execute on function public.cup_join, public.cup_step to service_role;

-- Regarder : les parties classées et de tournoi, en lecture seule, sans rien d'autre que le jeu.
create or replace function public.watch(p_id uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('now', extract(epoch from now()) * 1000, 'games', coalesce(jsonb_agg(x.g order by x.live desc, x.created_at desc), '[]'))
  from (
    select g.status = 'active' as live, g.created_at, jsonb_build_object(
      'id', g.id, 'base', g.base, 'inc', g.inc, 'moves', to_jsonb(g.moves), 'white_ms', g.white_ms, 'black_ms', g.black_ms,
      'last_at', g.last_at, 'status', g.status, 'winner', g.winner, 'reason', g.reason, 'cup', g.cup is not null,
      'white', (select jsonb_build_object('pseudo', p.pseudo, 'country', p.country, 'avatar', p.avatar, 'elo', g.white_elo) from public.profiles p where p.id = g.white),
      'black', (select jsonb_build_object('pseudo', p.pseudo, 'country', p.country, 'avatar', p.avatar, 'elo', g.black_elo) from public.profiles p where p.id = g.black)) as g
    from public.games g
    where (p_id is null or g.id = p_id) and (g.rated or g.cup is not null) and g.invited is null
      and (g.status = 'active' or (g.status = 'over' and cardinality(g.moves) >= 10))
    order by (g.status = 'active') desc, g.created_at desc limit 24
  ) x
$$;
revoke all on function public.watch from public, anon;
grant execute on function public.watch to authenticated;

-- Progression sauvegardée : chacun ne lit et n'écrit que la sienne. `version` évite que deux appareils s'effacent l'un l'autre.
create table if not exists public.saves (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 1500000),
  version int not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.saves enable row level security;
revoke all on public.saves from anon, authenticated;
grant select, insert, update on public.saves to authenticated;
grant all on public.saves to service_role;
drop policy if exists "ma progression" on public.saves;
create policy "ma progression" on public.saves for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Rappels sur le téléphone. Tout passe par la fonction « rappels » : aucun accès direct depuis le navigateur.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
create table if not exists public.devices (
  endpoint text primary key check (length(endpoint) < 1000),
  player uuid not null references auth.users on delete cascade,
  p256dh text not null, auth text not null,
  tz text not null, hour int not null check (hour between 0 and 23),
  daily boolean not null default true, duels boolean not null default true, week boolean not null default true,
  sent date
);
create index if not exists devices_player on public.devices (player);
create table if not exists public.push_keys (one boolean primary key default true check (one), public text, private text, secret text not null default encode(extensions.gen_random_bytes(32), 'hex'));
insert into public.push_keys default values on conflict do nothing;
alter table public.devices enable row level security;
alter table public.push_keys enable row level security;
revoke all on public.devices, public.push_keys from anon, authenticated;
grant all on public.devices, public.push_keys to service_role;

-- Appelle la fonction « rappels » sans attendre sa réponse.
create or replace function public.remind(b jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(url := 'https://raozeextmamqrqxcnblo.supabase.co/functions/v1/rappels', body := b,
    headers := jsonb_build_object('content-type', 'application/json', 'x-rappels', (select secret from public.push_keys)));
end $$;
revoke all on function public.remind from public, anon, authenticated;

-- Un ami te défie, ou quelqu'un rejoint la partie que tu proposais. Un rappel raté ne bloque jamais une partie.
create or replace function public.remind_game() returns trigger
language plpgsql security definer set search_path = '' as $$
declare host uuid := coalesce(old.white, old.black); who text;
begin
  if new.status = 'waiting' and new.invited is not null and old.invited is null then
    select pseudo into who from public.profiles where id = host;
    perform public.remind(jsonb_build_object('player', new.invited, 'title', who || ' te défie', 'body', 'Le défi reste ouvert deux minutes.', 'url', '/#invitation=' || new.id, 'tag', 'defi'));
  elsif old.status = 'waiting' and new.status = 'active' and host is not null then
    select pseudo into who from public.profiles where id = case when new.white = host then new.black else new.white end;
    perform public.remind(jsonb_build_object('player', host, 'title', who || ' a rejoint ta partie', 'body', case when new.white = host then 'À toi de jouer !' else 'La partie commence.' end, 'url', '/#en-ligne', 'tag', 'defi'));
  end if;
  return new;
exception when others then return new;
end $$;
revoke all on function public.remind_game from public, anon, authenticated;
drop trigger if exists remind_game on public.games;
create trigger remind_game after update on public.games for each row
  when (old.status = 'waiting') execute function public.remind_game();
select cron.schedule('rappels', '1 * * * *', $$select public.remind('{"tick": true}')$$);
