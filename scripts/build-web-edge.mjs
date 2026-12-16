// Exact deployment bundle, deliberately disabled unless approved server-side secrets are configured.
import {mkdir,copyFile,readFile,writeFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),out=new URL('dist/web-edge/',root);
const entries={'supabase/functions/share-web-signal/index.ts':'index.ts','server/web-signal.js':'server/web-signal.js','server/web-state-adapter.js':'server/web-state-adapter.js','server/lan-signal.js':'server/lan-signal.js','src/direct-protocol.js':'src/direct-protocol.js'};
await rm(out,{recursive:true,force:true});
for(const [from,to] of Object.entries(entries)){const p=new URL(to,out);await mkdir(new URL('.',p),{recursive:true});await copyFile(new URL(from,root),p);}
const p=new URL('index.ts',out);const original=await readFile(p,'utf8');const entry=original.replaceAll('../../../server/','./server/');
if(entry===original||entry.includes('../../../')||!entry.includes('let handler=createWebSignal();')||!entry.includes('DEPLOYMENT_APPROVED: boolean = false')||!entry.includes("PILOT_START_UTC: string = ''")||!entry.includes("PILOT_END_UTC: string = ''"))throw Error('Unexpected entrypoint');
await writeFile(p,entry);
const files=[];
for(const name of Object.values(entries).sort()){const bytes=await readFile(new URL(name,out));files.push({name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}
await writeFile(new URL('MANIFEST.json',out),JSON.stringify({format:'SHARE_WEB_EDGE_V1',defaultDisabled:true,productionDeployed:false,files},null,2)+'\n');
const {createWebSignal}=await import(new URL('server/web-signal.js',out));
const disabled=await createWebSignal()(new Request('https://example.invalid'));
if(disabled.status!==503)throw Error('Bundled function not disabled');
console.log('SHARE_WEB_EDGE_BUNDLE_PASS '+JSON.stringify({files:files.length,defaultDisabled:true,productionDeployed:false}));
