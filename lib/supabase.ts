import { createClient, type SupabaseClient } from "@supabase/supabase-js";
let client: SupabaseClient | null = null;
const memory = new Map<string, string>();
const tabStorage = {
  getItem(key: string) {
    try {
      return window.sessionStorage.getItem(key) ?? memory.get(key) ?? null;
    } catch {
      return memory.get(key) ?? null;
    }
  },
  setItem(key: string, value: string) {
    try {
      window.sessionStorage.setItem(key, value);
    } catch {
      memory.set(key, value);
    }
  },
  removeItem(key: string) {
    memory.delete(key);
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      /* In-memory fallback when storage is unavailable. */
    }
  },
};
export function configuration(): { ready: boolean; message?: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key)
    return {
      ready: false,
      message:
        "Add the Supabase project URL and public key to your deployment environment, then rebuild.",
    };
  try {
    if (new URL(url).protocol !== "https:")
      return {
        ready: false,
        message: "Your Supabase project URL must use HTTPS.",
      };
  } catch {
    return {
      ready: false,
      message: "Check the Supabase project URL in your deployment environment.",
    };
  }
  if (key.startsWith("sb_secret_"))
    return {
      ready: false,
      message: "Use a public publishable key, never a secret key.",
    };
  // Legacy anon JWTs are public configuration; prevent accidental service-role use.
  try {
    const middle = key.split(".")[1];
    if (
      middle &&
      typeof atob === "function" &&
      JSON.parse(atob(middle.replaceAll("-", "+").replaceAll("_", "/")))
        .role === "service_role"
    )
      return {
        ready: false,
        message:
          "A service-role key cannot be used in the dashboard. Replace it with a public key.",
      };
  } catch {
    /* Opaque publishable keys are valid. */
  }
  return { ready: true };
}
export function getSupabase() {
  if (!configuration().ready)
    throw new Error("Dashboard configuration is incomplete.");
  if (!client)
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          storage: typeof window !== "undefined" ? tabStorage : undefined,
        },
      },
    );
  return client;
}
export function friendlyError(error: unknown): string {
  const e = error as {
    code?: string;
    message?: string;
    name?: string;
    status?: number;
  };
  if (e?.name === "AbortError" || e?.name === "TimeoutError")
    return "This is taking longer than expected. Check your connection and try again.";
  if (e?.code === "P0002")
    return "A newer snapshot replaced this report. Refresh the published reports to continue.";
  if (e?.code === "42501")
    return "Your account is signed in but has no dashboard access. Ask your administrator to add your user ID to dashboard_readers.";
  if (e?.code === "PGRST202" || e?.code === "42883")
    return "The dashboard read functions are not installed yet. Ask your administrator to run the included dashboard SQL migration.";
  if (e?.status === 429)
    return "Too many requests. Wait a moment, then try again.";
  if (e?.status === 401)
    return "Your session has expired. Sign in again to continue.";
  if (e?.code === "invalid_credentials" || e?.status === 400)
    return "We couldn’t sign you in. Check your email and password and try again.";
  if (e?.message?.toLowerCase().includes("fetch"))
    return "We couldn’t reach Supabase. Check your connection and try again.";
  return "We couldn’t complete that request. Your published reports are safe. Please try again.";
}
