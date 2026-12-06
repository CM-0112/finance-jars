// Entry point: tab switching and first render. Loaded by index.html.
import {renderDash} from "./dashboard.js";
import {renderIncome} from "./income.js";
import {renderSettings} from "./settings.js";
import "./expense-sheet.js";
import {accountsEnabled} from "./accounts.js";

/* ---------- wiring ---------- */
export function showTab(t){
  document.querySelectorAll("nav.tabs button").forEach(b=>b.setAttribute("aria-selected",b.dataset.tab===t));
  ["dash","income","settings"].forEach(s=>document.getElementById(s).hidden=(s!==t));
  if(t==="dash")renderDash();if(t==="income")renderIncome();if(t==="settings")renderSettings();
}
document.querySelectorAll("nav.tabs button").forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
// With accounts on, the sign-in screen covers the app until someone is signed in.
const currentTab=()=>document.querySelector("nav.tabs button[aria-selected=true]")?.dataset.tab||"dash";
if(accountsEnabled())import("./auth-screen.js").then(m=>m.startAuth({render:()=>showTab(currentTab())}));
showTab("dash");
