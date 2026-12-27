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

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 2 and 200),
  issuer text not null check (char_length(trim(issuer)) between 2 and 200),
  category text not null default 'Certification' check (char_length(trim(category)) between 1 and 80),
  completion_date date,
  certificate_id text,
  description text not null default '',
  verification_url text check (verification_url is null or verification_url ~ '^https?://'),
  storage_path text not null unique,
  file_type text not null check (file_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists certificates_public_latest_idx
  on public.certificates (completion_date desc, created_at desc)
  where published = true;

alter table public.certificates enable row level security;

grant select on public.certificates to anon, authenticated;
grant insert, update, delete on public.certificates to authenticated;

drop policy if exists "Published certificates are readable" on public.certificates;
create policy "Published certificates are readable"
  on public.certificates
  for select
  to anon, authenticated
  using (published or (select public.is_portfolio_admin()));

drop policy if exists "Portfolio admins can insert certificates" on public.certificates;
create policy "Portfolio admins can insert certificates"
  on public.certificates
  for insert
  to authenticated
  with check ((select public.is_portfolio_admin()));

drop policy if exists "Portfolio admins can update certificates" on public.certificates;
create policy "Portfolio admins can update certificates"
  on public.certificates
  for update
  to authenticated
  using ((select public.is_portfolio_admin()))
  with check ((select public.is_portfolio_admin()));

drop policy if exists "Portfolio admins can delete certificates" on public.certificates;
create policy "Portfolio admins can delete certificates"
  on public.certificates
  for delete
  to authenticated
  using ((select public.is_portfolio_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'portfolio-certificates',
  'portfolio-certificates',
  false,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
set public = false,
    file_size_limit = 8388608,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Portfolio admins and published files are readable" on storage.objects;
create policy "Portfolio admins and published files are readable"
  on storage.objects
  for select
  to anon, authenticated
  using (
    bucket_id = 'portfolio-certificates'
    and (
      (select public.is_portfolio_admin())
      or exists (
        select 1
        from public.certificates as c
        where c.storage_path = storage.objects.name
          and c.published = true
      )
    )
  );

drop policy if exists "Portfolio admins can upload certificate files" on storage.objects;
create policy "Portfolio admins can upload certificate files"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'portfolio-certificates'
    and (select public.is_portfolio_admin())
  );

drop policy if exists "Portfolio admins can update certificate files" on storage.objects;
create policy "Portfolio admins can update certificate files"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'portfolio-certificates'
    and (select public.is_portfolio_admin())
  )
  with check (
    bucket_id = 'portfolio-certificates'
    and (select public.is_portfolio_admin())
  );

drop policy if exists "Portfolio admins can delete certificate files" on storage.objects;
create policy "Portfolio admins can delete certificate files"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'portfolio-certificates'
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
        and tablename = 'certificates'
    )
  then
    alter publication supabase_realtime add table public.certificates;
  end if;
end
$$;
