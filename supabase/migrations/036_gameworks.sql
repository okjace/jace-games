-- Gameworks (gameworks.jace.company): uploaded game files on Cloudflare R2, versions, studios,
-- and the store's full game pages. Server-only tables (service role), like launcher_games.

create table if not exists studios (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  about text not null default '',
  website text not null default '',
  logo jsonb,                                  -- {key, url} on R2
  created_by text not null,
  created_at timestamptz not null default now()
);
alter table studios enable row level security;

create table if not exists studio_members (
  studio_id uuid not null references studios(id) on delete cascade,
  user_id text not null,
  username text not null default '',
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  accepted boolean not null default false,     -- invited people accept first
  created_at timestamptz not null default now(),
  primary key (studio_id, user_id)
);
create index if not exists studio_members_user on studio_members (user_id);
alter table studio_members enable row level security;

-- Every file uploaded to R2. owner: 'user:<jace id>' or 'studio:<uuid>' (quotas count per owner).
create table if not exists game_uploads (
  key text primary key,
  owner text not null,
  uploaded_by text not null,
  kind text not null check (kind in ('game', 'media')),
  name text not null default '',
  size bigint not null default 0,
  store text not null default 'r2' check (store in ('r2', 'blob')),  -- small media can live in Vercel Blob
  url text not null default '',
  upload_id text,                              -- R2 multipart id while uploading
  status text not null default 'uploading' check (status in ('uploading', 'done')),
  game_id uuid,
  version_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists game_uploads_owner on game_uploads (owner);
create index if not exists game_uploads_game on game_uploads (game_id);
alter table game_uploads enable row level security;

-- A game's versions: each has its own files per system; older ones stay downloadable.
create table if not exists game_versions (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references launcher_games(id) on delete cascade,
  version text not null,
  changelog text not null default '',
  files jsonb not null default '{}',           -- {windows?|macos?|linux?: {key, url, name, size, sha256}}
  total_bytes bigint not null default 0,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists game_versions_game on game_versions (game_id, created_at desc);
create index if not exists game_versions_status on game_versions (status);
alter table game_versions enable row level security;

-- Bigger storage limits people asked for (the site owner decides).
create table if not exists storage_requests (
  id uuid primary key default gen_random_uuid(),
  owner text not null,
  requested_by text not null,
  gb integer not null,
  reason text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'denied')),
  created_at timestamptz not null default now()
);
alter table storage_requests enable row level security;

alter table launcher_games
  add column if not exists studio_id uuid references studios(id) on delete set null,
  add column if not exists tagline text not null default '',
  add column if not exists long_description text not null default '',
  add column if not exists tags text[] not null default '{}',
  add column if not exists languages text[] not null default '{}',
  add column if not exists video jsonb,                      -- {kind:'upload', key, url} or {kind:'youtube', id}
  add column if not exists screenshots jsonb not null default '[]',  -- [{key, url}]
  add column if not exists features jsonb not null default '{}',
  add column if not exists requirements jsonb not null default '{}', -- {windows?: {os, cpu, memory, storage}, ...}
  add column if not exists released_at date,
  add column if not exists download_count integer not null default 0;

create or replace function bump_game_downloads(gid uuid) returns void language sql as $$
  update launcher_games set download_count = download_count + 1 where id = gid;
$$;

-- Store reviews: stars, text, the reviewer's computer and play time. One per person per game
-- (game_id is text so the catalog's games can be reviewed too).
create table if not exists game_reviews (
  id uuid primary key default gen_random_uuid(),
  game_id text not null,
  user_id text not null,
  username text not null default '',
  picture text,
  stars smallint not null check (stars between 1 and 5),
  body text not null default '',
  recommended boolean not null default true,
  specs jsonb not null default '{}',         -- {os, cpu, memory, gpu}
  playtime_minutes integer not null default 0,
  version text not null default '',
  source text not null default 'web' check (source in ('web', 'launcher')),  -- launcher: play time it tracked
  helpful integer not null default 0,
  reply text not null default '',            -- the developer's answer
  hidden boolean not null default false,     -- taken down by the site owner
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (game_id, user_id)
);
create index if not exists game_reviews_game on game_reviews (game_id, created_at desc);
alter table game_reviews enable row level security;

create table if not exists review_votes (
  review_id uuid not null references game_reviews(id) on delete cascade,
  user_id text not null,
  primary key (review_id, user_id)
);
alter table review_votes enable row level security;
