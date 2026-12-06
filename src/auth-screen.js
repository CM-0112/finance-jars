// Sign in, sign up, email confirmation, forgot password and new password screens.
// Only loaded when the accounts switch is on. Until someone is signed in, the app stays hidden.
import { getClient, redirectUrl } from "./accounts.js";
import { APP_NAME } from "./config.js";
import { startCloud, stopCloud } from "./cloud.js";
import { setCloudSave } from "./store.js";

const $ = id => document.getElementById(id);
const VIEWS = ["authLogin", "authSignup", "authCheck", "authForgot", "authNewPass"];
const MIN_PASSWORD = 8;
let current = "authLogin";
let startedFor = null; // the account whose data is loaded
let render = () => {};
let pendingEmail = "";
// A password-reset link signs the person in so they can choose a new password.
// Read this before the library clears the link from the address bar.
let recovering = /(^|[#&])type=recovery(&|$)/.test(location.hash);
// An expired or already-used email link comes back with an error in the address.
const linkError = /(^|[#&])error_code=/.test(location.hash) || /[?&]error_code=/.test(location.search);

function show(view, msg = "", kind = "") {
  current = view;
  VIEWS.forEach(v => { $(v).hidden = v !== view; });
  setMsg(msg, kind);
  const first = $(view).querySelector("input");
  if (first) setTimeout(() => first.focus(), 50);
}
function setMsg(msg, kind = "") {
  const el = $(current).querySelector(".authmsg");
  el.textContent = msg;
  el.className = "authmsg" + (kind ? " " + kind : "");
}
function lock(on) {
  document.body.classList.toggle("locked", on);
  $("authScreen").hidden = !on;
}
function busy(form, on) {
  form.querySelectorAll("button").forEach(b => { b.disabled = on; });
}

// Plain-language versions of Supabase's error messages.
function friendly(err) {
  const code = err?.code || "";
  const msg = (err?.message || "").toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login")) return "That email and password don't match. Try again or reset your password.";
  if (code === "email_not_confirmed" || msg.includes("not confirmed")) return "Confirm your email first: open the link we sent you.";
  if (code === "over_email_send_rate_limit" || msg.includes("rate limit")) return "Too many emails were sent. Wait a few minutes and try again.";
  if (code === "weak_password" || msg.includes("password should")) return `Choose a stronger password, at least ${MIN_PASSWORD} characters.`;
  if (code === "same_password") return "Choose a password you haven't used for this account before.";
  if (msg.includes("fetch") || msg.includes("network")) return "Can't reach the server. Check your connection and try again.";
  return err?.message || "Something went wrong. Try again.";
}

function showAccount(user) {
  $("accountPanel").hidden = false;
  $("acctEmail").textContent = user?.email || "";
}
// Load the account's data, then show the app.
// Supabase reports a sign-in more than once (the saved session, then the sign-in itself),
// so a second call waits for the first instead of loading the data twice.
let entering = null;
function enter(user) {
  if (!entering) {
    entering = (async () => {
      if (startedFor !== user.id) {
        if (startedFor) await stopCloud();
        setMsg("Loading your data…");
        await startCloud(user, render);
        startedFor = user.id;
      }
      document.body.classList.add("signedin");
      lock(false);
      showAccount(user);
    })().finally(() => { entering = null; });
  }
  return entering;
}
async function leave() {
  document.body.classList.remove("signedin");
  if (startedFor) { await stopCloud(); startedFor = null; }
  render();
}

export async function startAuth(opts = {}) {
  render = opts.render || render;
  // With accounts on, nothing is saved to the browser's old storage: that data stays as it was
  // until it's imported into an account.
  setCloudSave(() => Promise.resolve());
  document.querySelectorAll(".authAppName").forEach(el => { el.textContent = APP_NAME; });
  lock(true);
  show(recovering ? "authNewPass" : "authLogin");
  if (linkError) setMsg("That email link has expired or was already used. Sign in, or ask for a new link below.", "err");
  const sb = await getClient();

  // Navigation between views
  $("toSignup").onclick = () => show("authSignup");
  $("toForgot").onclick = () => { $("forgotEmail").value = $("loginEmail").value; show("authForgot"); };
  document.querySelectorAll(".toLogin").forEach(b => { b.onclick = () => show("authLogin"); });

  $("authLogin").onsubmit = async e => {
    e.preventDefault();
    const email = $("loginEmail").value.trim(), password = $("loginPassword").value;
    busy(e.target, true); setMsg("Signing in…");
    const { error } = await sb.auth.signInWithPassword({ email, password });
    busy(e.target, false);
    if (error) {
      setMsg(friendly(error), "err");
      if (error.code === "email_not_confirmed") { pendingEmail = email; $("loginResend").hidden = false; }
    } else {
      $("loginPassword").value = "";
    }
  };
  $("loginResend").onclick = async () => {
    const { error } = await sb.auth.resend({ type: "signup", email: pendingEmail, options: { emailRedirectTo: redirectUrl() } });
    setMsg(error ? friendly(error) : `We sent a new link to ${pendingEmail}.`, error ? "err" : "ok");
  };

  $("authSignup").onsubmit = async e => {
    e.preventDefault();
    const email = $("signupEmail").value.trim(), password = $("signupPassword").value;
    if (password.length < MIN_PASSWORD) return setMsg(`Use at least ${MIN_PASSWORD} characters for your password.`, "err");
    if (password !== $("signupConfirm").value) return setMsg("The two passwords don't match.", "err");
    busy(e.target, true); setMsg("Creating your account…");
    const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirectUrl() } });
    busy(e.target, false);
    if (error) return setMsg(friendly(error), "err");
    $("signupPassword").value = $("signupConfirm").value = "";
    if (!data.session) {
      pendingEmail = email;
      $("checkEmail").textContent = email;
      show("authCheck");
    }
  };
  $("checkResend").onclick = async () => {
    const { error } = await sb.auth.resend({ type: "signup", email: pendingEmail, options: { emailRedirectTo: redirectUrl() } });
    setMsg(error ? friendly(error) : "Sent again. Check your inbox and spam folder.", error ? "err" : "ok");
  };

  $("authForgot").onsubmit = async e => {
    e.preventDefault();
    const email = $("forgotEmail").value.trim();
    busy(e.target, true);
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl() });
    busy(e.target, false);
    // Same message whether or not the account exists, so the form can't be used to look up emails.
    setMsg(error ? friendly(error) : `If there's an account for ${email}, a reset link is on its way.`, error ? "err" : "ok");
  };

  $("authNewPass").onsubmit = async e => {
    e.preventDefault();
    const password = $("newPassword").value;
    if (password.length < MIN_PASSWORD) return setMsg(`Use at least ${MIN_PASSWORD} characters for your password.`, "err");
    if (password !== $("newConfirm").value) return setMsg("The two passwords don't match.", "err");
    busy(e.target, true);
    const { data, error } = await sb.auth.updateUser({ password });
    busy(e.target, false);
    if (error) return setMsg(friendly(error), "err");
    $("newPassword").value = $("newConfirm").value = "";
    recovering = false;
    await enter(data.user);
  };

  $("signOutBtn").onclick = async () => {
    await sb.auth.signOut();
  };

  sb.auth.onAuthStateChange((event, session) => {
    // Supabase calls made directly inside this callback can stall, so the work runs just after it.
    setTimeout(async () => {
      if (event === "PASSWORD_RECOVERY") { recovering = true; lock(true); show("authNewPass"); return; }
      if (session && !recovering) {
        await enter(session.user);
      } else if (!session) {
        recovering = false;
        $("accountPanel").hidden = true;
        lock(true);
        if (current === "authNewPass") show("authLogin");
        await leave();
      }
    }, 0);
  });
}
