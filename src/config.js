// The app's working name lives here. The final name will be chosen before the iOS app (Phase 3).
// To rename: change APP_NAME, then update the <title> and <h1> in index.html to match
// (tests/config.test.js fails until they do). Backups keep importing under any name.
export const APP_NAME = "Jars";
// Used in file names, for example "jars-backup-2026-12-05.json".
export const APP_SLUG = APP_NAME.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ---------- Accounts (Phase 2) ----------
// Supabase project "jars". The publishable key is meant to be public: it only identifies the
// project, and the database's security rules decide what each signed-in account can see.
// The secret key is never put in this repo.
export const SUPABASE_URL = "https://pyvgagafdcriraplsqyd.supabase.co";
export const SUPABASE_KEY = "sb_publishable_JxwF6aV1Q00FykW5xEmH7g_McWrP2o9";
// Off on the live site until Phase 2 is finished. Previews turn it on with ?accounts=1.
export const ACCOUNTS_ON = false;
