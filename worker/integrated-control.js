import {transition} from './control.js';
import {sweep,begin,allocated,requestClose,nextCleanup,closed,summary,journal} from './media-journal.js';
// Only the explicitly named lab routes below can simulate resources. The journal
// API never accepts provider locators from a browser. No SFU/TURN calls here.
export function integratedTransition(s,cmd,n){
 sweep(s,n);
 if(cmd.op==='create'&&journal(s).hold)return {status:409,body:{error:'이전 미디어 종료 확인 필요'}};
 if(cmd.op==='create'&&Object.keys(journal(s).entries).length&&!s.room)return {status:409,body:{error:'이전 자원 정리 필요'}};
 if(cmd.op==='media-status'){
   const auth=transition(s,{op:'status',authHash:cmd.authHash},n);
   return auth.status===200?{status:200,body:{...auth.body,...summary(s,n)}}:auth;
 }
 if(cmd.op==='media-start'){
   const auth=transition(s,{op:'status',authHash:cmd.authHash},n);
   if(auth.status!==200)return auth;
   const r=begin(s,{actor:cmd.authHash,operationId:cmd.tokenHash},n);
   if(r.status!==201)return r;
   // A fake provider has no external side effects. In production these must be
   // separate durable transactions around an external call, with reconciliation.
   return allocated(s,{operationId:cmd.tokenHash,session:'sim-'+cmd.tokenHash,mid:'0'},n);
 }
 if(cmd.op==='media-stop'){
   const auth=transition(s,{op:'status',authHash:cmd.authHash},n);
   if(auth.status!==200)return auth;
   return requestClose(s,cmd.authHash,n);
 }
 const r=transition(s,cmd,n);sweep(s,n);return r;
}
export function simulatedAlarm(s,n){
 // Expire room and membership even when no browser is polling.
 transition(s,{op:'status',authHash:null},n);sweep(s,n);
 // Max 11 operations per alarm, no external network, all mock resources.
 for(let i=0;i<11;i++){const task=nextCleanup(s,n);if(!task)break;closed(s,{...task,confirmed:true},n);}
 return summary(s,n);
}
