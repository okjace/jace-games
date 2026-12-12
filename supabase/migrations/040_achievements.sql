-- Achievements: each game's list (made on Gameworks), who unlocked what, and the
-- short-lived play keys the launcher gives a game so it can unlock them.
create table if not exists game_achievements (
  game_id uuid not null references launcher_games (id) on delete cascade,
  key text not null,
  name text not null,
  description text not null default '',
  hidden boolean not null default false,
  sort int not null default 0,
  primary key (game_id, key)
);
alter table game_achievements enable row level security;

create table if not exists player_achievements (
  user_id text not null,
  game_id uuid not null references launcher_games (id) on delete cascade,
  key text not null,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, game_id, key)
);
create index if not exists player_achievements_game on player_achievements (game_id, key);
alter table player_achievements enable row level security;

create table if not exists play_tokens (
  token_hash text primary key,
  user_id text not null,
  game_id uuid not null references launcher_games (id) on delete cascade,
  expires_at timestamptz not null
);
alter table play_tokens enable row level security;
