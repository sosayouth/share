import {mkdir,copyFile,writeFile,readFile,rm} from 'node:fs/promises';
const root=new URL('../',import.meta.url),out=new URL('dist/web/',root);
const paths=['lan.html','connection-check.html','src/connection-check.js','join-display.html','field-review.html','style.css','src/lan.js','src/lan-client.js','src/join-display-window.js','src/invite-qr.js','src/readiness.js','src/field-review.js','src/field-review-ui.js','src/poll-recovery.js','src/direct-group.js','src/direct-protocol.js','src/quality.js','src/field-diagnostics.js','src/peer-monitor.js','src/web-transport.js','src/web-config.js','vendor/qrcode.mjs','vendor/QRCODE-LICENSE.txt'];
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const p of paths){const dest=new URL(p,out);await mkdir(new URL('.',dest),{recursive:true});await copyFile(new URL(p,root),dest);}
async function edit(p,fn){const file=new URL(p,out),src=await readFile(file,'utf8'),next=fn(src);if(next===src)throw Error('Build patch missing: '+p);await writeFile(file,next);}
await edit('src/lan-client.js',s=>s.replaceAll("'/lan.html'","'/share/lan.html'"));
await edit('src/invite-qr.js',s=>s.replace("'/lan.html'","'/share/lan.html'"));
await edit('src/lan.js',s=>{
 const replace=(a,b)=>{if(!s.includes(a))throw Error('Web build anchor missing: '+a);s=s.replace(a,b);};
 s="import {WEB_CONFIG} from './web-config.js';\nimport {createWebTransport} from './web-transport.js';\n"+s;
 replace("const local=()=>location.protocol==='https:'||['127.0.0.1','localhost'].includes(location.hostname);","let webTransport=null,webReady=false;try{webTransport=createWebTransport(WEB_CONFIG);}catch{}\nconst local=()=>location.origin==='https://sosayouth.github.io'&&location.pathname==='/share/lan.html'&&!!webTransport;");
 replace("const api=makeLanApi();","const api=makeLanApi({transport:(...args)=>{if(!local())throw Error('웹 연결 시험 비활성화');return webTransport(...args);}});");
 replace("const r=await checkReadiness();","const r=await checkReadiness({transport:(...args)=>{if(!local())throw Error('웹 연결 시험 비활성화');return webTransport(...args);}});webReady=r.server==='ok'&&r.mode==='https';refresh();");
 replace("$('host').disabled=busy||launchPending||!secure()||!local()","$('host').disabled=busy||launchPending||!webReady||!secure()||!local()");
 replace("$('join').disabled=busy||launchPending||!secure()||!local()","$('join').disabled=busy||launchPending||!webReady||!secure()||!local()");
 replace("$('host').onclick=async()=>{if(busy)return;","$('host').onclick=async()=>{if(busy||!webReady)return;");
 replace("$('join').onclick=async()=>{if(busy)return;","$('join').onclick=async()=>{if(busy||!webReady)return;");
 replace("b.disabled=true;$('ready-output').textContent='점검 중'","b.disabled=true;webReady=false;refresh();$('ready-output').textContent='점검 중'");
 s+="\nif(local())$('check-ready').click();\n";
 replace("let launchMatch=(location.protocol==='https:'||location.protocol==='http:'&&location.hostname==='127.0.0.1')&&isSecureContext&&!location.search?location.hash.match(/^#launch=([a-f0-9]{64})$/):null;","let launchMatch=null;");
 replace("const s=createLanHost({api,stream,quality,adaptive,","const s=createLanHost({api,stream,quality,adaptive,interval:2500,steadyInterval:10000,");
 replace("const s=createLanViewer({api,onPaused:","const s=createLanViewer({api,interval:2500,steadyInterval:5000,onPaused:");
 replace("const stateLabels=","$('network-mode-banner').textContent=local()?'HTTPS 웹 연결 시험 · 승인된 기기와 네트워크에서 비민감 자료만 공유하세요.':'웹 연결 시험 준비판 · 승인된 신호 서버가 아직 활성화되지 않았습니다.';\nconst stateLabels=");
 return s;
});
const csp='<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\'; media-src \'self\' blob:; connect-src https://yopweozdrvhfiiqohkwe.supabase.co; object-src \'none\'; base-uri \'none\'; form-action \'none\'">';
for(const p of ['lan.html','connection-check.html','join-display.html','field-review.html'])await edit(p,s=>s.replace('<title>',csp+'<title>'));
await edit('lan.html',s=>s.replace('기관 내부 연결 시험','HTTPS 웹 연결 시험').replace('서버 콘솔의 발표자 전용 키','승인된 발표자 전용 키').replace('전용 로컬 서버에서만 사용하는 기능입니다. 승인된 기관 네트워크에서 신뢰된 HTTPS 인증서로 연결해야 하며, 외부 중계·STUN/TURN은 사용하지 않습니다.','웹 호스팅의 HTTPS와 별도 승인된 신호 서버를 사용합니다. 영상은 직접 전송하며 중계·STUN/TURN은 사용하지 않습니다.').replace('V0.4.0 · 기관 내부 시험판','V0.4.0 · 웹 연결 시험판'));
await edit('src/connection-check.js',s=>("import {WEB_CONFIG} from './web-config.js';\nimport {createWebTransport} from './web-transport.js';\n"+s).replace("const r=await checkReadiness();","let transport=null;try{if(location.origin==='https://sosayouth.github.io'&&location.pathname==='/share/connection-check.html')transport=createWebTransport(WEB_CONFIG);}catch{}const r=await checkReadiness({transport:(...args)=>{if(!transport)throw Error('웹 시험 비활성');return transport(...args);}});").replace("기관망 접속 사전점검 통과","HTTPS 신호 서버 사전점검 통과").replace("접속 환경 미확인 · 전산 담당자에게 문의하세요.","웹 신호 서버 미확인 또는 비활성 · 발표자에게 확인하세요."));
await edit('connection-check.html',s=>s.replace("네트워크 연결, 기관망 접근 정책, 인증서 신뢰 및 포트 8788","인터넷 연결, 기관망 접근 정책 및 HTTPS 접속"));
await writeFile(new URL('index.html',out),'<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SHARE 웹 연결 준비판</title></head><body><h1>SHARE 웹 연결 준비판</h1><p>기관 승인 및 신호 서버 검증 전에는 공유 기능이 비활성화됩니다.</p><p><a href="./connection-check.html">접속 환경 점검</a></p><p><a href="./lan.html">연결 화면</a></p></body></html>\n');
console.log('SHARE_WEB_BUILD_PASS disabled-by-default, exact Pages path, direct media only');
