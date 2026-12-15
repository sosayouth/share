import {mkdir,copyFile,readFile,readdir,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url),src=new URL('node_modules/qrcode-generator/',root),out=new URL('vendor/',root);
const pkg=JSON.parse(await readFile(new URL('package.json',src),'utf8'));if(pkg.version!=='2.0.4'||pkg.license!=='MIT')throw Error('Unexpected QR dependency');
await mkdir(out,{recursive:true});await copyFile(new URL('dist/qrcode.mjs',src),new URL('qrcode.mjs',out));
const license=(await readdir(src)).find(n=>/^licen[cs]e(?:\..*)?$/i.test(n));
if(license)await copyFile(new URL(license,src),new URL('QRCODE-LICENSE.txt',out));
else{const body=await readFile(new URL('dist/qrcode.mjs',src),'utf8');const notice=body.slice(0,2500);if(!/MIT/i.test(notice)||!/Copyright/i.test(notice))throw Error('QR license notice missing');await writeFile(new URL('QRCODE-LICENSE.txt',out),'qrcode-generator 2.0.4, MIT\n'+notice);}
console.log('SHARE_QR_VENDOR_READY');
