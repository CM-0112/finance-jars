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
export function save(){
  try{localStorage.setItem(KEY,JSON.stringify(app.state));}
  catch(e){flagNoStore();memFallback=structuredClone(app.state);}
}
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
