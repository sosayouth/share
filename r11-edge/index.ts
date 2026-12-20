// Disabled by default. Separate deployment candidate; never replace share-signal.
import {createWebSignal} from "./server/web-signal.js";
import {createWebStateStore} from "./server/web-state-adapter.js";
// Staging interlock: release requires a separate reviewed source change.
const DEPLOYMENT_APPROVED: boolean = false;
// Standing restricted pilot: each room remains time-limited, and only authorized presenters may start one.
let handler=createWebSignal();
if(DEPLOYMENT_APPROVED && Deno.env.get("SHARE_WEB_MODE")==="approved-pilot"){
 try{
  const hostKey=Deno.env.get("SHARE_WEB_HOST_KEY")??"";
  const raw=Deno.env.get("SHARE_WEB_DB_URL")??"";
  const u=new URL(raw);
  const password=decodeURIComponent(u.password);
  if(!["postgres:","postgresql:"].includes(u.protocol)||u.username!=="share_web_executor.yopweozdrvhfiiqohkwe"||!/^aws-\d+-ap-northeast-2\.pooler\.supabase\.com$/.test(u.hostname)||u.port!=="6543"||u.pathname!=="/postgres"||u.search||u.hash||password.length<32||password.length>256)throw Error("Scoped connection required");
  const {default:postgres}=await import("npm:postgres@3.4.7");
  const sql=postgres(u.href,{max:1,prepare:false,connect_timeout:5,idle_timeout:10,max_lifetime:60,ssl:{rejectUnauthorized:true}});
  handler=createWebSignal({enabled:true,origin:"https://sosayouth.github.io",hostKey,store:createWebStateStore(sql),requirePresenterPin:true});
 }catch{/* Fail closed. Never emit credentials or database errors. */}
}
Deno.serve(handler);

