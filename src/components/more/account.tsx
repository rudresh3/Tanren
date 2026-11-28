"use client";

import { useEffect, useState } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { Cloud, LogOut, Mail, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Page } from "@/components/ui/page";
import { Card, EmptyState } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { ENV } from "@/lib/env";
import { queueFullUpload, syncNow } from "@/lib/sync/engine";
import { SYNC_LABELS, useSyncStatus } from "@/components/app/sync-badge";
import { prettyDate } from "@/lib/dates";
import { haptic } from "@/lib/haptics";

/** Turn Supabase auth errors into something actionable. */
function explainAuthError(e: Error & { status?: number; code?: string }): string {
  const m = (e.message || "").toLowerCase();
  if (m.includes("invalid api key") || m.includes("api key") || e.status === 401) {
    return "Supabase rejected the API key. Use the Publishable key from Project Settings → API Keys (SUPABASE_PUBLISHABLE_KEY), check SUPABASE_URL, then redeploy.";
  }
  if (m.includes("signups not allowed") || m.includes("signup is disabled")) return "Sign-ups are disabled in Supabase → Authentication → Providers → Email. Enable “Allow new users to sign up”.";
  if (m.includes("rate limit") || e.status === 429) return "Supabase's email rate limit was hit. Wait a few minutes, or configure custom SMTP in Authentication → SMTP Settings.";
  if (m.includes("already registered") || m.includes("already exists")) return "This email already has an account — use Sign in instead.";
  if (m.includes("invalid login credentials")) return "Email or password is wrong. If you just created the account, confirm your email first.";
  if (m.includes("email not confirmed")) return "Confirm your email first — check your inbox (and spam), then sign in.";
  if (m.includes("failed to fetch") || m.includes("network")) return "Couldn't reach Supabase. Check your connection and that SUPABASE_URL is correct.";
  return `${e.message}${e.status ? ` (HTTP ${e.status})` : ""}`;
}

export function Account() {
  // Resolve the client after mount so server and client render the same first frame.
  const [sb, setSb] = useState<SupabaseClient | null | undefined>(undefined);
  useEffect(() => setSb(getSupabase()), []);
  const [session, setSession] = useState<Session | null>(null);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const { status, pending, lastSyncAt } = useSyncStatus();

  useEffect(() => {
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  if (sb === undefined) return <Page title="Account & sync" back="/more">{null}</Page>;
  if (!supabaseConfigured() || !sb) {
    return (
      <Page title="Account & sync" back="/more">
        <EmptyState icon={<Cloud />} title="Cloud sync not configured" description="Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to .env.local (see .env.example), rebuild, and run the migrations in supabase/migrations. The app works fully offline without it." />
      </Page>
    );
  }

  const submit = async () => {
    if (!email || !password) return;
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await sb.auth.signUp({ email, password });
        if (error) throw error;
        toast.success("Account created. Check your email if confirmation is required.");
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        haptic("success");
        toast.success("Signed in");
      }
      await queueFullUpload();
    } catch (e) {
      toast.error(explainAuthError(e as Error & { status?: number; code?: string }));
    } finally {
      setBusy(false);
    }
  };

  const magic = async () => {
    if (!email) return toast.error("Enter your email first");
    setBusy(true);
    try {
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${ENV.appUrl || window.location.origin}/more/account` } });
      if (error) throw error;
      toast.success("Magic link sent. Open it on this device.");
    } catch (e) {
      toast.error(explainAuthError(e as Error & { status?: number; code?: string }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title="Account & sync" back="/more">
      <div className="grid gap-3">
        {session ? (
          <>
            <Card className="p-5">
              <div className="flex items-center gap-3">
                <div className="grid size-12 place-items-center rounded-full bg-accent-soft text-accent">
                  <Cloud className="size-6" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[16px] font-semibold">{session.user.email}</p>
                  <p className="text-[12.5px] text-muted">{SYNC_LABELS[status]}{pending ? ` · ${pending} pending` : ""}</p>
                  {lastSyncAt ? <p className="text-[11.5px] text-muted-2">Last sync {prettyDate(lastSyncAt.slice(0, 10), true)} {new Date(lastSyncAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</p> : null}
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => syncNow()} loading={status === "syncing"}>
                  <RefreshCw /> Sync now
                </Button>
                <Button
                  variant="danger"
                  onClick={async () => {
                    await sb.auth.signOut();
                    toast("Signed out. Your data stays on this device.");
                  }}
                >
                  <LogOut /> Sign out
                </Button>
              </div>
            </Card>
            <p className="px-1 text-[12px] leading-snug text-muted-2">Every change is saved to this device first and queued; it uploads automatically when you&apos;re online. On a new device, sign in and your cloud data merges in (newest edit wins). Progress photos never leave the device.</p>
          </>
        ) : (
          <>
            <Card className="grid gap-4 p-4">
              <Segmented value={mode} onChange={setMode} options={[{ value: "signin", label: "Sign in" }, { value: "signup", label: "Create account" }]} />
              <Field label="Email">
                <Input type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </Field>
              <Field label="Password">
                <Input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />
              </Field>
              <Button size="lg" block onClick={submit} loading={busy} disabled={!email || password.length < 8}>
                {mode === "signup" ? "Create account & back up" : "Sign in & sync"}
              </Button>
              <Button variant="ghost" block onClick={magic} disabled={busy}>
                <Mail /> Email me a magic link instead
              </Button>
            </Card>
            <p className="px-1 text-[12px] leading-snug text-muted-2">Sync is optional. Without an account, everything stays in this device&apos;s storage. Tip: on an installed PWA, email + password is the most reliable sign-in because magic links open in Safari.</p>
          </>
        )}
      </div>
    </Page>
  );
}
