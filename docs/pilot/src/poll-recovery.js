// Bounded recovery for read-only heartbeat polling. Never retry a mutation.
export function transientPollError(e){return e?.status===502||e?.status===503||e?.status===504||e?.status==null&&(e instanceof TypeError||e?.name==='TimeoutError');}
function sleep(ms,signal){return new Promise((resolve,reject)=>{if(signal?.aborted)return reject(Error('Poll cancelled'));const cancel=()=>{clearTimeout(t);signal?.removeEventListener('abort',cancel);reject(Error('Poll cancelled'));};const t=setTimeout(()=>{signal?.removeEventListener('abort',cancel);resolve();},ms);signal?.addEventListener('abort',cancel,{once:true});});}
export async function pollWithRecovery(api,op,fields,{signal,deadline=Infinity,now=Date.now,wait=sleep,onRecovery=()=>{}}={}){
 if(!['host-poll','viewer-poll'].includes(op))throw Error('Only heartbeat polls may retry');
 const check=()=>{if(signal?.aborted||now()>=deadline)throw Error('Poll cancelled or expired');};
 let recovering=false;
 try{for(let i=0;;i++){
  check();
  try{const value=await api(op,fields);check();return value;}
  catch(e){check();if(i>=2||!transientPollError(e))throw e;if(!recovering){recovering=true;onRecovery(true);}await wait(1000*(i+1),signal);}
 }}finally{if(recovering)onRecovery(false);}
}
