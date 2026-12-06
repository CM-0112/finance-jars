// Income tab: list of paychecks and the add/edit form.
import {escapeHtml,fmt,today,uid} from "./format.js";
import {app,save} from "./store.js";
import {renderDash} from "./dashboard.js";
import {shiftMonth,ym} from "./calc.js";

/* ---------- Income ---------- */
export function renderIncome(){
  const box=document.getElementById("incList");
  const items=[...app.state.income].sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  if(!items.length){box.innerHTML='<div class="empty">No income yet. Add a paycheck above to fund your jars.</div>';return;}
  box.innerHTML="";
  items.forEach(i=>{
    const row=document.createElement("div");row.className="row";
    const earned=(i.earnedStart&&i.earnedEnd)?` · earned ${i.earnedStart} – ${i.earnedEnd}`:"";
    row.innerHTML=`<div class="meta"><div class="t">${escapeHtml(i.source||"Income")}</div>
        <div class="s">Received ${i.date||""}${earned}</div></div>
      <div style="display:flex;align-items:center;gap:2px;">
        <span class="amt num" style="color:var(--good)">+${fmt.format(+i.amount||0)}</span>
        <button class="iconbtn editInc" aria-label="Edit income"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>
        <button class="del" aria-label="Delete income">×</button></div>`;
    row.querySelector(".editInc").onclick=()=>editIncome(i);
    row.querySelector(".del").onclick=()=>{
      app.state.income=app.state.income.filter(x=>x.id!==i.id);
      if(editingIncId===i.id)resetIncForm();
      save();renderIncome();renderDash();};
    box.appendChild(row);
  });
}

let editingIncId=null;
function resetIncForm(){
  editingIncId=null;
  document.getElementById("incAmt").value="";
  document.getElementById("incSrc").value="";
  document.getElementById("incDate").value=today();
  document.getElementById("incEarnStart").value="";
  document.getElementById("incEarnEnd").value="";
  document.getElementById("incFormTitle").textContent="Add income";
  document.getElementById("addInc").textContent="Add income";
  document.getElementById("cancelInc").style.display="none";
}
function editIncome(inc){
  editingIncId=inc.id;
  document.getElementById("incAmt").value=inc.amount;
  document.getElementById("incSrc").value=inc.source||"";
  document.getElementById("incDate").value=inc.date||today();
  document.getElementById("incEarnStart").value=inc.earnedStart||"";
  document.getElementById("incEarnEnd").value=inc.earnedEnd||"";
  document.getElementById("incFormTitle").textContent="Edit income";
  document.getElementById("addInc").textContent="Save changes";
  document.getElementById("cancelInc").style.display="block";
  document.getElementById("incFormTitle").scrollIntoView({behavior:"smooth",block:"start"});
  setTimeout(()=>document.getElementById("incAmt").focus(),120);
}
document.getElementById("cancelInc").onclick=resetIncForm;
document.getElementById("addInc").onclick=()=>{
  const amt=parseFloat(document.getElementById("incAmt").value);
  if(!(amt>0)){document.getElementById("incAmt").focus();return;}
  const es=document.getElementById("incEarnStart").value;
  const ee=document.getElementById("incEarnEnd").value;
  const validPeriod=es&&ee&&ee>=es;
  const fields={
    date:document.getElementById("incDate").value||today(),
    source:document.getElementById("incSrc").value.trim()||"Income",amount:amt,
    earnedStart:validPeriod?es:null,
    earnedEnd:validPeriod?ee:null
  };
  if(editingIncId){
    const inc=app.state.income.find(x=>x.id===editingIncId);
    if(inc)Object.assign(inc,fields);
  }else{
    app.state.income.push({id:uid(),...fields});
  }
  resetIncForm();
  app.allTime=false;app.viewMonth=shiftMonth(ym(validPeriod?ee:fields.date),1);
  save();renderIncome();renderDash();
};
document.getElementById("incDate").value=today();
