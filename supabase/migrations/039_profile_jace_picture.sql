-- The Jace account picture, kept so a profile without its own picture shows it to everyone.
alter table game_profiles add column if not exists jace_picture text;
