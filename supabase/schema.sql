-- ==========================================================================
-- 云萱叙 · Supabase 初始化脚本
-- 用法：Supabase 控制台 → 左侧 SQL Editor → New query → 全选粘贴 → Run
-- 只跑一次。重复跑也安全（都带 if not exists / or replace）。
-- ==========================================================================

-- 1. 用户
create table if not exists public.users (
  id          text primary key,
  nickname    text not null,
  student_no  text not null unique,
  phone_hash  text not null,
  pwd_hash    text not null,
  banned      boolean not null default false,
  created_at  timestamptz not null default now()
);

-- 2. 帖子
create table if not exists public.posts (
  id            text primary key,
  type          text not null,
  item_name     text not null,
  category      text,
  area          text,
  sub           text,
  extra         text,
  place         text,
  descr         text,
  topic         text,
  photos        text[] not null default '{}',
  author_id     text,
  author_name   text,
  author_no     text,
  status        text not null default 'open',
  views         integer not null default 0,
  urgent_at     timestamptz,
  urgent_until  timestamptz,
  created_at    timestamptz not null default now()
);

-- 3. 评论
create table if not exists public.comments (
  id          text primary key,
  post_id     text references public.posts(id) on delete cascade,
  user_id     text,
  body        text not null,
  created_at  timestamptz not null default now()
);

-- 4. 点赞（同一人对同一帖只能一条）
create table if not exists public.likes (
  id          text primary key,
  post_id     text references public.posts(id) on delete cascade,
  user_id     text not null,
  created_at  timestamptz not null default now(),
  unique (post_id, user_id)
);

-- 5. 举报
create table if not exists public.reports (
  id           text primary key,
  post_id      text,
  reporter_id  text,
  reason       text,
  note         text,
  status       text not null default 'pending',
  created_at   timestamptz not null default now(),
  handled_at   timestamptz
);

-- 6. 公告
create table if not exists public.notices (
  id          text primary key,
  body        text not null,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  created_by  text
);

-- 7. 私信
create table if not exists public.messages (
  id          text primary key,
  from_id     text not null,
  to_id       text not null,
  body        text not null,
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);

-- 8. 浏览记录（30 分钟去重）
create table if not exists public.view_log (
  id       text primary key,
  post_id  text,
  dev      text,
  at       timestamptz not null default now()
);

create index if not exists idx_posts_created on public.posts (created_at desc);
create index if not exists idx_comments_post on public.comments (post_id);
create index if not exists idx_likes_post on public.likes (post_id);
create index if not exists idx_messages_to on public.messages (to_id);

-- 开放读写（校内小范围 demo；拿到 key 的人理论上能改库，见 README）
alter table public.users     enable row level security;
alter table public.posts     enable row level security;
alter table public.comments  enable row level security;
alter table public.likes     enable row level security;
alter table public.reports   enable row level security;
alter table public.notices   enable row level security;
alter table public.messages  enable row level security;
alter table public.view_log  enable row level security;

drop policy if exists "yx_all" on public.users;
drop policy if exists "yx_all" on public.posts;
drop policy if exists "yx_all" on public.comments;
drop policy if exists "yx_all" on public.likes;
drop policy if exists "yx_all" on public.reports;
drop policy if exists "yx_all" on public.notices;
drop policy if exists "yx_all" on public.messages;
drop policy if exists "yx_all" on public.view_log;

create policy "yx_all" on public.users    for all to anon, authenticated using (true) with check (true);
create policy "yx_all" on public.posts    for all to anon, authenticated using (true) with check (true);
create policy "yx_all" on public.comments for all to anon, authenticated using (true) with check (true);
create policy "yx_all" on public.likes    for all to anon, authenticated using (true) with check (true);
create policy "yx_all" on public.reports  for all to anon, authenticated using (true) with check (true);
create policy "yx_all" on public.notices  for all to anon, authenticated using (true) with check (true);
create policy "yx_all" on public.messages for all to anon, authenticated using (true) with check (true);
create policy "yx_all" on public.view_log for all to anon, authenticated using (true) with check (true);

grant select, insert, update, delete on all tables in schema public to anon, authenticated;

-- 浏览量自增（避免多人同时浏览互相覆盖）
create or replace function public.bump_views(pid text)
returns integer
language plpgsql
security definer
as $$
declare v integer;
begin
  update public.posts set views = views + 1 where id = pid returning views into v;
  return coalesce(v, 0);
end $$;

grant execute on function public.bump_views(text) to anon, authenticated;

-- 照片存储桶（公开读，允许上传，单张上限 2MB）
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "yx_photos_read" on storage.objects;
drop policy if exists "yx_photos_write" on storage.objects;

create policy "yx_photos_read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'photos');

create policy "yx_photos_write" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'photos');
