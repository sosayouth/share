import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),out=new URL('dist/portable/',root);
const read=p=>readFile(new URL(p,root),'utf8');
const hash=v=>createHash('sha256').update(v).digest('base64');
const pages={
 'direct.html':['src/direct-protocol.js','src/quality.js','src/field-diagnostics.js','src/direct.js'],
 'group.html':['src/direct-protocol.js','src/quality.js','src/field-diagnostics.js','src/peer-monitor.js','src/direct-group.js','src/browser-selftest.js','src/group.js']
};
const css=await read('style.css');
if(/<\/style/i.test(css))throw Error('Unexpected stylesheet terminator');
await mkdir(out,{recursive:true});
for(const [page,modules] of Object.entries(pages)){
 let html=await read(page);
 const sources=[];
 for(const path of modules){
  let code=(await read(path)).replace(/^import[^\n]*from\s+['"][^'"]+['"];\s*$/gm,'').replace(/^export\s+(?=(?:async\s+)?function\s|const\s)/gm,'');
  if(/^\s*(?:import|export)\s/m.test(code)||/<\/script/i.test(code))throw Error('Unsupported module syntax: '+path);
  sources.push(code);
 }
 const js='\n'+sources.join('\n;\n')+'\n';
 const style='\n'+css+'\n';
 const csp="default-src 'none'; script-src 'sha256-"+hash(js)+"'; style-src 'sha256-"+hash(style)+"'; media-src blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
 html=html.replace(/<meta http-equiv="Content-Security-Policy" content="[^"]*">/,'<meta http-equiv="Content-Security-Policy" content="'+csp+'">').replace('<link rel="stylesheet" href="./style.css">','<style>'+style+'</style>').replace(/<script type="module" src="[^"]+"><\/script>/,()=>'<script type="module">'+js+'</script>').replace('href="./"','href="./index.html"');
 if(!html.includes("'sha256-"+hash(js)+"'")||!html.includes('<script type="module">'+js+'</script>')||/<script[^>]*\bsrc=/.test(html)||/<link[^>]*\bhref=/.test(html))throw Error('Portable packaging incomplete: '+page);
 await writeFile(new URL(page,out),html);
}
const home='<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SHARE 무료 현장시험</title><body><h1>SHARE · 무료 현장시험</h1><p>승인된 기관 네트워크 및 비민감 화면만 사용하세요. 브라우저가 로컬 HTML 화면공유를 제한하면 정적 HTTPS 배포본이 필요합니다.</p><p><a href="./group.html">발표자 1명 · 수신자 최대 3명 및 자체시험</a></p><p><a href="./direct.html">1:1 직접 연결 및 수신자</a></p><p>외부 중계 및 자동 접속 없음. 실제 현장 송수신 미검증.</p></body></html>';
await writeFile(new URL('index.html',out),home);
await writeFile(new URL('START_HERE.txt',out),'SHARE V0.3.4 무료 시험 패키지\n압축 전체 해제 후 index.html 열기 (Chrome/Edge 데스크톱 권장).\n브라우저 로컬 파일 권한에 따라 작동하지 않을 수 있습니다. 이 경우 정적 HTTPS 배포본이 필요합니다.\n실제 두 PC/센터 네트워크 시험 전 비민감 화면만 사용. 연결문은 승인된 내부 수단으로 전달하고 삭제.\n자동 접속/외부 신호 서버/영상 중계 없음.\n');
console.log('Portable HTML generated: 3 pages, no remote scripts/styles');
