-- Who can see a game: public (in the store), unlisted (anyone with the link), private (its makers).
alter table launcher_games add column if not exists visibility text not null default 'public'
  check (visibility in ('public', 'unlisted', 'private'));
