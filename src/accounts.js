// The accounts switch and the Supabase client.
// Previews turn accounts on with ?accounts=1 (remembered in this browser) and off with ?accounts=0.
import { ACCOUNTS_ON, SUPABASE_URL, SUPABASE_KEY } from "./config.js";

const FLAG = "accounts.preview";

export function accountsEnabled() {
  if (ACCOUNTS_ON) return true;
  try {
    const p = new URLSearchParams(location.search).get("accounts");
    if (p === "1") localStorage.setItem(FLAG, "1");
    if (p === "0") localStorage.removeItem(FLAG);
    return localStorage.getItem(FLAG) === "1";
  } catch (e) {
    return false;
  }
}

// Email links come back to the same page, with the switch kept on while previewing.
export function redirectUrl() {
  return location.origin + location.pathname + (ACCOUNTS_ON ? "" : "?accounts=1");
}

let client = null;
// The library is only downloaded when accounts are on.
export async function getClient() {
  if (!client) {
    const { createClient } = await import("./vendor/supabase.js");
    client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      // "implicit" lets an email link work even when it's opened on a different device or app
      // than the one that asked for it (for example, signing up on a laptop and confirming on a phone).
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit" },
    });
  }
  return client;
}
