import assert from 'node:assert/strict';import qrcode from '../vendor/qrcode.mjs';import jsQR from 'jsqr';import {qrMatrix,validateQrInvite} from '../src/invite-qr.js';
const origin='https://share.example.invalid',link=origin+'/lan.html#room='+'a'.repeat(32);const m=qrMatrix(qrcode,link,origin),s=8,n=(m.length+8)*s,rgba=new Uint8ClampedArray(n*n*4);rgba.fill(255);
m.forEach((row,y)=>row.forEach((v,x)=>{if(v)for(let j=0;j<s;j++)for(let i=0;i<s;i++){const p=((y+4)*s+j)*n*4+((x+4)*s+i)*4;rgba[p]=rgba[p+1]=rgba[p+2]=0;}}));
const decoded=jsQR(rgba,n,n);assert.equal(decoded?.data,link);assert.throws(()=>validateQrInvite('https://other.invalid/lan.html#room='+'a'.repeat(32),origin));assert.throws(()=>validateQrInvite(link+'&key=secret',origin));console.log('SHARE_QR_DECODE_PASS');
