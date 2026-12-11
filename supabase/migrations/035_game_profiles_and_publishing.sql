-- Jace Games profiles, and games people publish to the Jace Games Launcher's store.
-- Only the site's server (service key) reads and writes these; row level security is on with no policies.

create table if not exists game_profiles (
  user_id text primary key,                 -- Jace user id
  username text not null,                   -- unique, lowercase: 3-20 of a-z 0-9 _ .
  display_name text not null default '',
  bio text not null default '',
  pronouns text not null default '',
  website text not null default '',         -- https only
  links jsonb not null default '[]',        -- [{label, url}], up to 5
  avatar_path text,                         -- uploaded picture (live-media bucket)
  banner_path text,
  accent text not null default '',          -- #rrggbb or ''
  public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists game_profiles_username on game_profiles (lower(username));
alter table game_profiles enable row level security;

create table if not exists launcher_games (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null,
  owner_name text not null default '',
  name text not null,
  description text not null default '',
  genre text not null default 'Other',
  rating text not null default 'everyone' check (rating in ('everyone', 'teen', 'violent', 'mature')),
  answers jsonb not null default '{}',      -- the content questionnaire
  image_path text,                          -- uploaded picture (live-media bucket)
  homepage text not null default '',
  web_url text not null default '',         -- a browser game, played in the launcher
  downloads jsonb not null default '{}',    -- {windows?, macos?, linux?}: https links
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'removed')),
  review_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists launcher_games_status on launcher_games (status, updated_at desc);
create index if not exists launcher_games_owner on launcher_games (owner_id);
alter table launcher_games enable row level security;
