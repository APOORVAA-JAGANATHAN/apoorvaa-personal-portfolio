create or replace function public.is_portfolio_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'portfolio_admin') = 'true',
    false
  );
$$;

revoke all on function public.is_portfolio_admin() from public;
grant execute on function public.is_portfolio_admin() to anon, authenticated;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(trim(slug)) between 2 and 100),
  title text not null check (char_length(trim(title)) between 2 and 200),
  category text not null default 'Web Applications' check (char_length(trim(category)) between 1 and 80),
  summary text not null default '',
  description text not null default '',
  technologies text[] not null default '{}',
  highlights text[] not null default '{}',
  thumbnail_path text,
  thumbnail_url text check (thumbnail_url is null or thumbnail_url ~ '^(https?://|/projects/|/images/|/assets/)'),
  screenshot_paths text[] not null default '{}',
  screenshot_urls text[] not null default '{}',
  github_url text check (github_url is null or github_url ~ '^https?://'),
  live_url text check (live_url is null or live_url ~ '^https?://'),
  completion_date date,
  status text not null default 'Completed' check (char_length(trim(status)) between 1 and 40),
  featured boolean not null default false,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_public_latest_idx
  on public.projects (completion_date desc, created_at desc)
  where published = true;

alter table public.projects enable row level security;

grant select on public.projects to anon, authenticated;
grant insert, update, delete on public.projects to authenticated;

drop policy if exists "Published projects are readable" on public.projects;
create policy "Published projects are readable"
  on public.projects
  for select
  to anon, authenticated
  using (published or (select public.is_portfolio_admin()));

drop policy if exists "Portfolio admins can insert projects" on public.projects;
create policy "Portfolio admins can insert projects"
  on public.projects
  for insert
  to authenticated
  with check ((select public.is_portfolio_admin()));

drop policy if exists "Portfolio admins can update projects" on public.projects;
create policy "Portfolio admins can update projects"
  on public.projects
  for update
  to authenticated
  using ((select public.is_portfolio_admin()))
  with check ((select public.is_portfolio_admin()));

drop policy if exists "Portfolio admins can delete projects" on public.projects;
create policy "Portfolio admins can delete projects"
  on public.projects
  for delete
  to authenticated
  using ((select public.is_portfolio_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'portfolio-projects',
  'portfolio-projects',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = true,
    file_size_limit = 8388608,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Project images are publicly readable" on storage.objects;
create policy "Project images are publicly readable"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'portfolio-projects');

drop policy if exists "Portfolio admins can upload project images" on storage.objects;
create policy "Portfolio admins can upload project images"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'portfolio-projects'
    and (select public.is_portfolio_admin())
  );

drop policy if exists "Portfolio admins can update project images" on storage.objects;
create policy "Portfolio admins can update project images"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'portfolio-projects'
    and (select public.is_portfolio_admin())
  )
  with check (
    bucket_id = 'portfolio-projects'
    and (select public.is_portfolio_admin())
  );

drop policy if exists "Portfolio admins can delete project images" on storage.objects;
create policy "Portfolio admins can delete project images"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'portfolio-projects'
    and (select public.is_portfolio_admin())
  );

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'projects'
    )
  then
    alter publication supabase_realtime add table public.projects;
  end if;
end
$$;
