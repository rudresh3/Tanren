/**
 * Runtime config. Values are inlined by Next.js at build time from `env` in next.config.ts, which
 * lets us use plain names (SUPABASE_URL, …) instead of the NEXT_PUBLIC_ prefix. Keep this the only
 * place that reads process.env so the names stay consistent.
 */
export const ENV = {
  supabaseUrl: process.env.SUPABASE_URL || "",
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || "",
  appUrl: process.env.APP_URL || "",
} as const;
