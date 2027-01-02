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

-- Poids d'une partie dans le classement. Très fort au début, pour trouver vite le vrai niveau d'un nouveau joueur.
create or replace function public.weight(games int) returns int language sql immutable set search_path = '' as $$
  select case when games < 3 then 240 when games < 6 then 160 when games < 10 then 80 when games < 20 then 40 else 20 end
$$;

revoke all on function public.weight from public, anon, authenticated;
grant execute on function public.weight to service_role;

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

-- Retire un ami, refuse une demande ou annule la sienne.
create or replace function public.friend_remove(other uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friends where (a = auth.uid() and b = other) or (a = other and b = auth.uid());
$$;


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

-- Tournois en arène : une heure, on entre et on sort quand on veut, on enchaîne les duels. Victoire 3 points, nulle 2, défaite 1.
create table if not exists public.cups (
  id uuid primary key default gen_random_uuid(),
  key text unique,                      -- tournois du soir : une seule fois par date
  name text not null,
  base int not null, inc int not null,
  starts_at timestamptz not null,
  status text not null default 'open' check (status in ('open', 'live', 'over', 'off')),   -- « open » jusqu'au résultat final
  winner uuid references public.profiles on delete set null,
  creator uuid references public.profiles on delete set null
);
alter table public.cups add column if not exists ends_at timestamptz;
update public.cups set ends_at = starts_at + interval '1 hour' where ends_at is null;
alter table public.cups alter column ends_at set not null;
alter table public.cups drop column if exists round;
create table if not exists public.cup_players (
  cup uuid references public.cups on delete cascade,
  player uuid references public.profiles on delete cascade,
  seen timestamptz not null default now(),
  primary key (cup, player)
);
alter table public.cup_players drop column if exists losses, drop column if exists byes, drop column if exists place;
alter table public.cup_players add column if not exists points int not null default 0, add column if not exists games int not null default 0,
  add column if not exists waiting boolean not null default false, add column if not exists last_foe uuid;
create index if not exists cup_players_player on public.cup_players (player);
create index if not exists cups_open on public.cups (ends_at) where status = 'open';
alter table public.games add column if not exists cup uuid references public.cups on delete set null;
alter table public.games add column if not exists round int;
create index if not exists games_cup on public.games (cup, round) where cup is not null;
alter table public.cups enable row level security;
alter table public.cup_players enable row level security;
revoke all on public.cups, public.cup_players from anon, authenticated;
grant all on public.cups, public.cup_players to service_role;
drop function if exists public.cup_join(uuid, uuid);
drop function if exists public.cup_step(uuid, int, jsonb, jsonb, text, uuid);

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

select cron.schedule('rappels', '1 * * * *', $$select public.remind('{"tick": true}')$$);

-- ── Télépathie, parties lentes, messages ────────────────────────────────────
-- `mode` : tele = on devine le coup de l'autre. `days` : partie lente, un délai en jours par coup.
alter table public.games add column if not exists mode text not null default 'classic' check (mode in ('classic', 'tele'));
alter table public.games add column if not exists days int check (days in (1, 3));
alter table public.games add column if not exists reads int[] not null default '{}';   -- numéros des coups devinés
alter table public.games add column if not exists times int[] not null default '{}';   -- temps mis pour chaque coup, en ms
alter table public.games add column if not exists say int;                              -- message × 2, plus 1 si ce sont les Noirs
alter table public.games add column if not exists say_at timestamptz;
alter table public.queue add column if not exists mode text not null default 'classic';
alter table public.profiles add column if not exists tele_elo int not null default 1200;
alter table public.profiles add column if not exists tele_games int not null default 0;
alter table public.profiles add column if not exists tele_reads int not null default 0;
alter table public.profiles add column if not exists plus_until timestamptz;
create index if not exists games_slow on public.games (days, created_at) where status = 'waiting' and days is not null;
-- Une prédiction reste secrète : personne ne peut la lire depuis le navigateur, pas même l'adversaire.
create table if not exists public.guesses (game uuid references public.games on delete cascade, n int not null, move text not null, primary key (game, n));
alter table public.guesses enable row level security;
revoke all on public.guesses from anon, authenticated;
grant all on public.guesses to service_role;

-- ── Bloquer et signaler ─────────────────────────────────────────────────────
create table if not exists public.blocks (a uuid not null references public.profiles on delete cascade, b uuid not null references public.profiles on delete cascade, primary key (a, b), check (a <> b));
create index if not exists blocks_b on public.blocks (b);
alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;
grant all on public.blocks to service_role;
create or replace function public.apart(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.blocks where (a = x and b = y) or (a = y and b = x))
$$;

-- ── Clubs ───────────────────────────────────────────────────────────────────
create table if not exists public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name ~ '^[[:alnum:]][[:alnum:] ''’-]{1,22}[[:alnum:]]$'),
  tag text not null check (tag ~ '^[A-Z0-9]{2,4}$'),
  about text not null default '' check (char_length(about) <= 140),
  color int not null default 0 check (color between 0 and 7),
  created_at timestamptz not null default now()
);
create unique index if not exists clubs_name on public.clubs (lower(name));
create unique index if not exists clubs_tag on public.clubs (tag);
create table if not exists public.club_members (
  player uuid primary key references public.profiles on delete cascade,   -- un seul club à la fois
  club uuid not null references public.clubs on delete cascade,
  chief boolean not null default false,
  joined_at timestamptz not null default now()
);
create index if not exists club_members_club on public.club_members (club);
-- Tournois entre clubs. `host` vide : tournoi officiel, le seul qui compte pour le classement du mois.
create table if not exists public.wars (
  id uuid primary key default gen_random_uuid(),
  key text unique, name text not null,
  host uuid references public.clubs on delete cascade,
  rival uuid references public.clubs on delete cascade,                   -- réservé à ce club ; vide : ouvert à tous
  base int not null, inc int not null,
  starts_at timestamptz not null, ends_at timestamptz not null
);
create index if not exists wars_when on public.wars (ends_at);
create index if not exists wars_host on public.wars (host);
create index if not exists wars_rival on public.wars (rival);
create table if not exists public.war_players (
  war uuid references public.wars on delete cascade, player uuid references public.profiles on delete cascade,
  club uuid not null references public.clubs on delete cascade,
  points numeric not null default 0, games int not null default 0,
  waiting boolean not null default false, seen timestamptz not null default now(), last_foe uuid,
  primary key (war, player)
);
create index if not exists war_players_player on public.war_players (player);
create index if not exists war_players_club on public.war_players (club);
alter table public.games add column if not exists war uuid references public.wars on delete set null;
create index if not exists games_war on public.games (war) where war is not null;
create table if not exists public.club_titles (month date primary key, club uuid references public.clubs on delete set null, name text not null, points numeric not null, players int not null);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid references public.profiles on delete set null,
  target uuid references public.profiles on delete cascade, club uuid references public.clubs on delete cascade,
  game uuid references public.games on delete set null,
  reason text not null check (reason in ('triche', 'comportement', 'nom')),
  done boolean not null default false, created_at timestamptz not null default now(),
  check (num_nonnulls(target, club) = 1)
);
create unique index if not exists reports_once on public.reports (reporter, target, reason) where not done and target is not null;
create unique index if not exists reports_club_once on public.reports (reporter, club, reason) where not done and club is not null;
create index if not exists reports_open on public.reports (created_at) where not done;
create index if not exists reports_target on public.reports (target);
create index if not exists reports_club on public.reports (club);
create index if not exists reports_game on public.reports (game);
do $$ declare t text; begin
  foreach t in array array['clubs', 'club_members', 'wars', 'war_players', 'club_titles', 'reports'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- ── Création, recherche et fin de partie, avec les nouveaux modes ───────────
drop function if exists public.new_game(uuid, uuid, int, int, boolean, boolean);
drop function if exists public.seek(uuid, int, int, boolean);
create or replace function public.new_game(a uuid, b uuid, p_base int, p_inc int, shuffle boolean, p_rated boolean default true, p_mode text default 'classic', p_days int default null) returns uuid
language plpgsql set search_path = '' as $$
declare g uuid; w uuid := a; n uuid := b;
begin
  if shuffle and random() < 0.5 then w := b; n := a; end if;
  insert into public.games (white, black, base, inc, rated, mode, days, white_ms, black_ms, status, white_elo, black_elo)
  values (w, n, p_base, p_inc, p_rated, p_mode, p_days, p_base * 1000, p_base * 1000, case when a is null or b is null then 'waiting' else 'active' end,
    (select case when p_mode = 'tele' then tele_elo else elo end from public.profiles where id = w), (select case when p_mode = 'tele' then tele_elo else elo end from public.profiles where id = n))
  returning id into g;
  return g;
end $$;
create or replace function public.seek(me uuid, p_base int, p_inc int, p_rated boolean default true, p_mode text default 'classic') returns uuid
language plpgsql set search_path = '' as $$
declare mine public.queue; other uuid; g uuid; my_elo int;
begin
  -- Sans place, la recherche attend : l'écran montre la file.
  if not (public.gate_step(me)->>'in')::boolean then return null; end if;
  perform pg_advisory_xact_lock(7201);
  delete from public.queue where seen < now() - interval '12 seconds';
  select * into mine from public.queue where id = me;
  if mine.game is not null then
    delete from public.queue where id = me;
    -- Une partie déjà finie ne doit pas revenir quand on cherche un nouvel adversaire.
    if exists (select 1 from public.games where id = mine.game and status = 'active') then return mine.game; end if;
  end if;
  insert into public.queue (id, base, inc, rated, mode) values (me, p_base, p_inc, p_rated, p_mode)
    on conflict (id) do update set seen = now(), base = p_base, inc = p_inc, rated = p_rated, mode = p_mode,
      since = case when public.queue.base = p_base and public.queue.inc = p_inc and public.queue.rated = p_rated and public.queue.mode = p_mode then public.queue.since else now() end
    returning * into mine;
  select case when p_mode = 'tele' then tele_elo else elo end into my_elo from public.profiles where id = me;
  select q.id into other from public.queue q join public.profiles p on p.id = q.id,
      lateral (select case when p_mode = 'tele' then p.tele_elo else p.elo end as elo) e
    where q.id <> me and q.game is null and q.base = p_base and q.inc = p_inc and q.rated = p_rated and q.mode = p_mode
      and not public.apart(me, q.id)
      -- Le plus proche d'abord. Peu de monde : on accepte vite un grand écart, plutôt que de laisser deux joueurs attendre chacun de leur côté.
      and abs(e.elo - my_elo) <= 400 + 300 * extract(epoch from now() - least(q.since, mine.since))
    order by abs(e.elo - my_elo), q.since limit 1;
  if other is null then return null; end if;
  g := public.new_game(me, other, p_base, p_inc, true, p_rated, p_mode);
  delete from public.queue where id = me;
  update public.queue set game = g, seen = now() + interval '20 seconds' where id = other;
  return g;
end $$;

create or replace function public.save_game(g uuid, v int, p jsonb) returns boolean
language plpgsql set search_path = '' as $$
declare o public.games; n public.games; ew float; sw float; dw int; db int; gw int; gb int; tele boolean; rw int; rb int;
begin
  select * into o from public.games where id = g for update;
  if not found or o.version <> v then return false; end if;
  n := jsonb_populate_record(o, p); tele := o.mode = 'tele';
  if o.status = 'active' and n.status = 'over' and n.reason <> 'cancelled' and n.white is not null and n.black is not null then
    sw := case n.winner when 'w' then 1 when 'b' then 0 else 0.5 end;
    if o.rated then
      select case when tele then tele_elo else elo end, case when tele then tele_games else games end into n.white_elo, gw from public.profiles where id = n.white;
      select case when tele then tele_elo else elo end, case when tele then tele_games else games end into n.black_elo, gb from public.profiles where id = n.black;
      ew := 1 / (1 + power(10, (n.black_elo - n.white_elo) / 400.0));
      dw := round(public.weight(gw) * (sw - ew));
      db := round(public.weight(gb) * (ew - sw));
      n.white_delta := dw; n.black_delta := db;
      if tele then
        -- Un coup de rang pair est joué par les Blancs : c'est donc Noir qui l'a deviné.
        select count(*) filter (where x % 2 = 1), count(*) filter (where x % 2 = 0) into rw, rb from unnest(n.reads) x;
        update public.profiles set tele_elo = greatest(100, tele_elo + dw), tele_games = tele_games + 1, tele_reads = tele_reads + rw where id = n.white;
        update public.profiles set tele_elo = greatest(100, tele_elo + db), tele_games = tele_games + 1, tele_reads = tele_reads + rb where id = n.black;
      else
        update public.profiles set elo = greatest(100, elo + dw), games = games + 1 where id = n.white;
        update public.profiles set elo = greatest(100, elo + db), games = games + 1 where id = n.black;
      end if;
    end if;
    if o.war is not null then
      update public.war_players set points = points + sw, games = games + 1 where war = o.war and player = n.white;
      update public.war_players set points = points + 1 - sw, games = games + 1 where war = o.war and player = n.black;
    end if;
  end if;
  update public.games set white = n.white, black = n.black, moves = n.moves, white_ms = n.white_ms, black_ms = n.black_ms,
    last_at = n.last_at, status = n.status, winner = n.winner, reason = n.reason, draw_by = n.draw_by, rematch_by = n.rematch_by,
    rematch_id = n.rematch_id, white_elo = n.white_elo, black_elo = n.black_elo, white_delta = n.white_delta,
    black_delta = n.black_delta, reads = n.reads, times = n.times, version = v + 1 where id = g;
  return true;
end $$;

-- Partie lente : rejoint la plus ancienne qui attend, ou ouvre la sienne. Dix en même temps au maximum.
create or replace function public.slow_seek(me uuid, p_days int) returns uuid
language plpgsql set search_path = '' as $$
declare g public.games; host uuid;
begin
  perform pg_advisory_xact_lock(7202);
  if (select count(*) from public.games where days is not null and status in ('waiting', 'active') and me in (white, black)) >= 10 then return null; end if;
  select x.* into g from public.games x where x.status = 'waiting' and x.days = p_days and x.invited is null and coalesce(x.white, x.black) <> me
    and x.created_at > now() - interval '14 days' and not public.apart(me, coalesce(x.white, x.black)) order by x.created_at limit 1;
  if g.id is null then
    select id into host from public.games where status = 'waiting' and days = p_days and invited is null and me in (white, black) limit 1;
    if host is not null then return host; end if;
    if random() < 0.5 then return public.new_game(me, null, p_days * 86400, 0, false, false, 'classic', p_days); end if;
    return public.new_game(null, me, p_days * 86400, 0, false, false, 'classic', p_days);
  end if;
  update public.games set white = coalesce(white, me), black = coalesce(black, me), status = 'active', last_at = now(), version = version + 1,
    white_elo = (select elo from public.profiles where id = coalesce(g.white, me)), black_elo = (select elo from public.profiles where id = coalesce(g.black, me)) where id = g.id;
  return g.id;
end $$;
revoke all on function public.new_game, public.seek, public.save_game, public.slow_seek, public.apart from public, anon, authenticated;
grant execute on function public.new_game, public.seek, public.save_game, public.slow_seek, public.apart to service_role;

-- ── Ce que le navigateur peut demander directement ──────────────────────────
create or replace function public.member() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if not exists (select 1 from public.profiles where id = me and not banned) then raise exception using errcode = 'P0001', message = 'Choisis d’abord ton pseudo dans Jouer, En ligne.'; end if;
  return me;
end $$;
revoke all on function public.member from public, anon, authenticated;

create or replace function public.block(other uuid, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  if not p_on then delete from public.blocks where a = me and b = other; return; end if;
  if (select count(*) from public.blocks where a = me) >= 500 then raise exception using errcode = 'P0001', message = 'Tu as déjà bloqué 500 joueurs.'; end if;
  insert into public.blocks values (me, other) on conflict do nothing;
  delete from public.friends where (a = me and b = other) or (a = other and b = me);
end $$;
create or replace function public.blocked() returns table (id uuid, pseudo text) language sql stable security definer set search_path = '' as $$
  select p.id, p.pseudo from public.blocks b join public.profiles p on p.id = b.b where b.a = auth.uid() order by lower(p.pseudo)
$$;
-- On ne signale qu'un joueur affronté, ou un club. Vingt signalements par jour au maximum.
create or replace function public.report_send(p_reason text, p_game uuid default null, p_club uuid default null) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member(); g public.games;
begin
  if (select count(*) from public.reports where reporter = me and created_at > now() - interval '1 day') >= 20 then raise exception using errcode = 'P0001', message = 'Tu as déjà envoyé beaucoup de signalements aujourd’hui.'; end if;
  if p_club is not null then insert into public.reports (reporter, club, reason) values (me, p_club, p_reason) on conflict do nothing; return; end if;
  select * into g from public.games where id = p_game and me in (white, black);
  if g.id is null then raise exception using errcode = 'P0001', message = 'Partie introuvable.'; end if;
  insert into public.reports (reporter, target, game, reason) values (me, case when g.white = me then g.black else g.white end, g.id, p_reason) on conflict do nothing;
end $$;

create or replace function public.tele_ranks() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'elo', (select coalesce(jsonb_agg(x), '[]') from (select pseudo, country, avatar, tele_elo as n, tele_games as games, plus_until > now() as plus from public.profiles where tele_games >= 3 and not banned order by tele_elo desc, tele_games desc limit 50) x),
    'reads', (select coalesce(jsonb_agg(x), '[]') from (select pseudo, country, avatar, round(tele_reads::numeric / tele_games, 1) as n, tele_games as games, plus_until > now() as plus from public.profiles where tele_games >= 10 and not banned order by tele_reads::numeric / tele_games desc limit 50) x),
    'me', (select jsonb_build_object('elo', tele_elo, 'games', tele_games, 'reads', tele_reads) from public.profiles where id = auth.uid()))
$$;

-- Points d'un club dans un tournoi : ses cinq meilleurs joueurs. Un petit club peut donc battre un grand.
create or replace function public.war_scores(p_war uuid) returns table (club uuid, points numeric, players int) language sql stable set search_path = '' as $$
  select x.club, sum(x.points) filter (where x.r <= 5), count(*)::int from (select club, points, row_number() over (partition by club order by points desc) r from public.war_players where war = p_war and games > 0) x group by x.club
$$;
create or replace function public.club_month(m date) returns table (club uuid, points numeric, players int) language sql stable set search_path = '' as $$
  select s.club, sum(s.points), (select count(distinct p.player)::int from public.war_players p join public.wars v on v.id = p.war where p.club = s.club and p.games > 0 and v.host is null and date_trunc('month', v.starts_at at time zone 'Europe/Paris')::date = m)
  from public.wars w cross join lateral public.war_scores(w.id) s
  where w.host is null and date_trunc('month', w.starts_at at time zone 'Europe/Paris')::date = m group by s.club having sum(s.points) > 0
$$;
-- Le 1er du mois : le premier club offre trois mois de Plus à ceux qui ont joué pour lui. Il faut au moins trois joueurs.
create or replace function public.club_award() returns void language plpgsql security definer set search_path = '' as $$
declare m date := (date_trunc('month', now() at time zone 'Europe/Paris') - interval '1 month')::date; c record;
begin
  if exists (select 1 from public.club_titles where month = m) then return; end if;
  select x.*, k.name into c from public.club_month(m) x join public.clubs k on k.id = x.club where x.players >= 3 order by x.points desc, x.players, k.created_at limit 1;
  if not found then return; end if;
  insert into public.club_titles values (m, c.club, c.name, c.points, c.players) on conflict do nothing;
  if not found then return; end if;
  update public.profiles set plus_until = greatest(now(), coalesce(plus_until, now())) + interval '3 months'
    where not banned and id in (select p.player from public.war_players p join public.wars w on w.id = p.war join public.club_members i on i.player = p.player and i.club = p.club
      where p.club = c.club and p.games > 0 and w.host is null and date_trunc('month', w.starts_at at time zone 'Europe/Paris')::date = m);
end $$;

create or replace function public.club_save(p_name text, p_tag text, p_about text, p_color int) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member(); c uuid; boss boolean;
begin
  select club, chief into c, boss from public.club_members where player = me;
  if c is not null and not boss then raise exception using errcode = 'P0001', message = 'Seul un chef peut modifier le club.'; end if;
  if c is null then
    insert into public.clubs (name, tag, about, color) values (trim(p_name), upper(trim(p_tag)), trim(p_about), p_color) returning id into c;
    insert into public.club_members (player, club, chief) values (me, c, true);
  else update public.clubs set name = trim(p_name), tag = upper(trim(p_tag)), about = trim(p_about), color = p_color where id = c; end if;
  return c;
exception when unique_violation then raise exception using errcode = 'P0001', message = 'Ce nom ou ce sigle est déjà pris.';
  when check_violation then raise exception using errcode = 'P0001', message = 'Nom : 3 à 24 lettres ou chiffres. Sigle : 2 à 4 lettres sans accent.';
end $$;
create or replace function public.club_join(c uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  perform 1 from public.clubs where id = c for update;
  if not found then raise exception using errcode = 'P0001', message = 'Ce club n’existe plus.'; end if;
  if exists (select 1 from public.club_members where player = me) then raise exception using errcode = 'P0001', message = 'Quitte d’abord ton club actuel.'; end if;
  if (select count(*) from public.club_members where club = c) >= 50 then raise exception using errcode = 'P0001', message = 'Ce club est complet : 50 membres.'; end if;
  insert into public.club_members (player, club) values (me, c);
end $$;
-- Partir, ou exclure quelqu'un si l'on est chef. Le plus ancien devient chef s'il n'y en a plus ; un club vide disparaît.
create or replace function public.club_leave(other uuid default null) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member(); c uuid; boss boolean; who uuid := coalesce(other, me);
begin
  select club, chief into c, boss from public.club_members where player = me;
  if c is null then return; end if;
  if who <> me and not boss then raise exception using errcode = 'P0001', message = 'Seul un chef peut exclure un membre.'; end if;
  perform 1 from public.clubs where id = c for update;
  delete from public.club_members where player = who and club = c and (who = me or not chief);
  if not exists (select 1 from public.club_members where club = c) then delete from public.clubs where id = c;
  elsif not exists (select 1 from public.club_members where club = c and chief) then
    update public.club_members set chief = true where player = (select player from public.club_members where club = c order by joined_at limit 1); end if;
end $$;
create or replace function public.club_chief(other uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin update public.club_members set chief = true where player = other and club = (select club from public.club_members where player = me and chief); end $$;

create or replace function public.club_face(c uuid) returns jsonb language sql stable set search_path = '' as $$ select jsonb_build_object('id', id, 'name', name, 'tag', tag, 'color', color) from public.clubs where id = c $$;
create or replace function public.war_card(w public.wars) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', w.id, 'name', w.name, 'base', w.base, 'inc', w.inc, 'starts_at', w.starts_at, 'ends_at', w.ends_at, 'host', public.club_face(w.host), 'rival', public.club_face(w.rival),
    'players', (select count(*) from public.war_players where war = w.id and games > 0))
$$;
-- Les deux tournois officiels de la semaine naissent ici : mercredi et dimanche, 18 h à Paris, une heure.
create or replace function public.war_plan() returns void language sql set search_path = '' as $$
  insert into public.wars (key, name, base, inc, starts_at, ends_at)
  select d::date::text, case when extract(dow from d) = 0 then 'Tournoi du dimanche' else 'Tournoi du mercredi' end, 180, 2, (d + interval '18 hours') at time zone 'Europe/Paris', (d + interval '19 hours') at time zone 'Europe/Paris'
  from generate_series(date_trunc('day', now() at time zone 'Europe/Paris'), date_trunc('day', now() at time zone 'Europe/Paris') + interval '7 days', interval '1 day') d
  where extract(dow from d) in (0, 3) on conflict (key) do nothing
$$;
create or replace function public.club_home() returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); m date := date_trunc('month', now() at time zone 'Europe/Paris')::date; mine uuid;
begin
  perform public.war_plan();
  select club into mine from public.club_members where player = me;
  return jsonb_build_object('mine', public.club_face(mine), 'chief', coalesce((select chief from public.club_members where player = me), false),
    'month', (select coalesce(jsonb_agg(x), '[]') from (select public.club_face(s.club) as club, s.points, s.players from public.club_month(m) s order by s.points desc, s.players limit 20) x),
    'clubs', (select coalesce(jsonb_agg(x), '[]') from (select public.club_face(c.id) as club, c.about, (select count(*) from public.club_members where club = c.id) as members from public.clubs c order by 3 desc, c.created_at limit 60) x),
    'wars', (select coalesce(jsonb_agg(public.war_card(w) order by w.starts_at), '[]') from public.wars w where w.ends_at > now() and (w.rival is null or mine in (w.host, w.rival))),
    'titles', (select coalesce(jsonb_agg(t order by t.month desc), '[]') from (select * from public.club_titles order by month desc limit 6) t));
end $$;
create or replace function public.club_page(c uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select public.club_face(k.id) || jsonb_build_object('about', k.about, 'created_at', k.created_at,
    'members', (select coalesce(jsonb_agg(x), '[]') from (select p.id, p.pseudo, p.country, p.avatar, p.elo, i.chief, p.plus_until > now() as plus from public.club_members i join public.profiles p on p.id = i.player where i.club = k.id order by i.chief desc, p.elo desc) x),
    'titles', (select count(*) from public.club_titles where club = k.id),
    'wars', (select coalesce(jsonb_agg(public.war_card(w) order by w.starts_at desc), '[]') from (select * from public.wars w where exists (select 1 from public.war_players where war = w.id and club = k.id and games > 0) order by starts_at desc limit 8) w))
  from public.clubs k where k.id = c
$$;
-- Un chef organise un tournoi : ouvert à tous les clubs, ou contre un seul.
create or replace function public.war_new(p_base int, p_inc int, p_wait int, p_long int, p_rival uuid default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member(); c uuid; g uuid;
begin
  select club into c from public.club_members where player = me and chief;
  if c is null then raise exception using errcode = 'P0001', message = 'Il faut être chef d’un club pour organiser un tournoi.'; end if;
  if (p_base, p_inc) not in ((60, 0), (180, 2), (300, 0), (600, 0)) or p_wait not in (10, 60, 1440, 4320) or p_long not in (30, 60, 90) or p_rival = c then raise exception using errcode = 'P0001', message = 'Réglage impossible.'; end if;
  perform pg_advisory_xact_lock(hashtext(c::text));
  if (select count(*) from public.wars where host = c and ends_at > now()) >= 2 then raise exception using errcode = 'P0001', message = 'Ton club organise déjà deux tournois. Attends la fin de l’un d’eux.'; end if;
  insert into public.wars (name, host, rival, base, inc, starts_at, ends_at) values ((select 'Tournoi de ' || name from public.clubs where id = c), c, p_rival, p_base, p_inc, now() + p_wait * interval '1 minute', now() + (p_wait + p_long) * interval '1 minute') returning id into g;
  return g;
end $$;
-- La page d'un tournoi. `p_wait` : je veux jouer. Forme aussi les duels, entre clubs différents.
create or replace function public.war_page(p_war uuid, p_wait boolean default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); w public.wars; c uuid; a record; b uuid; g uuid; mine public.war_players;
begin
  select * into w from public.wars where id = p_war;
  if w.id is null then return null; end if;
  select club into c from public.club_members where player = me;
  if p_wait is not null and me is not null then
    me := public.member();
    if p_wait and c is null then raise exception using errcode = 'P0001', message = 'Rejoins d’abord un club.'; end if;
    if p_wait and w.rival is not null and c not in (w.host, w.rival) then raise exception using errcode = 'P0001', message = 'Ce tournoi est réservé à deux clubs.'; end if;
    if now() < w.ends_at and (p_wait or exists (select 1 from public.war_players where war = p_war and player = me)) then
      insert into public.war_players (war, player, club, waiting) values (p_war, me, c, p_wait) on conflict (war, player) do update set waiting = p_wait, seen = now();
    end if;
  end if;
  if now() between w.starts_at and w.ends_at and pg_try_advisory_xact_lock(hashtext('war' || p_war::text)) then
    for a in select x.* from public.war_players x where x.war = p_war and x.waiting and x.seen > now() - interval '12 seconds' order by x.points desc, x.games loop
      continue when not (select waiting from public.war_players where war = p_war and player = a.player);
      -- Une partie déjà en cours ailleurs : on attend qu'elle finisse.
      if exists (select 1 from public.games where status = 'active' and days is null and a.player in (white, black) and last_at > now() - (greatest(white_ms, black_ms) + 40000) * interval '1 millisecond') then continue; end if;
      select x.player into b from public.war_players x where x.war = p_war and x.waiting and x.club <> a.club and x.seen > now() - interval '12 seconds' and not public.apart(a.player, x.player)
        and not exists (select 1 from public.games where status = 'active' and days is null and x.player in (white, black) and last_at > now() - (greatest(white_ms, black_ms) + 40000) * interval '1 millisecond')
        order by (x.player is not distinct from a.last_foe), abs(x.points - a.points), random() limit 1;
      if b is null then continue; end if;
      g := public.new_game(a.player, b, w.base, w.inc, true, false);
      update public.games set war = p_war where id = g;
      update public.war_players set waiting = false, last_foe = case when player = a.player then b else a.player end where war = p_war and player in (a.player, b);
    end loop;
  end if;
  select * into mine from public.war_players where war = p_war and player = me;
  return public.war_card(w) || jsonb_build_object('now', extract(epoch from now()) * 1000, 'club', c, 'open', w.rival is null or c in (w.host, w.rival), 'waiting', coalesce(mine.waiting, false), 'points', mine.points, 'played', mine.games,
    'game', (select id from public.games where war = p_war and status = 'active' and me in (white, black) limit 1),
    'here', (select count(*) from public.war_players where war = p_war and waiting and seen > now() - interval '12 seconds'),
    'clubs', (select coalesce(jsonb_agg(x), '[]') from (select public.club_face(s.club) as club, s.points, s.players from public.war_scores(p_war) s order by s.points desc, s.players) x),
    'best', (select coalesce(jsonb_agg(x), '[]') from (select p.pseudo, p.avatar, k.tag, k.color, q.points, q.games from public.war_players q join public.profiles p on p.id = q.player join public.clubs k on k.id = q.club where q.war = p_war and q.games > 0 order by q.points desc, q.games limit 20) x));
end $$;

-- ── Vérifier les joueurs (administrateur) ───────────────────────────────────
create or replace function public.review_games(p_player uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and admin) then raise exception using errcode = 'P0001', message = 'Réservé à l’administrateur.'; end if;
  return (select coalesce(jsonb_agg(x), '[]') from (select id, to_jsonb(moves) as moves, case when white = p_player then 'w' else 'b' end as side, winner, created_at from public.games where p_player in (white, black) and status = 'over' and mode = 'classic' and cardinality(moves) >= 20 order by created_at desc limit 5) x);
end $$;
do $$ declare f text; begin
  foreach f in array array['block', 'blocked', 'report_send', 'tele_ranks', 'club_save', 'club_join', 'club_leave', 'club_chief', 'club_home', 'club_page', 'war_new', 'war_page', 'review_games'] loop
    execute format('revoke all on function public.%I from public, anon', f); execute format('grant execute on function public.%I to authenticated', f);
  end loop;
  foreach f in array array['war_scores', 'club_month', 'club_award', 'club_face', 'war_card', 'war_plan'] loop execute format('revoke all on function public.%I from public, anon, authenticated', f); end loop;
end $$;
select cron.schedule('clubs', '10 4 * * *', $$select public.club_award()$$);

-- Amis : renvoie « asked », « friends », ou la raison du refus.
-- Un joueur bloqué ne peut plus demander mon amitié. Une partie lente ne me montre pas « en partie ».
create or replace function public.friend_add(p_pseudo text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); other uuid; f public.friends;
begin
  if not exists (select 1 from public.profiles where id = me) then return 'Choisis d’abord ton pseudo.'; end if;
  select id into other from public.profiles where lower(pseudo) = lower(trim(p_pseudo));
  if other is null then return 'Aucun joueur ne porte ce pseudo.'; end if;
  if other = me then return 'C’est ton propre pseudo.'; end if;
  if public.apart(me, other) then return 'Impossible d’ajouter ce joueur.'; end if;
  perform pg_advisory_xact_lock(hashtext(least(me, other)::text || greatest(me, other)::text));
  select * into f from public.friends where (a = me and b = other) or (a = other and b = me);
  if f.accepted then return 'Vous êtes déjà amis.'; end if;
  if f.a = me then return 'Ta demande est déjà envoyée.'; end if;
  if f.a = other then update public.friends set accepted = true where a = other and b = me; return 'friends'; end if;
  if (select count(*) from public.friends where a = me and not accepted) >= 30 then return 'Tu as déjà 30 demandes en attente.'; end if;
  insert into public.friends (a, b) values (me, other);
  return 'asked';
end $$;
create or replace function public.friend_list() returns table (id uuid, pseudo text, country text, elo int, state text)
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if not exists (select 1 from public.profiles p where p.id = me) then return; end if;
  insert into public.presence as x (id) values (me) on conflict on constraint presence_pkey do update set seen = now() where x.seen < now() - interval '3 seconds';
  return query
    select p.id, p.pseudo, p.country, p.elo, case
      when not f.accepted then case when f.a = me then 'sent' else 'received' end
      when exists (select 1 from public.games g where g.status = 'active' and g.days is null and p.id in (g.white, g.black)
        and g.last_at > now() - interval '30 minutes') then 'playing'
      when s.seen > now() - interval '75 seconds' then 'online' else 'offline' end
    from public.friends f join public.profiles p on p.id = case when f.a = me then f.b else f.a end
    left join public.presence s on s.id = p.id
    where me in (f.a, f.b) order by lower(p.pseudo);
end $$;

revoke all on function public.friend_add, public.friend_remove, public.friend_list from public, anon;
grant execute on function public.friend_add, public.friend_remove, public.friend_list to authenticated;

-- Un ami te défie, quelqu'un rejoint ma partie, ou c'est à moi dans une partie lente. Un rappel raté ne bloque jamais une partie.
-- Rappels des parties lentes : « à toi de jouer », sur les appareils qui ont accepté les rappels de défis.
create or replace function public.remind_game() returns trigger
language plpgsql security definer set search_path = '' as $$
declare host uuid := coalesce(old.white, old.black); who text; turn uuid;
begin
  if new.status = 'waiting' and new.invited is not null and old.invited is null then
    select pseudo into who from public.profiles where id = host;
    perform public.remind(jsonb_build_object('player', new.invited, 'title', who || ' te défie', 'body', case when new.days is null then 'Le défi reste ouvert cinq minutes.' else 'Une partie lente : tu as le temps de répondre.' end, 'url', case when new.days is null then '/#invitation=' || new.id else '/#lentes' end, 'tag', case when new.days is null then 'defi' else 'lente' end));
  elsif old.status = 'waiting' and new.status = 'active' and host is not null then
    select pseudo into who from public.profiles where id = case when new.white = host then new.black else new.white end;
    perform public.remind(jsonb_build_object('player', host, 'title', who || ' a rejoint ta partie', 'body', case when new.white = host then 'À toi de jouer !' else 'La partie commence.' end, 'url', case when new.days is null then '/#en-ligne' else '/#lentes=' || new.id end, 'tag', case when new.days is null then 'defi' else 'lente' end));
  elsif new.days is not null and new.status = 'active' and cardinality(new.moves) > cardinality(old.moves) then
    turn := case when cardinality(new.moves) % 2 = 0 then new.white else new.black end;
    select pseudo into who from public.profiles where id = case when turn = new.white then new.black else new.white end;
    perform public.remind(jsonb_build_object('player', turn, 'title', 'À toi de jouer', 'body', coalesce(who, 'Ton adversaire') || ' a joué dans votre partie lente.', 'url', '/#lentes=' || new.id, 'tag', 'lente'));
  end if;
  return new;
exception when others then return new;
end $$;
drop trigger if exists remind_game on public.games;
create trigger remind_game after update on public.games for each row
  when (old.status = 'waiting' or new.days is not null) execute function public.remind_game();
revoke all on function public.remind_game from public, anon, authenticated;

-- Regarder : les parties classées et de tournoi, en lecture seule, sans rien d'autre que le jeu.
create or replace function public.watch(p_id uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('now', extract(epoch from now()) * 1000, 'games', coalesce(jsonb_agg(x.g order by x.live desc, x.created_at desc), '[]'))
  from (
    select g.status = 'active' as live, g.created_at, jsonb_build_object(
      'id', g.id, 'base', g.base, 'inc', g.inc, 'moves', to_jsonb(g.moves), 'white_ms', g.white_ms, 'black_ms', g.black_ms,
      'last_at', g.last_at, 'status', g.status, 'winner', g.winner, 'reason', g.reason, 'cup', g.cup is not null or g.war is not null, 'tele', g.mode = 'tele',
      'white', (select jsonb_build_object('pseudo', p.pseudo, 'country', p.country, 'avatar', p.avatar, 'elo', g.white_elo) from public.profiles p where p.id = g.white),
      'black', (select jsonb_build_object('pseudo', p.pseudo, 'country', p.country, 'avatar', p.avatar, 'elo', g.black_elo) from public.profiles p where p.id = g.black)) as g
    from public.games g
    where (p_id is null or g.id = p_id) and (g.rated or g.cup is not null or g.war is not null) and g.invited is null
      and (g.status = 'active' or (g.status = 'over' and cardinality(g.moves) >= 10))
    order by (g.status = 'active') desc, g.created_at desc limit 24
  ) x
$$;
revoke all on function public.watch from public, anon;
grant execute on function public.watch to authenticated;

-- ── Le robot : il protège tout seul, une personne tranche ensuite ────────────
-- Ce qui relève de la modération reste illisible pour les autres joueurs, même en interrogeant le serveur directement.
revoke select on public.profiles from authenticated;
grant select (id, pseudo, country, elo, games, avatar, tele_elo, tele_games, tele_reads, plus_until) on public.profiles to authenticated;
create table if not exists public.moderation (
  player uuid primary key references public.profiles on delete cascade,
  paused_at timestamptz, paused_until timestamptz,   -- en pause : il joue, mais rien ne compte pour le classement
  cleared_at timestamptz                             -- innocenté : on ne regarde plus ce qui précède
);
alter table public.moderation enable row level security;
revoke all on public.moderation from anon, authenticated;
grant all on public.moderation to service_role;
alter table public.clubs add column if not exists hidden jsonb;   -- nom d'origine d'un club masqué
alter table public.clubs add column if not exists hidden_at timestamptz;
create or replace function public.mine() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('admin', p.admin, 'banned', p.banned, 'paused_until', (select paused_until from public.moderation where player = p.id and paused_until > now())) from public.profiles p where p.id = auth.uid()
$$;

-- Noms refusés : mots entiers, pour ne pas bloquer « député » ou « Pornic », et chiffres lus comme des lettres.
create or replace function public.clean(t text) returns boolean language sql immutable set search_path = '' as $$
  with x as (select translate(translate(lower(coalesce(t, '')), 'àâäéèêëîïôöùûüç', 'aaaeeeeiioouuuc'), '013457', 'oieast') as s)
  select not exists (select 1 from x, regexp_split_to_table(x.s, '[^a-z]+') w where w in ('pute', 'putes', 'fdp', 'ntm', 'nique', 'niquer', 'pd', 'pede', 'pedes', 'bite', 'bites', 'salope', 'salopes', 'batard', 'batards', 'negre', 'negres', 'negro', 'nazi', 'nazis', 'porn', 'porno', 'viol', 'violeur', 'pedo', 'pedophile', 'gouine', 'bicot', 'youpin', 'youpins', 'cunt', 'rape', 'rapist', 'kkk', 'daesh', 'isis'))
    and not exists (select 1 from x where regexp_replace(x.s, '[^a-z]', '', 'g') ~ '(encul[eo]|connard|connasse|hitler|bougnoul|nigg(a|er)|faggot|fuck|bitch|niquetamere|filsdepute|suceu(r|se)|heilh|siegheil|tapette)')
$$;
create or replace function public.clean_name() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'profiles' then if not public.clean(new.pseudo) then raise exception using errcode = 'P0001', message = 'Ce pseudo n’est pas accepté. Choisis-en un autre.'; end if;
  elsif not (public.clean(new.name) and public.clean(new.tag) and public.clean(new.about)) then raise exception using errcode = 'P0001', message = 'Ce nom ou cette phrase n’est pas accepté. Change-le.'; end if;
  return new;
end $$;
drop trigger if exists clean_name on public.profiles;
create trigger clean_name before insert or update of pseudo on public.profiles for each row execute function public.clean_name();
drop trigger if exists clean_name on public.clubs;
create trigger clean_name before insert or update of name, tag, about on public.clubs for each row execute function public.clean_name();

-- Un joueur en pause peut jouer, mais sa partie devient non compétitive pour les deux.
create or replace function public.unrate() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.moderation where player in (new.white, new.black) and paused_until > now()) then new.rated := false; end if;
  return new;
end $$;
drop trigger if exists unrate on public.games;
drop trigger if exists unrate_new on public.games;
create trigger unrate_new before insert on public.games for each row when (new.status = 'active' and new.rated) execute function public.unrate();
create trigger unrate before update on public.games for each row when (old.status = 'waiting' and new.status = 'active' and new.rated) execute function public.unrate();

-- ── Le contrôle par le moteur ───────────────────────────────────────────────
-- Chaque partie qui compte est rejouée par Stockfish dès sa fin, sur l'hébergement du site. La base envoie les coups
-- sans aucun nom, avec un mot de passe qu'elle seule connaît, puis lit la réponse.
create table if not exists public.arbiter_key (id boolean primary key default true check (id), secret text not null);
insert into public.arbiter_key (secret) values (replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) on conflict do nothing;
create table if not exists public.checks (
  game uuid primary key references public.games on delete cascade,
  state text not null default 'wait' check (state in ('wait', 'sent', 'done', 'fail')),
  req bigint, tries int not null default 0, urgent boolean not null default false,
  created_at timestamptz not null default now(), asked_at timestamptz, result jsonb
);
create index if not exists checks_open on public.checks (state) where state in ('wait', 'sent');
create index if not exists checks_asked on public.checks (asked_at);
alter table public.arbiter_key enable row level security;
alter table public.checks enable row level security;
revoke all on public.arbiter_key, public.checks from anon, authenticated, service_role;

-- Envoie ce qui attend : dix à la fois, 100 par jour, pour rester dans l'offre gratuite. Les parties signalées d'abord.
create or replace function public.check_send() returns void language plpgsql security definer set search_path = '' as $$
declare c record; left_ int := 100 - (select count(*) from public.checks where asked_at > now() - interval '1 day');
begin
  for c in select k.game, g.moves from public.checks k join public.games g on g.id = k.game where k.state = 'wait' order by k.urgent desc, k.created_at limit greatest(0, least(10, left_)) for update of k skip locked loop
    update public.checks set state = 'sent', asked_at = now(), tries = tries + 1,
      req = net.http_post(url := 'https://site-echecs.vercel.app/api/arbitre', body := jsonb_build_object('moves', to_jsonb(c.moves)), headers := jsonb_build_object('content-type', 'application/json', 'x-arbitre', (select secret from public.arbiter_key)), timeout_milliseconds := 60000)
      where game = c.game;
  end loop;
end $$;
-- Une partie qui compte vient de finir. Un contrôle raté ne bloque jamais une partie.
create or replace function public.check_new() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.checks (game) values (new.id) on conflict do nothing;
  perform public.check_send();
  return new;
exception when others then return new;
end $$;
drop trigger if exists check_new on public.games;
create trigger check_new after update on public.games for each row
  when (old.status = 'active' and new.status = 'over' and new.reason <> 'cancelled' and cardinality(new.moves) >= 24 and (new.rated or new.war is not null or new.cup is not null)) execute function public.check_new();
-- Une partie signalée pour triche passe devant, même amicale.
create or replace function public.check_report() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.checks (game, urgent) select g.id, true from public.games g where g.id = new.game and g.status = 'over' and cardinality(g.moves) >= 24 on conflict (game) do update set urgent = true;
  perform public.check_send();
  return new;
exception when others then return new;
end $$;
drop trigger if exists check_report on public.reports;
create trigger check_report after insert on public.reports for each row when (new.reason = 'triche' and new.game is not null) execute function public.check_report();

-- Écart entre un joueur et les humains de son niveau, sur ses 5 puis ses 20 dernières parties contrôlées.
-- Réglé sur 671 camps de vraies parties Lichess classées par Elo, 50 de grands maîtres et 38 de tricheurs simulés :
--   `machine` : moins d'un demi-point de chance perdu par coup, et le premier choix plus d'une fois sur deux. Hors de portée d'un humain dans la durée.
--   `z` : écart au niveau affiché. Au-dessus de 4,5, c'est un tricheur, ou un fort joueur qui débute ici : jamais une preuve seule.
create or replace function public.strength(p uuid) returns table (games int, hard int, same int, hoped int, z numeric, machine boolean) language sql stable set search_path = '' as $$
  with x as (select (k.result -> s.side ->> 'n')::float as n, (k.result -> s.side ->> 'loss')::float as loss, (k.result -> s.side ->> 'hard')::float as hard, (k.result -> s.side ->> 'same')::float as same,
        (least(2800, greatest(600, coalesce(s.elo, 1200))) - 1500) / 1000.0 as e, row_number() over (order by g.created_at desc) as r
      from public.checks k join public.games g on g.id = k.game cross join lateral (values (g.white, 'w', g.white_elo), (g.black, 'b', g.black_elo)) s(player, side, elo)
      where k.state = 'done' and s.player = p and g.created_at > greatest(now() - interval '60 days', coalesce((select cleared_at from public.moderation where player = p), '-infinity'))),
    s as (select w, count(*)::int as games, sum(n) as n, sum(loss) as loss, sum(hard) as hard, sum(same) as same, sum(hard * (0.3042 + 0.1185 * e)) as hoped, sum(n * (-3.0097 + (-1.0346) * e)) as lost
      from x, (values (5), (20)) v(w) where r <= w group by w having sum(n) >= 20 and sum(hard) >= 15)
  select max(games), max(hard)::int, max(same)::int, max(hoped)::int, round(max(case when games >= 3 then ((lost / n - ln(greatest(loss / n, 0.002))) * sqrt(n) / 2.6 + (same - hoped) / (0.527 * sqrt(hard))) / 2 end)::numeric, 1),
    coalesce(bool_or(games >= 3 and hard >= 30 and loss / n < 0.005 and same / hard > 0.55), false) from s having count(*) > 0
$$;

drop function if exists public.suspects();
create or replace function public.suspects() returns table (id uuid, pseudo text, elo int, admin boolean, paused_until timestamptz, games int, won numeric, hoped numeric, reports int, cheat int, reasons text[], ids uuid[], rising boolean, steady boolean, checked int, hard int, found int, normal int, above boolean, machine boolean) language sql stable set search_path = '' as $$
  with plays as (
      select s.player, g.id, g.created_at, case when g.winner is null then 0.5 when g.winner = s.side then 1 else 0 end as score, s.foe - s.mine as gap,
        (select stddev_pop(t) / nullif(avg(t), 0) from unnest(g.times) with ordinality u(t, i) where i > 12 and (i % 2 = 1) = (s.side = 'w')) as cv
      from public.games g cross join lateral (values (g.white, 'w', g.white_elo, g.black_elo), (g.black, 'b', g.black_elo, g.white_elo)) s(player, side, mine, foe)
      left join public.moderation m on m.player = s.player
      where g.status = 'over' and g.rated and g.mode = 'classic' and g.reason <> 'cancelled' and cardinality(g.moves) >= 20 and g.created_at > greatest(now() - interval '30 days', coalesce(m.cleared_at, '-infinity'))),
    sums as (select player, count(*)::int as games, sum(score) as won, sum(1 / (1 + power(10, gap / 400.0))) as hoped, avg(cv) as cv, count(cv)::int as timed, (array_agg(id order by created_at desc))[1:5] as ids from plays where player is not null group by player),
    open as (select target, count(distinct reporter)::int as n, (count(distinct reporter) filter (where reason = 'triche'))::int as cheat, array_agg(distinct reason) as reasons, (array_agg(game order by created_at desc) filter (where game is not null))[1:5] as ids from public.reports where not done and target is not null group by target)
  select p.id, p.pseudo, p.elo, p.admin, (select m.paused_until from public.moderation m where m.player = p.id and m.paused_until > now()), coalesce(s.games, 0), s.won::numeric, round(s.hoped::numeric, 1), coalesce(o.n, 0), coalesce(o.cheat, 0), coalesce(o.reasons, '{}'), coalesce(s.ids, o.ids, '{}'),
    coalesce(s.games >= 8 and (s.won - s.hoped) > 1.8 * sqrt(s.games) / 2, false), coalesce(s.timed >= 5 and s.cv < 0.35, false),
    coalesce(t.games, 0), t.hard, t.same, t.hoped, coalesce(t.z >= 4.5, false), coalesce(t.machine, false)
  from public.profiles p left join sums s on s.player = p.id left join open o on o.target = p.id left join lateral public.strength(p.id) t on true where not p.banned
$$;
create or replace function public.watchlist() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and admin) then raise exception using errcode = 'P0001', message = 'Réservé à l’administrateur.'; end if;
  return jsonb_build_object(
    'players', (select coalesce(jsonb_agg(m order by m.paused_until is not null desc, m.reports + 5 * m.machine::int + 3 * m.above::int + 2 * m.rising::int + 2 * m.steady::int desc), '[]') from (select * from public.suspects() where reports > 0 or rising or steady or above or machine or paused_until is not null limit 50) m),
    'clubs', (select coalesce(jsonb_agg(x), '[]') from (select public.club_face(k.id) || coalesce(k.hidden, '{}') as club, coalesce(k.hidden ->> 'about', k.about) as about, k.hidden is not null as hidden, (select count(distinct reporter)::int from public.reports where club = k.id and not done) as reports
      from public.clubs k where k.hidden is not null or exists (select 1 from public.reports where club = k.id and not done)) x),
    'checks', (select jsonb_build_object('done', count(*) filter (where state = 'done'), 'wait', count(*) filter (where state in ('wait', 'sent')), 'fail', count(*) filter (where state = 'fail')) from public.checks where created_at > now() - interval '7 days'));
end $$;

-- Met en pause sans attendre. Un fort joueur qui débute gagne beaucoup et joue très bien : ces deux signes-là, ensemble, ne suffisent pas.
create or replace function public.robot_pause() returns void language sql security definer set search_path = '' as $$
  insert into public.moderation (player, paused_at, paused_until)
    select id, now(), now() + interval '14 days' from public.suspects() where not admin and paused_until is null
      and (machine or (steady and (rising or above)) or ((rising or steady or above) and cheat >= 2))
    on conflict (player) do update set paused_at = now(), paused_until = excluded.paused_until;
$$;
-- Chaque minute : lit les réponses du moteur, relance celles qui manquent, trois essais au plus. Ne fait rien s'il n'y a rien.
create or replace function public.check_tick() returns void language plpgsql security definer set search_path = '' as $$
declare fresh int;
begin
  if not exists (select 1 from public.checks where state in ('wait', 'sent')) then return; end if;
  update public.checks k set state = 'done', result = r.content::jsonb from net._http_response r
    where k.state = 'sent' and r.id = k.req and r.status_code = 200 and r.content like '{"_":%{%';
  get diagnostics fresh = row_count;
  update public.checks k set state = case when tries >= 3 then 'fail' else 'wait' end
    where k.state = 'sent' and (k.asked_at < now() - interval '3 minutes' or exists (select 1 from net._http_response r where r.id = k.req));
  perform public.check_send();
  if fresh > 0 then perform public.robot_pause(); end if;
end $$;

-- En pause, pas de tournoi de clubs : il y a un prix à gagner.
create or replace function public.war_fair() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.moderation where player = new.player and paused_until > now()) then raise exception using errcode = 'P0001', message = 'Tes parties sont en cours de vérification : tu ne peux pas jouer les tournois de clubs pour le moment.'; end if;
  return new;
end $$;
drop trigger if exists war_fair on public.war_players;
create trigger war_fair before insert or update of waiting on public.war_players for each row when (new.waiting) execute function public.war_fair();

-- Un tricheur banni rend les points perdus contre lui depuis trente jours.
create or replace function public.give_back() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  with l as (select case when white = new.id then black else white end as player, mode, -sum(case when white = new.id then black_delta else white_delta end) as pts from public.games
      where new.id in (white, black) and rated and status = 'over' and created_at > now() - interval '30 days' and (case when white = new.id then black_delta else white_delta end) < 0 group by 1, 2)
  update public.profiles p set elo = p.elo + coalesce((select pts from l where l.player = p.id and mode = 'classic'), 0), tele_elo = p.tele_elo + coalesce((select pts from l where l.player = p.id and mode = 'tele'), 0) where p.id in (select player from l);
  return new;
end $$;
drop trigger if exists give_back on public.profiles;
create trigger give_back after update of banned on public.profiles for each row when (new.banned and not old.banned) execute function public.give_back();

create or replace function public.verdict(p_ban boolean, p_player uuid default null, p_club uuid default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and admin) then raise exception using errcode = 'P0001', message = 'Réservé à l’administrateur.'; end if;
  update public.reports set done = true where target = p_player or club = p_club;
  if p_player is not null then
    if p_ban then update public.profiles set banned = true where id = p_player and not admin;
    else insert into public.moderation (player, cleared_at) values (p_player, now()) on conflict (player) do update set paused_until = null, cleared_at = now(); end if;
  end if;
  if p_club is not null then
    if p_ban then delete from public.clubs where id = p_club;
    else update public.clubs set name = hidden ->> 'name', tag = hidden ->> 'tag', about = hidden ->> 'about', hidden = null, hidden_at = null where id = p_club and hidden is not null; end if;
  end if;
end $$;

-- Toutes les heures. Rien de définitif : une pause de 14 jours, un nom masqué, et une personne prévenue.
create or replace function public.robot() returns void language plpgsql security definer set search_path = '' as $$
declare k record; s text; todo int;
begin
  perform public.robot_pause();
  -- Nom de club signalé par trois joueurs différents.
  for k in select c.* from public.clubs c where c.hidden is null and (select count(distinct reporter) from public.reports where club = c.id and not done) >= 3 for update loop
    s := upper(left(translate(k.id::text, '-', ''), 4));
    begin
      update public.clubs set hidden = jsonb_build_object('name', k.name, 'tag', k.tag, 'about', k.about), hidden_at = now(), name = 'Club masqué ' || s, tag = s, about = '' where id = k.id;
    exception when unique_violation then update public.clubs set hidden = jsonb_build_object('name', k.name, 'tag', k.tag, 'about', k.about), hidden_at = now(), name = 'Club masqué ' || upper(substr(md5(k.id::text), 1, 8)), about = '' where id = k.id;
    end;
  end loop;
  -- Un signalement isolé, sans aucun signe, se classe tout seul après deux semaines.
  update public.reports r set done = true where not done and target is not null and created_at < now() - interval '14 days'
    and exists (select 1 from public.suspects() x where x.id = r.target and x.reports < 3 and not (x.rising or x.steady or x.above or x.machine) and x.paused_until is null);
  delete from cron.job_run_details where end_time < now() - interval '3 days';
  -- Une fois par jour au plus, à 18 h à Paris, et seulement s'il y a du nouveau.
  if extract(hour from now() at time zone 'Europe/Paris') = 18 then
    select (select count(*) from public.photos where created_at > now() - interval '1 day') + (select count(*) from public.moderation where paused_until > now() and paused_at > now() - interval '1 day') + (select count(*) from public.clubs where hidden_at > now() - interval '1 day') into todo;
    if todo > 0 then
      perform public.remind(jsonb_build_object('player', p.id, 'title', 'À vérifier sur InCheck', 'body', case when todo = 1 then 'Une nouveauté t’attend.' else todo || ' nouveautés t’attendent.' end, 'url', '/#photos', 'tag', 'verif')) from public.profiles p where p.admin;
    end if;
  end if;
end $$;
revoke all on function public.suspects, public.robot, public.clean_name, public.unrate, public.strength, public.robot_pause, public.check_send, public.check_tick, public.check_new, public.check_report, public.war_fair, public.give_back from public, anon, authenticated;
revoke all on function public.mine, public.clean, public.watchlist, public.verdict from public, anon;
grant execute on function public.mine, public.clean, public.watchlist, public.verdict to authenticated;
grant execute on function public.clean, public.clean_name to service_role;
select cron.schedule('robot', '23 * * * *', $$select public.robot()$$);
select cron.schedule('controle', '* * * * *', $$select public.check_tick()$$);

-- ── La sauvegarde ──────────────────────────────────────────────────────────
-- Chaque nuit, toutes les données sont chiffrées avec une clé publique, puis recopiées dans un dépôt privé hors de Supabase.
-- La clé qui permet de les relire n'est ni ici, ni dans la base, ni dans le dépôt : seul le propriétaire du site l'a.
create table if not exists public.backups (tab text primary key, made_at timestamptz not null, n int not null, body bytea not null);
alter table public.backups enable row level security;
revoke all on public.backups from anon, authenticated, service_role;
create or replace function public.backup_run() returns void language plpgsql security definer set search_path = '' as $$
declare t text; d text; c int; at_ timestamptz := now();
  k bytea := extensions.dearmor('-----BEGIN PGP PUBLIC KEY BLOCK-----

mQGNBGs3doMBDADs9+5jJneofXI1vdTrxYeR+8dElELxaWa2678htrPwAMV9VlD/
9kZ3W9esGeijMbK1kZADRGEgTBxM9VUC6KcGC4iRAsgGmcjBmknMQq8ze7Y3fCXy
A5zl4Ixf9Q3IcvX/m7GviiqbplR1PXiEfvRNzhMNFvvMvf1UCtCiWL71BWZU470T
6N6skU+QsXkWC7onSDdY7xxVyBmT7KGVcUIxEG08io7rotITsQTnpSd0Kr1A9SR6
9c6HshxGQhn/A/PW9OtAcF+ReM1NBRGlp18WxUtDpkOveL2FH+/7qaGCGI/jdsAL
ZmjbxxWcxgzy3BcrwxOSAtPx1AeSQm1oCga3xg560X0usgrhsGR+t8kApr0WAeOq
heEJEFaSEE2dATNmW90NfTjyGiFUj5PDR0kExt8AS+c5WX9m/DWz3iCgrdRr9ssL
g63ZJRmk1v88aF9dNPwCgAVgvwykvPGAqsIGH3vl3M2bO/8zTbCDB9a7ak2obNkP
juXHSa6LYnTjZx0AEQEAAbQSSW5DaGVjayBzYXV2ZWdhcmRliQHRBBMBCgA7FiEE
AGvR5DGoyVxsBjv692/gipV2p2QFAms3doMCGwMFCwkIBwICIgIGFQoJCAsCBBYC
AwECHgcCF4AACgkQ92/gipV2p2SCqQv+PB6PpSTiiq8TPKXW+ZfA6Vye6ss6NEiY
UsUtx89fNoQSh4/JLNpDQ8+RgMFeb1JRw5GpxTPGQUsNNDtSD5euQDZfA+1nv7zb
A7PivpWw/bi6uZ7+0T9Mlrb76v/xjQ7c7q9pfm0YJrayKG0kRVN3tvLZakHOjSMJ
cld797mmr1HD/TlCdLASdI5H5fe471VKEm6oOK3fPEgTo371zODQS8d5eiQg97K1
vaG75T6wJNGrwqPtFTH80OTZqbTXZU6N4ciO4XTeQAwBxo/tKC9TFFWFwjNvE0R5
rEjJPsaDkedSKvY81hqTYVb87o8DmBDFoICouPjS9nyYXEo3Stifny+ozd0cew9E
yTlA1a6QmXixPvNdK0kFTBbQV890x++JhzT5TRhyeFfNTb7dKFJItW0Wj1OfmTbo
OWylvKVY2XKNz7QKtUhyG+GcTlxEJACC/uJVoUC0uwvlLalmhIdNIa1tW4J9D3tB
CY3MX/A/k+U7VLM1HDELmjzOtlyjpBTcuQGNBGs3doMBDACrVeb1E6za1fOz2WYc
yPBEM5ODkAKZu7To8PMUzPLPxQDdWZXKPJD1dU3MGD+TkejU+YDI8TNpTjIeG5ge
P+PmhE4DNRUYqgcv6b0HfupkhJm5FG36wLO+uVcxBgf8TCP2IdisJidRWW0iP7TG
WZaqVKEHBHFRqtS0wn1fwLFViKizBI/vrCQdBkSWHApOsabpIGYpbC0RN1/hlwlg
7U9SkXYcWm1HqEnrEx2X90b4+SwPTnx3wzOQgPTf47bPbVxj5snPqZ1oR8PIE+8x
zQGSlOEQ3f8wWXIee1e7GNZw7VrYr+qSYkfD1qlrOZuHX62MAEp3CNFr/Pfj42wn
8pFwEsHruYd1ytG+fDAYKUN8pyZBduopSBVfkY0EVFZQRTr7pjaX+kOKH5d5XKrP
CuujG2tzsku/6tQ8obPNyUmJAceN5FsMzQj4gKKEwhUrVHzaR2EDaukfNsa8mHRJ
igAiOBw5+Iw9ZwgtkFx9ilZ3HSPZt54aox+xseUzCIvRQZUAEQEAAYkBtgQYAQoA
IBYhBABr0eQxqMlcbAY7+vdv4IqVdqdkBQJrN3aDAhsMAAoJEPdv4IqVdqdk2rYL
/1FOiQXjhdutQ7bT5K4NQ9WAT2vXKZMOxxPrBK+OraaWfsiXDb1atXbsh5ujcLWP
LU5/fjzr97Gecc/Wu1O7hA7OsWLWs4LNkGyTzfDtnLbwUUvCWUZ97X7pPwU6yPIo
Y4/pVAM7dCp89MSAbXs7d3bBVgjJkg91sdIpMCHiTqdYHAiBGgBbwRNTrHHxKGBd
GwpM8qQ92jHzG8UdI/mH2o7qo2N6zP1VjaM/VSMWgJKnVNI/0YlZ9m/VATGVVe+Y
JQFPQOHFabcX4NO+GEgS9xoDwyE10YaPseaVJ4OwL2KsALFiHvjY299Jq0lXLaXs
J+JOqr8zkTopyXJG2dB+v+7c3Dd6yEE1IQ2X2CJe3y2NEJza+RsBsS/WpJcK6zmS
LGgbVmGcrd8rjdRCUbB4BRnvBx57hxpgA28RLAbklZ/VTxYBt/M3pTV1b17n77br
ugTB4LGqynaSY4YJpV8yqsCI73ctIRuAOM0YA2NbXcDU/7q6LdnpNIBll4Pxhy1P
hw==
=CuB9
-----END PGP PUBLIC KEY BLOCK-----
');
begin
  for t in select schemaname || '.' || tablename from pg_catalog.pg_tables where (schemaname = 'public' and tablename not in ('backups', 'queue', 'presence')) or (schemaname = 'auth' and tablename in ('users', 'identities')) loop
    execute format('select coalesce(json_agg(x), ''[]'')::text, count(*) from %s x', t) into d, c;
    insert into public.backups values (t, at_, c, extensions.pgp_pub_encrypt_bytea(convert_to(d, 'utf8'), k, 'compress-algo=1')) on conflict (tab) do update set made_at = excluded.made_at, n = excluded.n, body = excluded.body;
  end loop;
  delete from public.backups where made_at < at_;
end $$;
-- Lue par le robot du dépôt privé, avec un mot de passe dont seule l'empreinte est ici. Sans la clé, le contenu reste illisible.
create or replace function public.backup_read(k text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if encode(sha256(convert_to(coalesce(k, ''), 'utf8')), 'hex') <> '05deecf1de61feb9f3fd756da21393f9926b2d1314de24ce293bf9271dee4f2b' then raise exception using errcode = '42501', message = 'non'; end if;
  return (select jsonb_build_object('made_at', max(made_at), 'tables', jsonb_object_agg(tab, jsonb_build_object('n', n, 'body', encode(body, 'base64')))) from public.backups);
end $$;
revoke all on function public.backup_run from public, anon, authenticated;
revoke all on function public.backup_read from public, authenticated;
grant execute on function public.backup_read to anon;
select cron.schedule('sauvegarde', '40 2 * * *', $$select public.backup_run()$$);

-- ── La file d'attente ───────────────────────────────────────────────────────
-- Au-delà d'un certain nombre de joueurs en ligne, les suivants attendent leur tour. Une seule ligne à changer pour agrandir :
--   update public.gate_size set places = 450;
-- 170 : l'offre gratuite de Supabase accepte 200 liaisons en direct, et on garde de la marge.
create table if not exists public.gate_size (one boolean primary key default true check (one), places int not null check (places >= 0));
insert into public.gate_size (places) values (170) on conflict do nothing;
create table if not exists public.gate (id uuid primary key references public.profiles on delete cascade, since timestamptz not null default clock_timestamp(), seen timestamptz not null default now(), inside boolean not null default false);
alter table public.gate_size enable row level security;
alter table public.gate enable row level security;
revoke all on public.gate, public.gate_size from anon, authenticated;
grant all on public.gate, public.gate_size to service_role;

-- Une place se perd après 90 secondes sans nouvelles. Quelqu'un qui joue déjà entre toujours.
create or replace function public.gate_step(me uuid) returns jsonb language plpgsql set search_path = '' as $$
declare x public.gate; cap int; n int; p int; playing boolean; old timestamptz := now() - interval '90 seconds';
begin
  select * into x from public.gate where id = me;
  if x.inside and x.seen > old then
    if x.seen < now() - interval '10 seconds' then update public.gate set seen = now() where id = me; end if;
    return '{"in": true}';
  end if;
  select places into cap from public.gate_size;
  playing := exists (select 1 from public.games where status = 'active' and days is null and white = me) or exists (select 1 from public.games where status = 'active' and days is null and black = me);
  -- Déjà dans la file et rien de libre : pas besoin de faire attendre les autres.
  if x.id is not null and not x.inside and x.seen > old and not playing then
    select count(*) filter (where inside), count(*) filter (where not inside and (since, id) < (x.since, x.id)) into n, p from public.gate where seen > old;
    if n + p >= cap then
      if x.seen < now() - interval '4 seconds' then update public.gate set seen = now() where id = me; end if;
      return jsonb_build_object('in', false, 'place', p + 1);
    end if;
  end if;
  perform pg_advisory_xact_lock(7202);
  delete from public.gate where seen <= old;
  insert into public.gate as g (id) values (me) on conflict (id) do update set seen = now() returning * into x;
  select count(*) filter (where inside), count(*) filter (where not inside and (since, id) < (x.since, x.id)) into n, p from public.gate;
  if not playing and n + p >= cap then return jsonb_build_object('in', false, 'place', p + 1); end if;
  update public.gate set inside = true where id = me;
  return '{"in": true}';
end $$;
create or replace function public.gate_enter() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then return '{"in": true}'; end if;
  return public.gate_step(auth.uid());
end $$;
create or replace function public.gate_leave() returns void language sql security definer set search_path = '' as $$ delete from public.gate where id = auth.uid() $$;
revoke all on function public.gate_step, public.gate_enter, public.gate_leave from public, anon, authenticated;
grant execute on function public.gate_enter, public.gate_leave to authenticated;
grant execute on function public.gate_step to service_role;

-- InCheck Plus offert à vie par l'administrateur. « À vie » : une date que personne n'atteindra.
create or replace function public.plus_give(p_pseudo text, p_on boolean default true) returns text language plpgsql security definer set search_path = '' as $$
declare n text;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and admin) then raise exception using errcode = 'P0001', message = 'Réservé à l’administrateur.'; end if;
  update public.profiles set plus_until = case when p_on then '2999-01-01'::timestamptz end where lower(pseudo) = lower(trim(p_pseudo)) and (p_on or plus_until >= '2900-01-01') returning pseudo into n;
  if n is null then raise exception using errcode = 'P0001', message = 'Aucun joueur n’a ce pseudo. Vérifie qu’il a bien créé son compte.'; end if;
  return n;
end $$;
create or replace function public.plus_list() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and admin) then raise exception using errcode = 'P0001', message = 'Réservé à l’administrateur.'; end if;
  return (select coalesce(jsonb_agg(pseudo order by lower(pseudo)), '[]') from public.profiles where plus_until >= '2900-01-01');
end $$;
revoke all on function public.plus_give, public.plus_list from public, anon;
grant execute on function public.plus_give, public.plus_list to authenticated;

-- ── Pouvoirs et Tempête : en ligne, jamais classé ───────────────────────────
-- `power` garde tout l'état du jeu. Seul l'arbitre l'écrit, avec save_game.
alter table public.games add column if not exists power jsonb;
alter table public.games drop constraint if exists games_mode_check;
alter table public.games add constraint games_mode_check check (mode in ('classic', 'tele', 'pouvoirs', 'tempete'));
create or replace function public.new_game(a uuid, b uuid, p_base int, p_inc int, shuffle boolean, p_rated boolean default true, p_mode text default 'classic', p_days int default null) returns uuid
language plpgsql set search_path = '' as $$
declare g uuid; w uuid := a; n uuid := b;
begin
  if shuffle and random() < 0.5 then w := b; n := a; end if;
  insert into public.games (white, black, base, inc, rated, mode, power, days, white_ms, black_ms, status, white_elo, black_elo)
  values (w, n, p_base, p_inc, p_rated, p_mode, case when p_mode in ('pouvoirs', 'tempete') then jsonb_build_object('seed', floor(random() * 2147483647)::int) end, p_days, p_base * 1000, p_base * 1000, case when a is null or b is null then 'waiting' else 'active' end,
    (select case when p_mode = 'tele' then tele_elo else elo end from public.profiles where id = w), (select case when p_mode = 'tele' then tele_elo else elo end from public.profiles where id = n))
  returning id into g;
  return g;
end $$;
create or replace function public.save_game(g uuid, v int, p jsonb) returns boolean
language plpgsql set search_path = '' as $$
declare o public.games; n public.games; ew float; sw float; dw int; db int; gw int; gb int; tele boolean; rw int; rb int;
begin
  select * into o from public.games where id = g for update;
  if not found or o.version <> v then return false; end if;
  n := jsonb_populate_record(o, p); tele := o.mode = 'tele';
  if o.status = 'active' and n.status = 'over' and n.reason <> 'cancelled' and n.white is not null and n.black is not null then
    sw := case n.winner when 'w' then 1 when 'b' then 0 else 0.5 end;
    if o.rated then
      select case when tele then tele_elo else elo end, case when tele then tele_games else games end into n.white_elo, gw from public.profiles where id = n.white;
      select case when tele then tele_elo else elo end, case when tele then tele_games else games end into n.black_elo, gb from public.profiles where id = n.black;
      ew := 1 / (1 + power(10, (n.black_elo - n.white_elo) / 400.0));
      dw := round(public.weight(gw) * (sw - ew));
      db := round(public.weight(gb) * (ew - sw));
      n.white_delta := dw; n.black_delta := db;
      if tele then
        -- Un coup de rang pair est joué par les Blancs : c'est donc Noir qui l'a deviné.
        select count(*) filter (where x % 2 = 1), count(*) filter (where x % 2 = 0) into rw, rb from unnest(n.reads) x;
        update public.profiles set tele_elo = greatest(100, tele_elo + dw), tele_games = tele_games + 1, tele_reads = tele_reads + rw where id = n.white;
        update public.profiles set tele_elo = greatest(100, tele_elo + db), tele_games = tele_games + 1, tele_reads = tele_reads + rb where id = n.black;
      else
        update public.profiles set elo = greatest(100, elo + dw), games = games + 1 where id = n.white;
        update public.profiles set elo = greatest(100, elo + db), games = games + 1 where id = n.black;
      end if;
    end if;
    if o.war is not null then
      update public.war_players set points = points + sw, games = games + 1 where war = o.war and player = n.white;
      update public.war_players set points = points + 1 - sw, games = games + 1 where war = o.war and player = n.black;
    end if;
    -- Arène : 3 points, 2 pour une nulle, 1 pour une défaite. Moins de dix coups chacun : la défaite ne rapporte rien, la nulle un seul point.
    if o.cup is not null and exists (select 1 from public.cups where id = o.cup and status = 'open') then
      update public.cup_players set games = games + 1, points = points + case case when player = n.white then sw else 1 - sw end when 1 then 3 when 0 then (cardinality(n.moves) >= 20)::int else 1 + (cardinality(n.moves) >= 20)::int end
        where cup = o.cup and player in (n.white, n.black);
    end if;
  end if;
  update public.games set white = n.white, black = n.black, moves = n.moves, white_ms = n.white_ms, black_ms = n.black_ms,
    last_at = n.last_at, status = n.status, winner = n.winner, reason = n.reason, draw_by = n.draw_by, rematch_by = n.rematch_by,
    rematch_id = n.rematch_id, white_elo = n.white_elo, black_elo = n.black_elo, white_delta = n.white_delta,
    black_delta = n.black_delta, reads = n.reads, times = n.times, power = n.power, version = v + 1 where id = g;
  return true;
end $$;
-- L'arbitre anti-triche ne sait lire que les échecs normaux.
create or replace function public.check_report() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.checks (game, urgent) select g.id, true from public.games g where g.id = new.game and g.status = 'over' and g.mode not in ('pouvoirs', 'tempete') and cardinality(g.moves) >= 24 on conflict (game) do update set urgent = true;
  perform public.check_send();
  return new;
exception when others then return new;
end $$;

-- ── Tournois en arène ───────────────────────────────────────────────────────
-- Une partie en direct que quelqu'un joue encore : une partie abandonnée par les deux ne bloque personne.
create or replace function public.alive(g public.games) returns boolean language sql stable set search_path = '' as $$
  select g.status = 'active' and g.days is null and g.last_at > now() - (greatest(g.white_ms, g.black_ms) + 40000) * interval '1 millisecond'
$$;
-- Chaque jour, à l'heure de Paris : blitz de 19 h à 20 h, rapide de 20 h à 21 h. Et le résultat des tournois finis, une fois leurs derniers duels joués.
create or replace function public.cup_plan() returns void language plpgsql set search_path = '' as $$
begin
  insert into public.cups (key, name, base, inc, starts_at, ends_at)
  select d::date || ' ' || k.name, k.name, k.base, k.inc, (d + k.h * interval '1 hour') at time zone 'Europe/Paris', (d + (k.h + 1) * interval '1 hour') at time zone 'Europe/Paris'
  from generate_series(date_trunc('day', now() at time zone 'Europe/Paris'), date_trunc('day', now() at time zone 'Europe/Paris') + interval '1 day', interval '1 day') d,
    (values ('Blitz du soir', 180, 2, 19), ('Rapide du soir', 600, 0, 20)) k(name, base, inc, h)
  where (d + (k.h + 1) * interval '1 hour') at time zone 'Europe/Paris' > now() on conflict (key) do nothing;
  update public.cups c set winner = b.player, status = case when b.player is null then 'off' else 'over' end
  from public.cups o left join lateral (select player from public.cup_players where cup = o.id and games > 0 order by points desc, games, player limit 1) b on true
  where c.id = o.id and c.status = 'open' and c.ends_at <= now() and not exists (select 1 from public.games g where g.cup = c.id and public.alive(g));
end $$;
create or replace function public.cup_card(c public.cups) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'name', c.name, 'base', c.base, 'inc', c.inc, 'starts_at', c.starts_at, 'ends_at', c.ends_at, 'status', c.status,
    'champion', (select pseudo from public.profiles where id = c.winner), 'joined', exists (select 1 from public.cup_players where cup = c.id and player = auth.uid()),
    'players', (select count(*) from public.cup_players where cup = c.id and (games > 0 or c.starts_at > now() or seen > now() - interval '12 seconds')))
$$;
create or replace function public.cup_list() returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform public.cup_plan();
  return jsonb_build_object('next', (select coalesce(jsonb_agg(public.cup_card(c) order by c.starts_at), '[]') from (select * from public.cups where status = 'open' order by starts_at limit 20) c),
    'past', (select coalesce(jsonb_agg(public.cup_card(c) order by c.starts_at desc), '[]') from (select * from public.cups where status = 'over' order by starts_at desc limit 5) c));
end $$;
create or replace function public.cup_new(p_base int, p_inc int, p_wait int, p_long int) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member(); g uuid;
begin
  if (p_base, p_inc) not in ((60, 0), (180, 2), (300, 0), (600, 0)) or p_wait not in (5, 10, 30, 60) or p_long not in (30, 60) then raise exception using errcode = 'P0001', message = 'Réglage impossible.'; end if;
  perform pg_advisory_xact_lock(hashtext('cup' || me::text));
  if exists (select 1 from public.cups where creator = me and ends_at > now()) then raise exception using errcode = 'P0001', message = 'Tu as déjà créé un tournoi. Attends qu’il soit fini.'; end if;
  insert into public.cups (name, base, inc, starts_at, ends_at, creator) values ((select 'Tournoi de ' || pseudo from public.profiles where id = me), p_base, p_inc, now() + p_wait * interval '1 minute', now() + (p_wait + p_long) * interval '1 minute', me) returning id into g;
  insert into public.cup_players (cup, player) values (g, me);
  return g;
end $$;
-- Être prévenu du départ, ou ne plus l'être. Ce n'est pas une inscription : on peut jouer sans.
create or replace function public.cup_call(p_cup uuid, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.member();
begin
  if p_on then insert into public.cup_players (cup, player) select id, me from public.cups where id = p_cup and starts_at > now() on conflict do nothing;
  else delete from public.cup_players where cup = p_cup and player = me and games = 0; end if;
end $$;
-- La page d'un tournoi. `p_wait` : je veux jouer, ou je fais une pause. Forme aussi les duels, à score proche.
create or replace function public.cup_page(p_cup uuid, p_wait boolean default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c public.cups; a record; b uuid; duel uuid; mine public.cup_players;
begin
  select * into c from public.cups where id = p_cup;
  if c.id is null then return null; end if;
  if c.status = 'open' and c.ends_at <= now() then perform public.cup_plan(); select * into c from public.cups where id = p_cup; end if;
  if p_wait is not null and me is not null and now() between c.starts_at and c.ends_at then
    me := public.member();
    if p_wait then insert into public.cup_players (cup, player, waiting) values (p_cup, me, not exists (select 1 from public.games g where me in (g.white, g.black) and public.alive(g)))
      on conflict (cup, player) do update set waiting = excluded.waiting, seen = now();
    else update public.cup_players set waiting = false where cup = p_cup and player = me; end if;
  end if;
  if now() between c.starts_at and c.ends_at and pg_try_advisory_xact_lock(hashtext('cup' || p_cup::text)) then
    for a in select x.*, p.elo from public.cup_players x join public.profiles p on p.id = x.player where x.cup = p_cup and x.waiting and x.seen > now() - interval '12 seconds' order by x.points desc, x.games loop
      continue when not (select waiting from public.cup_players where cup = p_cup and player = a.player);
      continue when exists (select 1 from public.games g where a.player in (g.white, g.black) and public.alive(g));
      select x.player into b from public.cup_players x join public.profiles p on p.id = x.player where x.cup = p_cup and x.player <> a.player and x.waiting and x.seen > now() - interval '12 seconds' and not public.apart(a.player, x.player)
        and not exists (select 1 from public.games g where x.player in (g.white, g.black) and public.alive(g))
        order by (x.player is not distinct from a.last_foe), abs(x.points - a.points), abs(p.elo - a.elo), random() limit 1;
      continue when b is null;
      duel := public.new_game(a.player, b, c.base, c.inc, true, false);
      update public.games set cup = p_cup where id = duel;
      update public.cup_players set waiting = false, last_foe = case when player = a.player then b else a.player end where cup = p_cup and player in (a.player, b);
    end loop;
  end if;
  select * into mine from public.cup_players where cup = p_cup and player = me;
  return public.cup_card(c) || jsonb_build_object('points', coalesce(mine.points, 0), 'played', coalesce(mine.games, 0),
    'game', (select g.id from public.games g where g.cup = p_cup and g.status = 'active' and me in (g.white, g.black) limit 1),
    'here', (select count(*) from public.cup_players where cup = p_cup and waiting and seen > now() - interval '12 seconds' and player is distinct from me),
    'duels', (select count(*) from public.games g where g.cup = p_cup and public.alive(g)),
    'board', (select coalesce(jsonb_agg(to_jsonb(r) - 'player' order by r.rank), '[]') from (
      select row_number() over (order by q.points desc, q.games, q.player) as rank, q.player, p.pseudo, p.avatar, p.country, p.elo, q.points, q.games, q.player is not distinct from me as me
      from public.cup_players q join public.profiles p on p.id = q.player where q.cup = p_cup and q.games > 0) r where r.rank <= 50 or r.me));
end $$;
revoke all on function public.alive, public.cup_plan, public.cup_card from public, anon, authenticated;
revoke all on function public.cup_list, public.cup_new, public.cup_call, public.cup_page from public, anon;
grant execute on function public.cup_list, public.cup_new, public.cup_call, public.cup_page to authenticated;

-- ── Questions à l'IA pendant les leçons ─────────────────────────────────────
-- Une par jour (heure de Paris), sans limite avec InCheck Plus. Ni la question ni la réponse ne sont gardées ici.
create table if not exists public.questions (
  id bigint generated always as identity primary key,
  player uuid not null references public.profiles on delete cascade,
  day date not null default (now() at time zone 'Europe/Paris')::date
);
create index if not exists questions_player on public.questions (player, day);
create index if not exists questions_day on public.questions (day);
alter table public.questions enable row level security;
revoke all on public.questions from anon, authenticated;
grant all on public.questions to service_role;
-- Combien il en reste aujourd'hui. Vide : sans limite.
create or replace function public.question_left(p_player uuid) returns int language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.profiles where id = p_player and plus_until > now()) then null
    else greatest(0, 1 - (select count(*) from public.questions where player = p_player and day = (now() at time zone 'Europe/Paris')::date))::int end
$$;
-- Réserve une question avant d'appeler l'IA. Deux plafonds protègent la facture : 60 par joueur Plus et 300 pour tout le site, par jour.
create or replace function public.question_take(p_player uuid) returns bigint language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone 'Europe/Paris')::date; n bigint;
begin
  if not exists (select 1 from public.profiles where id = p_player and not banned) then raise exception using errcode = 'P0001', message = 'Choisis d’abord ton pseudo dans Jouer, En ligne.'; end if;
  perform pg_advisory_xact_lock(hashtext('questions'));
  if public.question_left(p_player) = 0 then raise exception using errcode = 'P0001', message = 'Tu as déjà posé ta question du jour. La prochaine arrive demain.'; end if;
  if (select count(*) from public.questions where player = p_player and day = d) >= 60 then raise exception using errcode = 'P0001', message = 'Ça fait 60 questions aujourd’hui. On reprend demain.'; end if;
  if (select count(*) from public.questions where day = d) >= 300 then raise exception using errcode = 'P0001', message = 'L’IA a beaucoup répondu aujourd’hui. Elle revient demain, et ta question n’est pas comptée.'; end if;
  delete from public.questions where day < d - 30;
  insert into public.questions (player, day) values (p_player, d) returning id into n;
  return n;
end $$;
revoke all on function public.question_left, public.question_take from public, anon, authenticated;
grant execute on function public.question_left, public.question_take to service_role;
