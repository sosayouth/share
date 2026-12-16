// Disabled by default. Separate deployment candidate; never replace share-signal.
import {createWebSignal} from "../../../server/web-signal.js";
import {createWebStateStore} from "../../../server/web-state-adapter.js";
// Staging interlock: release requires a separate reviewed source change.
const DEPLOYMENT_APPROVED: boolean = false;
// Set both ISO UTC timestamps only for an explicitly approved test, at most 30 minutes.
const PILOT_START_UTC: string = '';
const PILOT_END_UTC: string = '';
const pilotWindow={start:Date.parse(PILOT_START_UTC),end:Date.parse(PILOT_END_UTC)};
let handler=createWebSignal();
if(DEPLOYMENT_APPROVED && Deno.env.get("SHARE_WEB_MODE")==="approved-pilot" && Number.isSafeInteger(pilotWindow.start) && Number.isSafeInteger(pilotWindow.end) && pilotWindow.end-pilotWindow.start>=900000 && pilotWindow.end-pilotWindow.start<=1800000 && Date.now()<pilotWindow.end){
 try{
  const hostKey=Deno.env.get("SHARE_WEB_HOST_KEY")??"";
  const raw=Deno.env.get("SHARE_WEB_DB_URL")??"";
  const u=new URL(raw);
  const password=decodeURIComponent(u.password);
  if(!["postgres:","postgresql:"].includes(u.protocol)||u.username!=="share_web_executor.yopweozdrvhfiiqohkwe"||!/^aws-\d+-ap-northeast-2\.pooler\.supabase\.com$/.test(u.hostname)||u.port!=="6543"||u.pathname!=="/postgres"||u.search||u.hash||password.length<32||password.length>256)throw Error("Scoped connection required");
  const {default:postgres}=await import("npm:postgres@3.4.7");
  const sql=postgres(u.href,{max:1,prepare:false,connect_timeout:5,idle_timeout:10,max_lifetime:60,ssl:{rejectUnauthorized:true}});
  handler=createWebSignal({enabled:true,origin:"https://sosayouth.github.io",hostKey,store:createWebStateStore(sql),pilotWindow});
 }catch{/* Fail closed. Never emit credentials or database errors. */}
}
Deno.serve(handler);
