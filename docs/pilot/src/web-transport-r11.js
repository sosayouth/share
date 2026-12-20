// Runtime configuration is disabled in every default build. Never embed presenter keys.
export function createWebTransport({enabled=false,endpoint,publishableKey,anonJwt='',transport=fetch}={}){
 if(!enabled)throw Error('웹 연결 시험 비활성화');
 const u=new URL(endpoint);
 if(u.origin!=='https://yopweozdrvhfiiqohkwe.supabase.co'||u.pathname!=='/functions/v1/share-web-signal-r11'||u.search||u.hash||u.username||u.password)throw Error('Invalid SHARE endpoint');
 if(typeof publishableKey!=='string'||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey))throw Error('Publishable key required');
 // Legacy public anon JWT is optional and is not an authenticated user's identity.
 // The platform JWT gate checks its signature; local parsing only rejects wrong roles/projects.
 if(anonJwt){
  try{
   const parts=anonJwt.split('.');if(parts.length!==3||parts.some(p=>! /^[A-Za-z0-9_-]+$/.test(p)))throw Error();
   const claim=JSON.parse(atob(parts[1].replace(/-/g,'+').replace(/_/g,'/')));
   if(claim.role!=='anon'||claim.ref!=='yopweozdrvhfiiqohkwe')throw Error();
  }catch{throw Error('Only the project public anon JWT is permitted');}
 }
 const headers={apikey:publishableKey,'Content-Type':'application/json',...(anonJwt?{Authorization:'Bearer '+anonJwt}:{})};
 const send=body=>transport(u.href,{method:'POST',redirect:'error',cache:'no-store',credentials:'omit',headers,body,signal:AbortSignal.timeout(8000)});
 return (url,options={})=>{
  if(url==='/api/health'&&options.method==='GET')return send(JSON.stringify({op:'health'}));
  if(url==='./api/signal'&&options.method==='POST'&&typeof options.body==='string')return send(options.body);
  throw Error('Unsupported SHARE web request');
 };
}

