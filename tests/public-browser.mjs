import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const driver=spawn('chromedriver',['--port=9515','--allowed-ips=127.0.0.1'],{stdio:'ignore'});let session;
async function wd(method,path,data){const r=await fetch('http://127.0.0.1:9515'+path,{method,headers:{'Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)}),signal:AbortSignal.timeout(30000)});const j=await r.json();if(!r.ok||j.value?.error)throw Error('WebDriver '+(j.value?.error??r.status));return j.value;}
try{
 for(let i=0;i<40;i++){try{await wd('GET','/status');break}catch{await sleep(250)}}
 const s=await wd('POST','/session',{capabilities:{alwaysMatch:{browserName:'chrome','goog:chromeOptions':{args:['--headless=new','--no-sandbox','--disable-dev-shm-usage','--window-size=390,844'],mobileEmulation:{deviceMetrics:{width:390,height:844,pixelRatio:3},userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'}},'goog:loggingPrefs':{browser:'ALL'}}}});session=s.sessionId;
 const url='https://sosayouth.github.io/share/?v=30';
 let deployed=false;for(let i=0;i<18;i++){try{const page=await fetch(url+'&verify='+i,{cache:'no-store',signal:AbortSignal.timeout(7000)});if(page.ok&&(await page.text()).includes('lan-r11.js?v=30')){deployed=true;break;}}catch{}await sleep(4000);}if(!deployed)throw Error('SHARE R11 HTML has not yet propagated');
 await wd('POST','/session/'+session+'/url',{url});
 const exec=script=>wd('POST','/session/'+session+'/execute/sync',{script,args:[]});
 await sleep(12000);
 const state=await exec("return {url:location.origin+location.pathname,title:document.title,icons:[...document.querySelectorAll('link[rel=icon]')].map(e=>e.href),script:[...document.scripts].map(s=>s.getAttribute('src')),banner:document.getElementById('network-mode-banner')?.textContent,detail:document.getElementById('ready-output')?.textContent,meta:document.querySelector('.workspace-meta')?.textContent,joinDisabled:document.getElementById('join')?.disabled,hostDisabled:document.getElementById('host')?.disabled,channels:document.querySelectorAll('#host-channel option').length,organizations:document.querySelectorAll('#organization option[value]:not([value=\"\"])').length,codeField:!!document.getElementById('code'),attendanceButton:!!document.getElementById('attendance-download'),nameField:!!document.getElementById('viewer-name')&&!document.getElementById('viewer-name').disabled,quality:document.getElementById('quality').value,release:document.querySelector('.release-mark')?.textContent,layoutFits:document.documentElement.scrollWidth<=innerWidth,customCodeField:!document.getElementById('participation-code-wrap')?.hidden,secure:isSecureContext,peer:!!window.RTCPeerConnection,resources:performance.getEntriesByType('resource').filter(x=>x.name.includes('/pilot/src/')||x.name.includes('share-web-signal')).map(x=>({name:x.name,status:x.responseStatus,duration:Math.round(x.duration)}))}");
 console.log('PUBLIC_BROWSER',JSON.stringify(state));
 const expected=['favicon.ico','favicon-32.png','favicon.svg'].map(name=>new URL(name,url).href);
 if(!expected.every(ico=>state.icons.includes(ico)))throw Error('Missing SHARE favicon link in public browser');
 for(const iconURL of expected){const response=await fetch(iconURL,{cache:'no-store',signal:AbortSignal.timeout(7000)});const bytes=new Uint8Array(await response.arrayBuffer());console.log('PUBLIC_FAVICON',iconURL,response.status,response.headers.get('content-type'),bytes.length);if(!response.ok||bytes.length<32)throw Error('Missing or empty public favicon: '+iconURL);}
 const logs=await wd('POST','/session/'+session+'/log',{type:'browser'});console.log('BROWSER_ERRORS',JSON.stringify(logs.map(x=>({level:x.level,message:x.message.slice(0,500)}))));
 if(state.channels!==3||state.organizations!==6||state.joinDisabled!==false||!state.customCodeField||!state.meta?.includes('30명')||state.release!=='R11'||!state.attendanceButton||!state.nameField||state.quality!=='detail'||!state.layoutFits)throw Error('Public readiness unavailable or stale deployment');
 await wd('POST','/session/'+session+'/url',{url:'https://sosayouth.github.io/share/?join=012345'});
 let ready=false;for(let i=0;i<24;i++){await sleep(500);if(await exec("return !document.getElementById('join').disabled")){ready=true;break;}}
 if(!ready)throw Error('QR route not ready');
 const named=await exec("document.getElementById('join').click();return {code:document.getElementById('code').value,nameRequired:document.getElementById('viewer-name').getAttribute('aria-invalid')==='true',role:document.body.dataset.role,layoutFits:document.documentElement.scrollWidth<=innerWidth}");
 console.log('PUBLIC_NAME_REQUIRED',JSON.stringify(named));
 if(named.code!=='012345'||!named.nameRequired||named.role!=='idle'||!named.layoutFits)throw Error('QR must wait for viewer name');
}finally{if(session)await wd('DELETE','/session/'+session).catch(()=>{});driver.kill()}
