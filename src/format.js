// Formatting and small helpers shared by the screens.
export const PALETTE=["#C9A227","#2A7F7A","#4C5BAE","#E0607E","#8E6BB0","#3E6B8C","#B5733B","#557A46"];
export const fmt=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:2});
export const fmt0=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0});
export const uid=()=>Math.random().toString(36).slice(2,9);
export const today=()=>new Date().toISOString().slice(0,10);
export function hexA(hex,a){const n=parseInt(hex.slice(1),16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`;}
export const thisYM=()=>today().slice(0,7);
export function monthLabel(m){const [y,mo]=m.split("-");return new Date(+y,+mo-1,1).toLocaleString("en-US",{month:"long",year:"numeric"});}
export function shortMonth(m){const [y,mo]=m.split("-");return new Date(+y,+mo-1,1).toLocaleString("en-US",{month:"short",year:"numeric"});}
export function escapeHtml(s){return (s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
