-- KVL Arcade — Supabase schema for the online leaderboard.
-- Apply this in the Supabase SQL editor.
--
-- One best score per device: device_id is UNIQUE and used as the upsert key.
-- The client (renderer) uses only the publishable/anon key and connects over
-- HTTPS/PostgREST — never a direct PostgreSQL connection string, never a
-- service-role key.

create table if not exists public.scores (
  id          uuid        primary key default gen_random_uuid(),
  device_id   text        not null unique,
  player_name text        not null check (char_length(player_name) between 1 and 20),
  score       integer     not null check (score >= 0),
  level       integer     not null default 1 check (level >= 1),
  updated_at  timestamptz not null default now(),
  created_at  timestamptz not null default now()
);

-- Fast "top N" ordering.
create index if not exists scores_score_level_idx
  on public.scores (score desc, level desc, updated_at asc);

-- Row Level Security: clients use the publishable (anon) key only.
alter table public.scores enable row level security;

-- Anyone may read the leaderboard.
drop policy if exists "scores_public_read" on public.scores;
create policy "scores_public_read"
  on public.scores for select
  using (true);

-- Anyone may insert their own row.
drop policy if exists "scores_public_insert" on public.scores;
create policy "scores_public_insert"
  on public.scores for insert
  with check (
    score >= 0
    and level >= 1
    and char_length(player_name) between 1 and 20
  );

-- Anyone may update (the upsert path). The app only writes a strictly better
-- result for its own device_id; tighten with auth/edge functions if needed.
drop policy if exists "scores_public_update" on public.scores;
create policy "scores_public_update"
  on public.scores for update
  using (true)
  with check (
    score >= 0
    and level >= 1
    and char_length(player_name) between 1 and 20
  );
