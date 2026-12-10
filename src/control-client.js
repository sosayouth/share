// Same-origin local control-lab client. No external URL or media endpoints accepted.
const OPS=new Set(['create','join','status','heartbeat','leave','close','media-start','media-stop','media-status']);
export function makeControlClient({base,transport=globalThis.fetch,timeout=8000}={}){
 const url=new URL(base);
 if(url.protocol!=='http:'||!['localhost','127.0.0.1'].includes(url.hostname)||url.username||url.password||url.search||url.hash||url.pathname!=='/')throw Error('로컬 시험 서버 전용');
 if(typeof transport!=='function')throw Error('HTTP transport unavailable');
 async function call(path,method,body,token){
  if(token!==undefined&&(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)))throw Error('Invalid token');
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),timeout);
  try{
   const r=await transport(new URL(path,url),{method,cache:'no-store',credentials:'omit',redirect:'error',signal:c.signal,headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
   const d=await r.json();if(!r.ok){const e=Error(typeof d.error==='string'?d.error.slice(0,150):'시험 서버 오류');e.status=r.status;throw e;}
   if(d.mediaEnabled!==false&&d.simulated!==true)throw Error('시험 서버 응답 확인 실패');
   return d;
  }finally{clearTimeout(timer);}
 }
 return {async health(){const d=await call('/health','GET');if(d.mode!=='control-lab'||d.mediaEnabled!==false)throw Error('제어 시험 모드 아님');return d;},
  request(op,body={},token){if(!OPS.has(op))throw Error('지원하지 않는 시험 작업');return call('/api/'+op,'POST',body,token);}};
}
export function controlInvite(base,code){if(!/^[a-f0-9]{64}$/.test(code))throw Error('Invalid room code');const u=new URL('/control-lab.html',base);u.hash='room='+code;return u.href;}
export function readControlInvite(value,base){const s=String(value??'').trim();if(/^[a-f0-9]{64}$/.test(s))return s;try{const u=new URL(s),b=new URL('/control-lab.html',base),c=new URLSearchParams(u.hash.slice(1)).get('room');return u.origin===b.origin&&u.pathname===b.pathname&&!u.search&&/^[a-f0-9]{64}$/.test(c||'')?c:null;}catch{return null;}}
