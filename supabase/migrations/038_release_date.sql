-- "Make it public on its release date": hidden from everyone but its makers until then.
alter table launcher_games add column if not exists public_on_release boolean not null default false;
