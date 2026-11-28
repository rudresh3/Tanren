import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ENV } from "@/lib/env";

let client: SupabaseClient | null | undefined;

export function supabaseConfigured(): boolean {
  return Boolean(ENV.supabaseUrl && ENV.supabaseAnonKey);
}

/**
 * Browser-only Supabase client (sessions persist in localStorage so the installed PWA stays
 * signed in). Returns null when config is missing so the app keeps working in local-only mode.
 */
export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  if (!supabaseConfigured() || typeof window === "undefined") {
    client = null;
    return client;
  }
  client = createClient(ENV.supabaseUrl, ENV.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
  });
  return client;
}
