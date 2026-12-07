-- Base du journal. Seul le serveur y accède, avec la clé secrète :
-- la sécurité par ligne est active et aucune règle n'ouvre les tables au public.
create table if not exists public.articles (
  id text primary key,
  ordre bigint generated always as identity,
  slug text unique,
  statut text not null check (statut in ('brouillon', 'publie', 'corbeille')),
  version integer not null default 1,
  publie timestamptz,
  modifie timestamptz not null default now(),
  titre text not null default '',
  chapo text not null default '',
  rubrique text not null default '',
  signature text not null default 'La rédaction',
  retenir jsonb not null default '[]',
  texte jsonb not null default '[]',
  photo jsonb,
  check (statut <> 'publie' or (slug is not null and publie is not null))
);
create table if not exists public.reglages (
  cle text primary key,
  valeur jsonb not null
);
alter table public.articles enable row level security;
alter table public.reglages enable row level security;
revoke all on public.articles, public.reglages from anon, authenticated;
grant select, insert, update, delete on public.articles, public.reglages to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 3000000, array['image/jpeg'])
on conflict (id) do nothing;
