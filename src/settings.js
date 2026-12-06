// Settings tab: jar editor, Reset jars, export, import and erase.
import {PALETTE,escapeHtml,today,uid} from "./format.js";
import {APP_NAME,APP_SLUG} from "./config.js";
import {app,save} from "./store.js";
import {renderDash} from "./dashboard.js";
import {renderIncome} from "./income.js";
import {showTab} from "./app.js";
import {DEFAULTS,migrate} from "./calc.js";

/* ---------- Settings ---------- */
export function renderSettings(){
  const box=document.getElementById("jarEdit");box.innerHTML="";
  app.state.jars.forEach((j,idx)=>{
    const r=document.createElement("div");r.className="jaredit";
    r.innerHTML=`<span class="dot" style="background:${j.color}"></span>
      <input value="${escapeHtml(j.name)}" aria-label="Jar name">
      <input type="number" min="0" step="1" value="${j.pct}" inputmode="decimal" aria-label="Percent">
      <select aria-label="Type">
        <option value="spend"${j.type==="spend"?" selected":""}>Spending</option>
        <option value="accumulate"${j.type==="accumulate"?" selected":""}>Accumulating</option>
      </select>
      <button class="del" aria-label="Remove jar">×</button>`;
    const [nameI,pctI,typeS]=r.querySelectorAll("input,select");
    nameI.onchange=e=>{j.name=e.target.value||"Jar";save();};
    pctI.onchange=e=>{j.pct=Math.max(0,+e.target.value||0);save();checkPct();renderDash();};
    typeS.onchange=e=>{j.type=e.target.value;save();renderDash();};
    r.querySelector(".del").onclick=()=>{
      if(app.state.jars.length<=1)return;
      app.state.jars.splice(idx,1);save();renderSettings();renderDash();};
    box.appendChild(r);
  });
  checkPct();
}
function checkPct(){
  const sum=app.state.jars.reduce((s,j)=>s+(+j.pct||0),0);
  const el=document.getElementById("pctCheck");
  if(Math.abs(sum-100)<.01){el.className="pctcheck ok";el.textContent="✓ Your jars total 100%.";}
  else{el.className="pctcheck bad";el.textContent=`Your jars total ${sum}% — adjust until they reach 100% or your allocations won't add up to your income.`;}
}

document.getElementById("addJar").onclick=()=>{
  app.state.jars.push({id:uid(),name:"New jar",pct:0,type:"spend",color:PALETTE[app.state.jars.length%PALETTE.length]});
  save();renderSettings();renderDash();
};
document.getElementById("resetJars").onclick=()=>{
  // Warn when jars you added still hold entries: resetting removes those jars.
  const defIds=new Set(DEFAULTS.map(j=>j.id));
  const orphans=app.state.expenses.filter(e=>!defIds.has(e.jarId)).length;
  let msg="Reset to the six default jars and the suggested split (55% Necessities, 5% Give, 10% for the rest)? Your income and expenses stay.";
  if(orphans)msg+=`\n\n${orphans} ${orphans===1?"entry is":"entries are"} in jars you added. Those jars will be removed and the entries won't count in any jar.`;
  if(confirm(msg)){
    app.state.jars=structuredClone(DEFAULTS);save();renderSettings();renderDash();}
};
async function exportData(){
  const json=JSON.stringify(app.state,null,2);
  const filename=APP_SLUG+"-backup-"+today()+".json";
  // Phones (iOS Safari): use the share sheet so the file can be saved to Files / AirDropped.
  try{
    const file=new File([json],filename,{type:"application/json"});
    if(navigator.canShare&&navigator.canShare({files:[file]})){
      await navigator.share({files:[file],title:filename});
      return;
    }
  }catch(err){
    if(err&&err.name==="AbortError")return;   // user closed the share sheet
    // otherwise fall through to the download method
  }
  // Desktop browsers: trigger a normal file download.
  const blob=new Blob([json],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download=filename;
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
}
document.getElementById("exportBtn").onclick=exportData;
document.getElementById("importBtn").onclick=()=>document.getElementById("importFile").click();
document.getElementById("importFile").onchange=(e)=>{
  const file=e.target.files&&e.target.files[0];
  e.target.value="";              // reset so the same file can be re-imported later
  if(!file)return;
  const reader=new FileReader();
  reader.onerror=()=>alert("Couldn't read that file. Try exporting a fresh backup.");
  reader.onload=()=>{
    let data;
    try{data=JSON.parse(reader.result);}
    catch(err){alert(`That file isn't a valid ${APP_NAME} backup — it couldn't be read.`);return;}
    if(!data||!Array.isArray(data.jars)||!Array.isArray(data.income)||!Array.isArray(data.expenses)){
      alert(`That doesn't look like a ${APP_NAME} backup. A backup contains jars, income, and expenses.`);return;
    }
    const hasData=app.state.income.length||app.state.expenses.length;
    const msg=hasData
      ? `Importing will REPLACE ${document.body.classList.contains("signedin")?"your account's data":"what's in this browser"} (${app.state.income.length} income and ${app.state.expenses.length} expense entries) with the backup. This can't be undone. Continue?`
      : "Import this backup into this browser?";
    if(!confirm(msg))return;
    app.state={
      v:data.v||1,
      jars:data.jars.map((j,i)=>({
        id:j.id||uid(),name:j.name||"Jar",pct:Math.max(0,+j.pct||0),
        type:j.type==="accumulate"?"accumulate":"spend",
        color:j.color||PALETTE[i%PALETTE.length]
      })),
      income:data.income,
      expenses:data.expenses
    };
    migrate(app.state);
    save();renderSettings();renderIncome();renderDash();
    alert(`Imported ${app.state.income.length} income and ${app.state.expenses.length} expense entries.`);
  };
  reader.readAsText(file);
};
document.getElementById("wipeBtn").onclick=()=>{
  if(confirm("Erase ALL income and expenses? This can't be undone.")){
    app.state.income=[];app.state.expenses=[];save();showTab("dash");}
};
