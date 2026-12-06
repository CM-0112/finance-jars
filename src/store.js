// Saved data (browser storage) and the shared app state every screen reads.
import {thisYM} from "./format.js";
import {DEFAULTS,migrate} from "./calc.js";

const KEY="sixjar.v1";
let memFallback=null; // used when storage is blocked (e.g. chat preview)

function load(){
  try{const raw=localStorage.getItem(KEY);if(raw)return JSON.parse(raw);}
  catch(e){flagNoStore();}
  if(memFallback)return memFallback;
  return {v:2,jars:structuredClone(DEFAULTS),income:[],expenses:[]};
}
// Signed in, saves go to the account instead (see src/cloud.js).
let cloudSave=null;
export function setCloudSave(fn){cloudSave=fn;}
export function save(){
  if(cloudSave)return cloudSave();
  try{localStorage.setItem(KEY,JSON.stringify(app.state));}
  catch(e){flagNoStore();memFallback=structuredClone(app.state);}
}
// What the app saved in this browser before accounts (used for the first-sign-in import).
export function browserData(){
  try{const raw=localStorage.getItem(KEY);return raw?JSON.parse(raw):null;}catch(e){return null;}
}
export const emptyState=()=>({v:2,jars:structuredClone(DEFAULTS),income:[],expenses:[]});
function flagNoStore(){document.getElementById("storebar").style.display="block";}

// Shared app state: your saved data plus what the screen is showing.
export const app={
  state:load(),
  allTime:false,
  viewMonth:thisYM(),
  jarFilter:null, // id of the jar whose activity is shown in Recent activity (month view only, not saved)
  showAllExp:false,
};
if(migrate(app.state))save();
export const jarById=id=>app.state.jars.find(j=>j.id===id);
// The period being viewed, in the shape src/calc.js expects.
export const scope=()=>app.allTime?{allTime:true}:{allTime:false,month:app.viewMonth};
