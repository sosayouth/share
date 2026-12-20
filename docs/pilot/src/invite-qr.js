// No remote QR API: encode the same-origin invite entirely on the device.
// QR carries the short room alias in the query so scanner handoff does not depend on a fragment. Never send the long invitation secret in a query.
export function qrInvite(link,origin,participationCode){validateQrInvite(link,origin);if(typeof participationCode==='string'&&/^\d{6}$/.test(participationCode)){const u=new URL('/share/',origin);u.search='join='+participationCode;return u.href;}return link;}
// R11+: preserve the exact copied-link secret in the fragment; short alias survives scanner fragment loss.
export function qrInviteV2(link,origin,participationCode){const u=new URL(validateQrInvite(link,origin));if(/^#room=[a-f0-9]{32}$/.test(u.hash)&&typeof participationCode==='string'&&/^\d{6}$/.test(participationCode))u.search='join='+participationCode;return validateQrInvite(u.href,origin);}
export function validateQrInvite(link,origin){
 const u=new URL(link),b=new URL(origin),h=new URLSearchParams(u.hash.slice(1));
 if(u.origin!==b.origin||!['/share/','/share/index.html','/share/pilot/lan.html'].includes(u.pathname)||u.username||u.password||!(((!u.search||/^\?join=\d{6}$/.test(u.search))&&/^room=[a-f0-9]{32}$/.test(u.hash.slice(1))&&h.get('room'))||(!u.hash&&/^\?join=\d{6}$/.test(u.search)))||u.href.length>512)throw Error('유효한 참여 링크가 아닙니다.');
 return u.href;
}
export function qrMatrix(factory,link,origin){
 const value=validateQrInvite(link,origin),q=factory(0,'Q');q.addData(value,'Byte');q.make();
 const n=q.getModuleCount();if(n<21||n>177)throw Error('QR 크기 오류');
 return Array.from({length:n},(_,y)=>Array.from({length:n},(_,x)=>q.isDark(y,x)));
}
export function drawQr(canvas,matrix){
 const n=matrix.length,scale=Math.max(4,Math.floor(480/(n+8))),size=(n+8)*scale;
 canvas.width=canvas.height=size;const c=canvas.getContext('2d');if(!c)throw Error('QR 표시 불가');c.fillStyle='#fff';c.fillRect(0,0,size,size);c.fillStyle='#000';
 matrix.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)c.fillRect((x+4)*scale,(y+4)*scale,scale,scale);}));
}
