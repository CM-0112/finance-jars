// The add/edit sheet for expenses, refunds, deposits and withdrawals.
import {escapeHtml,today,uid} from "./format.js";
import {app,jarById,save} from "./store.js";
import {showTab} from "./app.js";
import {isDep,ym} from "./calc.js";

/* ---------- Expense sheet ---------- */
let pickedJar=null;
let editingExpId=null;
let expKind="expense";
export function openExp(exp){
  editingExpId=exp?exp.id:null;
  const preset=(!app.allTime&&app.jarFilter&&jarById(app.jarFilter))?app.jarFilter:null;
  pickedJar=exp?exp.jarId:(preset||app.state.jars[0]?.id||null);
  document.getElementById("expAmt").value=exp?Math.abs(+exp.amount||0):"";
  document.getElementById("expNote").value=exp?(exp.note||""):"";
  document.getElementById("expDate").value=exp?(exp.date||today()):today();
  document.getElementById("expPaid").value=(exp&&exp.paidWith)||"Credit card";
  document.getElementById("expCard").value=exp?(exp.cardName||""):"";
  const pj=jarById(pickedJar);
  let kind=defaultKind(pj);
  if(exp){
    if(isDep(exp))kind="deposit";
    else if(pj&&pj.type==="accumulate")kind="withdrawal";
    else kind=(+exp.amount<0)?"refund":"expense";
  }
  document.getElementById("expExtra").checked=!!(exp&&exp.extra);
  setExpKind(kind);
  const chips=document.getElementById("jarChips");chips.innerHTML="";
  app.state.jars.forEach(j=>{
    const b=document.createElement("button");b.className="chip";b.type="button";
    b.setAttribute("aria-pressed",j.id===pickedJar);
    b.innerHTML=`<span class="dot" style="background:${j.color}"></span>${escapeHtml(j.name)}`;
    b.onclick=()=>{
      const prevType=jarById(pickedJar)?.type;
      pickedJar=j.id;[...chips.children].forEach(c=>c.setAttribute("aria-pressed","false"));b.setAttribute("aria-pressed","true");
      if(j.type!==prevType)setExpKind(defaultKind(j)); // switch Expense/Refund <-> Deposit/Withdrawal
    };
    chips.appendChild(b);
  });
  document.getElementById("expScrim").classList.add("open");
  setTimeout(()=>document.getElementById("expAmt").focus(),120);
}
function closeExp(){document.getElementById("expScrim").classList.remove("open");editingExpId=null;}
function defaultKind(j){return j&&j.type==="accumulate"?"deposit":"expense";}
function updateCardField(){
  document.getElementById("cardNameField").style.display=
    (expKind!=="deposit"&&document.getElementById("expPaid").value==="Credit card")?"block":"none";
}
document.getElementById("expPaid").onchange=updateCardField;
function setExpKind(kind){
  expKind=kind;
  const acc=kind==="deposit"||kind==="withdrawal";
  document.querySelectorAll("#expKindToggle .seg").forEach(b=>{
    b.hidden=acc!==(b.dataset.kind==="deposit"||b.dataset.kind==="withdrawal");
    b.setAttribute("aria-pressed",b.dataset.kind===kind);
  });
  const noun=kind;
  document.getElementById("expHint").innerHTML=acc
    ? "Deposits fill an accumulating jar and don't count as spending. Log a <b>withdrawal</b> when you take money out of savings (for example, moving it from your savings account) to spend it. Spending this month's leftover instead? Log it as an expense in a spending jar."
    : "Log every purchase once — card or cash. Never log a credit-card <b>bill payment</b> here; those purchases are already counted.";
  document.getElementById("paidField").style.display=kind==="deposit"?"none":"block";
  document.getElementById("extraField").style.display=kind==="deposit"?"block":"none";
  updateCardField();
  document.getElementById("expTitle").textContent=(editingExpId?"Edit ":"Add ")+noun;
  document.getElementById("saveExp").textContent=editingExpId?"Save changes":("Save "+noun);
}
document.querySelectorAll("#expKindToggle .seg").forEach(b=>b.onclick=()=>setExpKind(b.dataset.kind));
document.getElementById("fab").onclick=()=>openExp();
document.getElementById("cancelExp").onclick=closeExp;
document.getElementById("expScrim").onclick=e=>{if(e.target.id==="expScrim")closeExp();};
document.getElementById("saveExp").onclick=()=>{
  const amt=parseFloat(document.getElementById("expAmt").value);
  if(!(amt>0)||!pickedJar){document.getElementById("expAmt").focus();return;}
  const dep=expKind==="deposit";
  const paidWith=dep?"":document.getElementById("expPaid").value;
  const fields={
    date:document.getElementById("expDate").value||today(),
    jarId:pickedJar,amount:expKind==="refund"?-amt:amt,
    note:document.getElementById("expNote").value.trim(),
    paidWith:paidWith,
    cardName:paidWith==="Credit card"?document.getElementById("expCard").value.trim():""
  };
  if(dep){fields.kind="deposit";fields.extra=document.getElementById("expExtra").checked;}
  if(editingExpId){
    const ex=app.state.expenses.find(x=>x.id===editingExpId);
    if(ex){Object.assign(ex,fields);if(!dep){delete ex.kind;delete ex.extra;}}
  }else{
    app.state.expenses.push({id:uid(),...fields});
  }
  save();closeExp();
  app.allTime=false;app.viewMonth=ym(fields.date);app.showAllExp=false;
  if(app.jarFilter&&app.jarFilter!==fields.jarId)app.jarFilter=null; // keep the saved entry visible
  showTab("dash");
};
