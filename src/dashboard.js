// Jars tab: header stats, jar cards, month bar and recent activity.
import * as calc from "./calc.js";
import {escapeHtml,fmt,hexA,monthLabel,shortMonth,thisYM} from "./format.js";
import {app,jarById,save,scope} from "./store.js";
import {openExp} from "./expense-sheet.js";
import {isDep,shiftMonth} from "./calc.js";

function setJarFilter(id){app.jarFilter=(app.jarFilter===id)?null:id;app.showAllExp=false;renderDash();}
const inScope=d=>calc.inScope(scope(),d);
const fundingIncome=()=>calc.fundingIncome(app.state,scope());
const accountBalance=()=>calc.accountBalance(app.state,scope());
const leftToSweep=()=>calc.leftToSweep(app.state,scope());
const cardTotals=()=>calc.cardTotals(app.state,scope());
/* ---------- Dashboard ---------- */
export function renderDash(){
  updateMonthBar();
  const scopeIncome=fundingIncome();
  document.getElementById("incomeLbl").textContent=app.allTime?"Total income":"Income to allocate";
  document.getElementById("sumIncome").textContent=fmt.format(scopeIncome);
  const grid=document.getElementById("jarGrid");grid.innerHTML="";
  if(app.jarFilter&&!jarById(app.jarFilter))app.jarFilter=null;
  const filtering=!app.allTime&&!!app.jarFilter;
  grid.classList.toggle("filtering",filtering);
  app.state.jars.forEach(j=>{
    const r=calc.jarSummary(app.state,scope(),j);
    let headline,sub,sub2="",over=false,neg=false,goalMet=false;
    const fill=r.fill;
    if(r.type==="spend"){
      // spending jars (any scope): budget remaining
      over=r.over;
      headline=fmt.format(r.remaining);
      sub=`${fmt.format(r.spent)} of ${fmt.format(r.alloc)} used`;
    }else{
      // accumulating jars start empty: saved = deposits minus withdrawals; goal = that period's allocation
      neg=r.neg;
      headline=fmt.format(r.saved);
      sub=`of ${fmt.format(r.alloc)} ${app.allTime?"total goal":"goal"}`;
      if(r.balance!==null)sub2=`Balance ${fmt.format(r.balance)}`;
      goalMet=r.goalMet;
    }
    const card=document.createElement("div");
    const sel=filtering&&j.id===app.jarFilter;
    card.className="jar"+(over?" over":"")+(neg?" neg":"")+(app.allTime?"":" pick")+(sel?" sel":"");
    card.style.setProperty("--jc",j.color);
    if(!app.allTime){
      card.setAttribute("role","button");card.tabIndex=0;
      card.setAttribute("aria-pressed",sel);
      card.setAttribute("aria-label",`Show ${j.name} activity`);
      card.onclick=()=>setJarFilter(j.id);
      card.onkeydown=ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();setJarFilter(j.id);}};
    }
    const target=(over||neg)?0:fill*100;
    card.innerHTML=`
      <div class="liquid" style="height:0%;background:${hexA(j.color,.16)}">
        <span style="position:absolute;top:0;left:0;right:0;height:3px;background:${j.color};opacity:.85"></span>
      </div>
      <div>
        <div class="jtype">${j.type==="accumulate"?"Accumulating":"Spending"}</div>
        <div class="jname">${escapeHtml(j.name)}</div>
      </div>
      <div>
        <div class="jbal num">${headline}</div>
        <div class="jsub num">${sub}</div>
        ${sub2?`<div class="jsub num">${sub2}</div>`:""}
        ${over?'<span class="flag">over budget</span>':(goalMet?'<span class="flag good">goal met</span>':'')}
      </div>`;
    grid.appendChild(card);
    const liq=card.querySelector(".liquid");
    requestAnimationFrame(()=>{liq.style.height=target+"%";});
  });
  document.getElementById("sumSpend").textContent=fmt.format(calc.totalSpending(app.state,scope()));
  const fj=(!app.allTime&&app.jarFilter)?jarById(app.jarFilter):null;
  document.getElementById("fab").textContent=(fj&&fj.type==="accumulate")?"+ Add savings":"+ Add expense";
  renderRail();
  const ap=document.getElementById("activityPanel");
  if(app.allTime){ap.style.display="none";}
  else{ap.style.display="";renderExpList();}
}
let cardsOpen=false;
function renderRail(){
  const bal=accountBalance();
  const balEl=document.getElementById("acctBal");
  balEl.textContent=fmt.format(bal);
  balEl.classList.toggle("neg",bal<-0.005);
  const sw=leftToSweep(),swEl=document.getElementById("leftSweep");
  const swZero=calc.isSwept(sw);
  swEl.textContent=swZero?"$0.00 ✓":fmt.format(sw);
  swEl.classList.toggle("zero",swZero);
  const cards=cardTotals();
  document.getElementById("sumCards").textContent=fmt.format(cards.reduce((s,c)=>s+c.total,0));
  const bd=document.getElementById("cardBreakdown");
  bd.innerHTML=cards.length
    ? cards.map(c=>`<div class="cardrow"><span class="cname">${escapeHtml(c.name)}</span><span class="camt">${fmt.format(c.total)}</span></div>`).join("")
    : `<div class="empty">No card spending ${app.allTime?"yet":"this month"}.</div>`;
  bd.hidden=!cardsOpen;
  document.getElementById("cardCaret").classList.toggle("open",cardsOpen);
  document.getElementById("cardStat").setAttribute("aria-expanded",cardsOpen);
}
function toggleCards(){cardsOpen=!cardsOpen;renderRail();}
document.getElementById("cardStat").onclick=toggleCards;
document.getElementById("cardStat").onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();toggleCards();}};
function updateMonthBar(){
  document.getElementById("monthLabel").textContent=app.allTime?"All time":monthLabel(app.viewMonth);
  document.getElementById("allTimeBtn").setAttribute("aria-pressed",app.allTime);
  document.getElementById("prevMonth").style.visibility=app.allTime?"hidden":"visible";
  document.getElementById("nextMonth").style.visibility=app.allTime?"hidden":"visible";
}
function renderExpList(){
  const box=document.getElementById("expList");
  const more=document.getElementById("expMore");
  const fj=app.jarFilter?jarById(app.jarFilter):null;
  const all=[...app.state.expenses].filter(e=>inScope(e.date)&&(!fj||e.jarId===fj.id)).sort((a,b)=>(b.date||"").localeCompare(a.date||"")||0);
  // header, clear chip and summary
  document.getElementById("actTitle").textContent=fj?`${fj.name} · ${shortMonth(app.viewMonth)}`:"Recent activity";
  const clr=document.getElementById("clearFilter");clr.hidden=!fj;clr.onclick=()=>setJarFilter(null);
  const sumEl=document.getElementById("actSum");
  if(fj&&fj.type==="accumulate"){
    const dep=all.filter(isDep).reduce((s,e)=>s+(+e.amount||0),0);
    const wd=all.filter(e=>!isDep(e)).reduce((s,e)=>s+(+e.amount||0),0);
    const n=all.length;
    const parts=[];
    if(n)parts.push(`${n} ${n===1?"entry":"entries"}`);
    if(dep>0.005)parts.push(`${fmt.format(dep)} deposited`);
    if(Math.abs(wd)>0.005)parts.push(`${fmt.format(wd)} withdrawn`);
    parts.push(`goal ${fmt.format(fundingIncome()*(fj.pct/100))}`);
    sumEl.textContent=parts.join(" · ");sumEl.hidden=false;
  }else if(fj&&all.length){
    const pos=all.filter(e=>+e.amount>0).reduce((s,e)=>s+(+e.amount||0),0);
    const neg=all.filter(e=>+e.amount<0).reduce((s,e)=>s-(+e.amount||0),0);
    const n=all.length;
    const parts=[`${n} ${n===1?"entry":"entries"}`];
    {
      let t=`${fmt.format(pos-neg)} spent`;
      if(neg>0.005)t+=` (after ${fmt.format(neg)} refunded)`;
      parts.push(t);
    }
    sumEl.textContent=parts.join(" · ");sumEl.hidden=false;
  }else{sumEl.hidden=true;}
  box.innerHTML="";
  if(!all.length){
    box.insertAdjacentHTML("beforeend",fj
      ?`<div class="empty">No ${escapeHtml(fj.name)} activity in ${monthLabel(app.viewMonth)}.${fj.type==="accumulate"?" Tap “Add savings” to log a deposit.":""}</div>`
      :`<div class="empty">No expenses ${app.allTime?"yet":"in "+monthLabel(app.viewMonth)}. Tap “Add expense” to start.</div>`);
    more.innerHTML="";return;
  }
  const items=app.showAllExp?all:all.slice(0,8);
  items.forEach(e=>{
    const j=jarById(e.jarId)||{name:"—",color:"#999"};
    const dep=isDep(e);
    const pw=dep?(e.extra?"Deposit · extra":"Deposit"):(e.paidWith==="Credit card"?((e.cardName&&e.cardName.trim())||"Credit card"):e.paidWith);
    const row=document.createElement("div");row.className="row";
    const eamt=+e.amount||0;const refund=dep||eamt<0;
    row.innerHTML=`<div class="meta">
        <div class="t"><span class="dot" style="background:${j.color}"></span>${escapeHtml(e.note||(dep?"Deposit":j.name))}</div>
        <div class="s">${escapeHtml(j.name)} · ${e.date||""}${pw?(" · "+escapeHtml(pw)):""}</div>
      </div>
      <div style="display:flex;align-items:center;gap:2px;">
        <span class="amt num"${refund?' style="color:var(--good)"':''}>${refund?"+":"−"}${fmt.format(Math.abs(eamt))}</span>
        <button class="iconbtn editExp" aria-label="Edit expense"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>
        <button class="del" aria-label="Delete expense">×</button>
      </div>`;
    row.querySelector(".editExp").onclick=()=>openExp(e);
    row.querySelector(".del").onclick=()=>{app.state.expenses=app.state.expenses.filter(x=>x.id!==e.id);save();renderDash();};
    box.appendChild(row);
  });
  if(all.length>8){
    more.innerHTML=`<button class="btn ghost tiny" id="toggleAll" style="margin-top:12px;width:100%;">${app.showAllExp?"Show less":("Show all "+all.length+(fj?" "+escapeHtml(fj.name):"")+" entries")}</button>`;
    document.getElementById("toggleAll").onclick=()=>{app.showAllExp=!app.showAllExp;renderExpList();};
  }else{more.innerHTML="";}
}

document.getElementById("prevMonth").onclick=()=>{app.allTime=false;app.viewMonth=shiftMonth(app.viewMonth,-1);app.showAllExp=false;renderDash();};
document.getElementById("nextMonth").onclick=()=>{app.allTime=false;app.viewMonth=shiftMonth(app.viewMonth,1);app.showAllExp=false;renderDash();};
document.getElementById("allTimeBtn").onclick=()=>{app.allTime=!app.allTime;if(!app.allTime&&!app.viewMonth)app.viewMonth=thisYM();app.showAllExp=false;renderDash();};
