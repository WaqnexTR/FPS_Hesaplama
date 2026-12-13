-- Run this once in the Supabase SQL Editor.
-- Public users can submit pending posts and read approved posts only.

create extension if not exists pgcrypto;

create table if not exists public.community_posts (
    id uuid primary key default gen_random_uuid(),
    kind text not null check (kind in ('question', 'comment')),
    body text not null check (char_length(trim(body)) between 3 and 500),
    reply text check (reply is null or char_length(reply) <= 1000),
    status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists community_posts_status_created_at_idx
    on public.community_posts (status, created_at desc);

create table if not exists public.community_admins (
    user_id uuid primary key references auth.users (id) on delete cascade,
    created_at timestamptz not null default now()
);

create or replace function public.set_community_post_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists set_community_post_updated_at on public.community_posts;
create trigger set_community_post_updated_at
    before update on public.community_posts
    for each row execute function public.set_community_post_updated_at();

alter table public.community_posts enable row level security;
alter table public.community_admins enable row level security;
grant usage on schema public to anon, authenticated;

create or replace function public.is_community_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.community_admins
        where user_id = (select auth.uid())
    );
$$;

revoke all on function public.is_community_admin() from public;
grant execute on function public.is_community_admin() to authenticated;

revoke all on table public.community_posts from anon, authenticated;
grant select (id, kind, body, reply, status, created_at, updated_at)
    on public.community_posts to anon, authenticated;
grant insert (kind, body) on public.community_posts to anon, authenticated;
grant update (status, reply) on public.community_posts to authenticated;

drop policy if exists "Anyone can read approved posts" on public.community_posts;
create policy "Anyone can read approved posts"
    on public.community_posts for select to anon, authenticated
    using (status = 'approved');

drop policy if exists "Admins can read all posts" on public.community_posts;
create policy "Admins can read all posts"
    on public.community_posts for select to authenticated
    using ((select public.is_community_admin()));

drop policy if exists "Anyone can submit pending posts" on public.community_posts;
create policy "Anyone can submit pending posts"
    on public.community_posts for insert to anon, authenticated
    with check (kind = 'question' and status = 'pending' and reply is null);

drop policy if exists "Admins can moderate posts" on public.community_posts;
create policy "Admins can moderate posts"
    on public.community_posts for update to authenticated
    using ((select public.is_community_admin()))
    with check ((select public.is_community_admin()));

revoke all on table public.community_admins from anon, authenticated;
grant select (user_id) on public.community_admins to authenticated;

drop policy if exists "Admins can verify their own access" on public.community_admins;
create policy "Admins can verify their own access"
    on public.community_admins for select to authenticated
    using (user_id = (select auth.uid()));
