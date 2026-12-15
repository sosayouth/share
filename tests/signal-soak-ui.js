import {runSignalSoak} from './signal-soak.js';
// CI harness only, no embedded credential. The test runner passes its ephemeral key locally.
window.runSignalSoak=async options=>{const el=document.getElementById('result');el.textContent='running';try{el.textContent=JSON.stringify(await runSignalSoak(options));}catch(e){el.textContent=JSON.stringify({result:'error',reason:String(e.message).slice(0,120)});}};
