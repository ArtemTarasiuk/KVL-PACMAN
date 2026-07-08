# Supabase — Online Leaderboard

The online leaderboard is **live** as of Milestone 3.

## One-time setup

1. Open your Supabase project → **SQL Editor**.
2. Run [`schema.sql`](./schema.sql) to create `public.scores`, its index and the
   Row Level Security policies.

That's it — the app already ships with the project URL and publishable key.

## Configuration used by the app

| Setting          | Value                                                   |
| ---------------- | ------------------------------------------------------- |
| Project URL      | `https://pqrgxhtckahvhkgvrylo.supabase.co`              |
| Publishable key  | `sb_publishable_r9PgDlvqoZjHkzSbNsP-pA_s6LI4Re9`        |
| Table            | `public.scores`                                         |
| Upsert key       | `device_id` (UNIQUE)                                     |

Defined in [`src/renderer/services/supabaseConfig.ts`](../src/renderer/services/supabaseConfig.ts).

> The **publishable** key is meant to ship in client apps — it is not a secret
> and only permits what the RLS policies allow. Never embed a service-role key
> or a direct PostgreSQL connection string anywhere in the app.

## Table

| Column        | Type          | Notes                                  |
| ------------- | ------------- | -------------------------------------- |
| `id`          | uuid          | primary key                            |
| `device_id`   | text          | **unique** — one best score per device |
| `player_name` | text          | 1–20 chars                             |
| `score`       | integer       | ≥ 0                                    |
| `level`       | integer       | ≥ 1                                    |
| `updated_at`  | timestamptz   | refreshed on every better save         |
| `created_at`  | timestamptz   | first insert                           |

## RLS assumptions

- Anonymous **read** of all rows (public leaderboard).
- Anonymous **insert/update** constrained by value checks (name length, score/
  level ranges). The client only ever writes a strictly better result for its
  own `device_id`. For stronger guarantees (e.g. preventing a client from
  overwriting another device's row) move the upsert behind an authenticated
  user or an Edge Function — the app's provider interface would not change.

## Why no direct PostgreSQL connection string?

A direct `postgres://…` string embeds credentials that grant broad database
access and would bypass Row Level Security. The app instead uses the Supabase
PostgREST endpoint with the publishable key over HTTPS, so every request is
still subject to RLS and no privileged secret ships in the binary.
