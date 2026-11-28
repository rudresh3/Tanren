/**
 * Runtime config. Values are inlined by Next.js at build time from `env` in next.config.ts, which
 * lets us use plain names instead of the NEXT_PUBLIC_ prefix. Keep this the only place that reads
 * process.env so the names stay consistent.
 *
 * Supabase renamed its client key: new projects issue a *publishable* key (sb_publishable_…);
 * older ones have a legacy *anon* JWT. Either works with supabase-js — set whichever you have.
 */
export const ENV = {
  supabaseUrl: process.env.SUPABASE_URL || "",
  supabaseKey: process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || "",
  appUrl: process.env.APP_URL || "",
} as const;
