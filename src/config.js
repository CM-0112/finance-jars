// The app's working name lives here. The final name will be chosen before the iOS app (Phase 3).
// To rename: change APP_NAME, then update the <title> and <h1> in index.html to match
// (tests/config.test.js fails until they do). Backups keep importing under any name.
export const APP_NAME = "Jars";
// Used in file names, for example "jars-backup-2026-12-05.json".
export const APP_SLUG = APP_NAME.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
