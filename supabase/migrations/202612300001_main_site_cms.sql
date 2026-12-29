-- hartov.ru main-site CMS tables and RLS policies.
-- Strictly additive & idempotent: never alters TrackAdvent or MusRoulette tables.

create extension if not exists pgcrypto;

-- Admin helper compatible with existing public.profiles (TrackAdvent is_admin boolean)
-- without modifying any constraints or policies on public.profiles.
create or replace function public.is_site_admin() returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  v_admin boolean := false;
begin
  if auth.uid() is null then
    return false;
  end if;

  if to_regprocedure('public.is_admin()') is not null then
    execute 'select public.is_admin()' into v_admin;
    if coalesce(v_admin, false) then
      return true;
    end if;
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'role'
  ) then
    execute 'select coalesce((select role = ''admin'' from public.profiles where id = auth.uid()), false)'
      into v_admin;
    return coalesce(v_admin, false);
  end if;

  return false;
end $$;

revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to anon, authenticated;

-- 1) Posts (news feed with tags & optional polls, no comments)
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  content text not null check (char_length(btrim(content)) >= 1),
  tags text[] not null default '{}',
  poll_options jsonb,
  created_at timestamptz not null default now(),
  is_published boolean not null default true
);

create index if not exists posts_published_created_idx
  on public.posts (is_published, created_at desc);

-- 2) Poll votes (1 vote per user per post)
create table if not exists public.post_votes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  option_index integer not null check (option_index >= 0),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- 3) Reactions for posts and energy drinks
create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('post', 'energy')),
  target_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  unique (target_type, target_id, user_id, emoji)
);

create index if not exists reactions_target_idx
  on public.reactions (target_type, target_id);

-- 4) Favorites for posts, energy drinks, and useful links
create table if not exists public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('post', 'energy', 'link')),
  target_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

-- 5) Energy drinks catalog
create table if not exists public.energy_drinks (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 240),
  image_url text not null default '',
  rating numeric not null check (rating >= 0 and rating <= 10),
  external_url text,
  created_at timestamptz not null default now()
);

-- 6) Useful links
create table if not exists public.useful_links (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  url text not null check (char_length(btrim(url)) between 4 and 2048),
  category text not null check (char_length(btrim(category)) between 1 and 80),
  description text not null default '',
  created_at timestamptz not null default now()
);

-- 7) Flexible site blocks (about_platforms, about_setup, creative, projects)
create table if not exists public.site_blocks (
  id uuid primary key default gen_random_uuid(),
  section text not null check (section in ('about_platforms', 'about_setup', 'creative', 'projects')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  payload jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists site_blocks_section_sort_idx
  on public.site_blocks (section, sort_order asc, created_at asc);

-- Enable RLS
alter table public.posts enable row level security;
alter table public.post_votes enable row level security;
alter table public.reactions enable row level security;
alter table public.favorites enable row level security;
alter table public.energy_drinks enable row level security;
alter table public.useful_links enable row level security;
alter table public.site_blocks enable row level security;

-- Grants
grant select on public.posts, public.post_votes, public.reactions, public.energy_drinks, public.useful_links, public.site_blocks to anon, authenticated;
grant insert, update, delete on public.posts, public.energy_drinks, public.useful_links, public.site_blocks to authenticated;
grant select, insert, update, delete on public.post_votes, public.reactions, public.favorites to authenticated;

-- RLS Policies: posts
drop policy if exists posts_public_read on public.posts;
create policy posts_public_read on public.posts
  for select to anon, authenticated
  using (is_published = true or public.is_site_admin());

drop policy if exists posts_admin_write on public.posts;
create policy posts_admin_write on public.posts
  for all to authenticated
  using (public.is_site_admin())
  with check (public.is_site_admin());

-- RLS Policies: energy_drinks
drop policy if exists energy_public_read on public.energy_drinks;
create policy energy_public_read on public.energy_drinks
  for select to anon, authenticated
  using (true);

drop policy if exists energy_admin_write on public.energy_drinks;
create policy energy_admin_write on public.energy_drinks
  for all to authenticated
  using (public.is_site_admin())
  with check (public.is_site_admin());

-- RLS Policies: useful_links
drop policy if exists links_public_read on public.useful_links;
create policy links_public_read on public.useful_links
  for select to anon, authenticated
  using (true);

drop policy if exists links_admin_write on public.useful_links;
create policy links_admin_write on public.useful_links
  for all to authenticated
  using (public.is_site_admin())
  with check (public.is_site_admin());

-- RLS Policies: site_blocks
drop policy if exists blocks_public_read on public.site_blocks;
create policy blocks_public_read on public.site_blocks
  for select to anon, authenticated
  using (true);

drop policy if exists blocks_admin_write on public.site_blocks;
create policy blocks_admin_write on public.site_blocks
  for all to authenticated
  using (public.is_site_admin())
  with check (public.is_site_admin());

-- RLS Policies: interactive user tables
drop policy if exists post_votes_read on public.post_votes;
create policy post_votes_read on public.post_votes
  for select to anon, authenticated using (true);

drop policy if exists post_votes_own_write on public.post_votes;
create policy post_votes_own_write on public.post_votes
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists reactions_read on public.reactions;
create policy reactions_read on public.reactions
  for select to anon, authenticated using (true);

drop policy if exists reactions_own_write on public.reactions;
create policy reactions_own_write on public.reactions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists favorites_own_all on public.favorites;
create policy favorites_own_all on public.favorites
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
