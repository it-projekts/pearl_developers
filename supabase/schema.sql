-- Pearl Developers: student bookings and exam results.
-- Run once in Supabase: open your project → SQL Editor → New query → paste all of this → Run.
-- Students sign in with Supabase Auth; everything below is read and written only by the
-- website's server functions (with the service key), so no one can read other students' data.

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users (id) on delete cascade,
  student_name text not null,
  email text not null,
  phone text not null default '',
  course_slug text not null,
  course text not null,
  cls text not null default '',
  when_text text not null default '',
  note text not null default '',
  status text not null default 'waiting' check (status in ('waiting', 'scheduled', 'done', 'cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists bookings_student on public.bookings (student_id, created_at desc);
create index if not exists bookings_status on public.bookings (status, created_at);

create table if not exists public.exam_results (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users (id) on delete cascade,
  student_name text not null,
  email text not null,
  course_slug text not null,
  course text not null,
  score int not null,
  total int not null,
  passed boolean not null,
  taken_at timestamptz not null default now()
);
create index if not exists exam_results_student on public.exam_results (student_id, course_slug, taken_at desc);

-- Lock both tables: with row level security on and no policies, only the server (service key) can use them.
alter table public.bookings enable row level security;
alter table public.exam_results enable row level security;
