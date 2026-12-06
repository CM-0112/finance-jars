// Signed-in data: loads the account's data from Supabase, saves each change, and keeps other
// devices in step. The account is the source of truth; this device keeps a copy for offline viewing.
import { getClient } from "./accounts.js";
import { app, setCloudSave, browserData, emptyState } from "./store.js";
import { TABLES, toRows, fromRows, diff, isEmptyDiff, summarize } from "./sync.js";
import { migrate } from "./calc.js";
import { fmt, today, PALETTE, uid } from "./format.js";

const $ = id => document.getElementById(id);
let sb = null, user = null, synced = null, channel = null, render = () => {};
let queue = Promise.resolve();
let reloadTimer = null;

const cacheKey = () => "jars.cache." + user.id;
const importedKey = () => "jars.imported." + user.id;

function status(text, kind = "") {
  const el = $("syncStatus");
  if (el) { el.textContent = text; el.className = "syncstatus" + (kind ? " " + kind : ""); }
}
function banner(text) {
  const el = $("syncbar");
  el.textContent = text || "";
  el.hidden = !text;
}
function writeCache() {
  try { localStorage.setItem(cacheKey(), JSON.stringify(app.state)); } catch (e) { /* cache is optional */ }
}
function readCache() {
  try { const raw = localStorage.getItem(cacheKey()); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
}

async function fetchAll() {
  const rows = {};
  for (const t of TABLES) {
    let q = sb.from(t).select("*").is("deleted_at", null);
    q = t === "jars" ? q.order("sort_order") : q.order("created_at").order("id");
    const { data, error } = await q;
    if (error) throw error;
    rows[t] = data;
  }
  return rows;
}

function adopt(rows) {
  app.state = fromRows(rows);
  synced = toRows(app.state);
  writeCache();
}

// Bring this device up to date with the account. Waits for any saves still being sent.
function reload() {
  queue = queue.then(async () => {
    try {
      adopt(await fetchAll());
      banner(navigator.onLine ? "" : offlineText);
      status("Up to date");
      render();
    } catch (e) {
      status("Couldn't refresh. Showing what's on this device.", "err");
    }
  });
  return queue;
}
function reloadSoon() { clearTimeout(reloadTimer); reloadTimer = setTimeout(reload, 400); }

const offlineText = "You're offline. You can look at your data, but changes need a connection.";

// Sends what changed since the last successful save. Called after every edit.
function cloudSave() {
  if (!navigator.onLine) {
    // Adding and editing need a connection: undo the change on screen.
    app.state = fromRows(synced);
    render();
    banner(offlineText);
    alert("You're offline, so that change wasn't saved. Try again when you're back online.");
    return queue;
  }
  writeCache();
  const next = toRows(structuredClone(app.state));
  queue = queue.then(async () => {
    const d = diff(synced, next);
    if (isEmptyDiff(d)) return;
    status("Saving…");
    try {
      await send(d);
      synced = next;
      status("Saved");
    } catch (e) {
      status("Couldn't save. Reloading your account's data.", "err");
      alert("That change couldn't be saved. The app will reload your data from your account.");
      try { adopt(await fetchAll()); render(); } catch (e2) { /* keep what's on screen */ }
    }
  });
  return queue;
}

async function send(d) {
  const base = Date.now();
  for (const t of TABLES) {
    const { added, changed, removed } = d[t];
    if (added.length) {
      // New rows keep the order they were added in, so lists show them the same way on every device.
      const rows = added.map((r, i) => ({ ...r, user_id: user.id, deleted_at: null, created_at: new Date(base + i).toISOString() }));
      const { error } = await sb.from(t).upsert(rows, { onConflict: "user_id,id" });
      if (error) throw error;
    }
    if (changed.length) {
      const rows = changed.map(r => ({ ...r, user_id: user.id, deleted_at: null }));
      const { error } = await sb.from(t).upsert(rows, { onConflict: "user_id,id" });
      if (error) throw error;
    }
    if (removed.length) {
      const { error } = await sb.from(t).update({ deleted_at: new Date().toISOString() }).eq("user_id", user.id).in("id", removed);
      if (error) throw error;
    }
  }
}

// ---------- First sign-in: data saved in this browser before accounts ----------
function normalize(data) {
  const st = {
    v: data.v || 1,
    jars: data.jars.map((j, i) => ({
      id: j.id || uid(), name: j.name || "Jar", pct: Math.max(0, +j.pct || 0),
      type: j.type === "accumulate" ? "accumulate" : "spend", color: j.color || PALETTE[i % PALETTE.length],
    })),
    income: data.income, expenses: data.expenses,
  };
  migrate(st);
  return st;
}

function ask(dialog) {
  return new Promise(resolve => {
    $("importScrim").classList.add("open");
    dialog(resolve);
  }).finally(() => $("importScrim").classList.remove("open"));
}

async function offerBrowserData(accountRows) {
  const local = browserData();
  const hasLocal = local && Array.isArray(local.income) && Array.isArray(local.expenses) && (local.income.length || local.expenses.length);
  if (!hasLocal || localStorage.getItem(importedKey())) return;
  const accountEmpty = !accountRows.income.length && !accountRows.expenses.length;
  const s = summarize(local);
  $("importSummary").innerHTML =
    `<li><b>${s.incomeCount}</b> income entries, ${fmt.format(s.income)} in total</li>` +
    `<li><b>${s.expenseCount}</b> expenses and deposits: ${fmt.format(s.spent)} spent, ${fmt.format(s.saved)} saved</li>` +
    `<li><b>${s.jars}</b> jars with your percentages</li>`;
  if (accountEmpty) {
    $("importTitle").textContent = "Bring your data into your account?";
    $("importText").textContent = "This browser has data from before you had an account:";
    $("importGo").textContent = "Import into my account";
    $("importGo").hidden = false;
    $("importLater").textContent = "Not now";
    $("importDownload").hidden = true;
  } else {
    $("importTitle").textContent = "This browser has older data";
    $("importText").textContent = "Your account already has data, so it's what you'll see. This browser also has data from before you had an account:";
    $("importGo").hidden = true;
    $("importDownload").hidden = false;
    $("importLater").textContent = "Dismiss";
  }
  const choice = await ask(resolve => {
    $("importGo").onclick = () => resolve("import");
    $("importLater").onclick = () => resolve("later");
    $("importDownload").onclick = () => {
      const blob = new Blob([JSON.stringify(local, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "browser-backup-" + today() + ".json";
      document.body.appendChild(a); a.click(); a.remove();
    };
  });
  if (choice === "import") {
    status("Importing…");
    app.state = normalize(local);
    render();
    await cloudSave();
    // Check the account now holds exactly what was imported.
    const check = toRows(fromRows(await fetchAll()));
    if (isEmptyDiff(diff(check, toRows(app.state)))) {
      localStorage.setItem(importedKey(), new Date().toISOString());
      status("Imported");
      alert(`Imported ${s.incomeCount} income entries and ${s.expenseCount} expenses into your account.`);
    } else {
      status("The import didn't finish. Sign out and back in to try again.", "err");
    }
  } else if (!accountEmpty) {
    localStorage.setItem(importedKey(), "dismissed");
  }
}

// ---------- Start and stop ----------
export async function startCloud(signedInUser, renderAll) {
  render = renderAll;
  user = signedInUser;
  sb = await getClient();
  setCloudSave(cloudSave);
  $("dataPanelText").textContent = "Your data is saved to your account and kept in step on every device you sign in on. Export a backup any time.";
  try {
    const rows = await fetchAll();
    adopt(rows);
    render();
    status("Up to date");
    await offerBrowserData(rows);
  } catch (e) {
    const cached = readCache();
    app.state = cached || emptyState();
    synced = cached ? toRows(cached) : null;
    render();
    banner(navigator.onLine ? "Couldn't reach your account. Showing what's on this device." : offlineText);
    status("Not connected", "err");
  }
  channel = sb.channel("sync-" + user.id);
  for (const t of TABLES) {
    channel.on("postgres_changes", { event: "*", schema: "public", table: t, filter: `user_id=eq.${user.id}` }, reloadSoon);
  }
  channel.subscribe();
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);
}

function onVisible() { if (document.visibilityState === "visible" && user) reload(); }
function onOnline() { banner(""); if (user) reload(); }
function onOffline() { banner(offlineText); }

export async function stopCloud() {
  if (channel) { try { await sb.removeChannel(channel); } catch (e) { /* already closed */ } }
  channel = null;
  document.removeEventListener("visibilitychange", onVisible);
  window.removeEventListener("online", onOnline);
  window.removeEventListener("offline", onOffline);
  // Don't leave this account's data on a device after signing out.
  if (user) { try { localStorage.removeItem(cacheKey()); } catch (e) { /* ignore */ } }
  setCloudSave(() => Promise.resolve()); // signed out: nothing to save
  user = null; synced = null;
  app.state = emptyState();
  banner("");
}
