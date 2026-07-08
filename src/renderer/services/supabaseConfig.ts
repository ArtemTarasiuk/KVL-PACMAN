// Renderer-safe Supabase configuration.
//
// The publishable ("sb_publishable_...") key is designed to be shipped in
// client apps — it is NOT a secret. It only permits the operations allowed by
// the table's Row Level Security policies. Never place a service-role key or a
// direct PostgreSQL connection string here (or anywhere in the app).

export const SUPABASE_URL = 'https://pqrgxhtckahvhkgvrylo.supabase.co'
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_r9PgDlvqoZjHkzSbNsP-pA_s6LI4Re9'

/** Table holding one best score per device. */
export const SCORES_TABLE = 'scores'
