// Presenter-local attendance; no credentials, invite codes, transport diagnostics or server storage.
export function createAttendance(now=Date.now){
 let startedAt=null,endedAt=null,endReason='',atEnd=0;
 const rows=new Map();
 const timestamp=()=>Math.max(startedAt??0,now());
 function start(){if(startedAt===null)startedAt=now();}
 function closeConnected(r,t){if(r.connectedSince!==null){r.connectedMs+=Math.max(0,t-r.connectedSince);r.connectedSince=null;}}
 function observe(slots){
  if(startedAt===null||endedAt!==null)return;
  const t=timestamp(),seen=new Set();
  for(const slot of slots){if(!Number.isInteger(slot.id)||slot.id<1||slot.id>120)continue;seen.add(slot.id);
   let r=rows.get(slot.id);if(!r){r={id:slot.id,name:null,requestedAt:t,connectedAt:null,connectedSince:null,connectedMs:0,endedAt:null,status:'대기'};rows.set(slot.id,r);}
   if(r.endedAt!==null)continue;if(slot.name)r.name=slot.name;
   if(slot.state==='connected'){if(r.connectedAt===null)r.connectedAt=t;if(r.connectedSince===null)r.connectedSince=t;r.status='연결 중';}
   else{closeConnected(r,t);r.status=r.connectedAt===null?'연결 대기':'연결 중단';}
  }
  for(const r of rows.values())if(r.endedAt===null&&!seen.has(r.id)){closeConnected(r,t);r.endedAt=t;r.status=r.connectedAt===null?'미연결 종료':'개별 연결 종료';}
 }
 function finish(reason='공유 종료'){if(startedAt===null||endedAt!==null)return;endedAt=timestamp();endReason=reason;atEnd=[...rows.values()].filter(r=>r.endedAt===null&&r.connectedSince!==null).length;for(const r of rows.values())if(r.endedAt===null){closeConnected(r,endedAt);r.endedAt=endedAt;r.status=r.connectedAt===null?'미연결 종료':'공유 종료';}}
 function snapshot(){if(startedAt===null)return null;const t=endedAt??timestamp(),participants=[...rows.values()].map(r=>({id:r.id,name:r.name??'이름 미확인',requestedAt:r.requestedAt,connectedAt:r.connectedAt,endedAt:r.endedAt,connectedSeconds:Math.floor((r.connectedMs+(r.connectedSince===null?0:Math.max(0,t-r.connectedSince)))/1000),status:r.status}));
  return {startedAt,endedAt,exportedAt:now(),endReason,atEnd:endedAt===null?[...rows.values()].filter(r=>r.connectedSince!==null).length:atEnd,participants};
 }
 return {start,observe,finish,snapshot};
}
const timeFmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
export function attendanceTime(t){return t===null||t===undefined?'':timeFmt.format(new Date(t));}
const escapeXml=value=>String(value??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const XML='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main',REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships',PKG='http://schemas.openxmlformats.org/package/2006/relationships';
function sheet(rows,widths){
 const cols=widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('');
 const data=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>{const ref=String.fromCharCode(65+j)+(i+1);return typeof v==='number'&&Number.isFinite(v)?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+escapeXml(v)+'</t></is></c>';}).join('')+'</row>').join('');
 return XML+'<worksheet xmlns="'+NS+'"><cols>'+cols+'</cols><sheetData>'+data+'</sheetData></worksheet>';
}
// Small uncompressed ZIP (OOXML package). Inline string cells prevent formula execution from names.
const enc=new TextEncoder();
const crc32=bytes=>{let crc=0xffffffff;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;};
function zip(files){
 const parts=[],central=[];let offset=0,centralLength=0;
 for(const [file,value] of Object.entries(files)){
  const name=enc.encode(file),body=enc.encode(value),crc=crc32(body);
  const h=new Uint8Array(30+name.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(12,33,true);v.setUint32(14,crc,true);v.setUint32(18,body.length,true);v.setUint32(22,body.length,true);v.setUint16(26,name.length,true);h.set(name,30);
  const c=new Uint8Array(46+name.length),d=new DataView(c.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint16(14,33,true);d.setUint32(16,crc,true);d.setUint32(20,body.length,true);d.setUint32(24,body.length,true);d.setUint16(28,name.length,true);d.setUint32(42,offset,true);c.set(name,46);
  parts.push(h,body);central.push(c);offset+=h.length+body.length;centralLength+=c.length;
 }
 const end=new Uint8Array(22),d=new DataView(end.buffer);d.setUint32(0,0x06054b50,true);d.setUint16(8,central.length,true);d.setUint16(10,central.length,true);d.setUint32(12,centralLength,true);d.setUint32(16,offset,true);
 const out=new Uint8Array(offset+centralLength+22);let pos=0;for(const b of [...parts,...central,end]){out.set(b,pos);pos+=b.length;}return out;
}
export function attendanceWorkbook(a){
 if(!a||!Array.isArray(a.participants))throw Error('참여 기록 없음');
 const p=a.participants,t=attendanceTime;
 const summary=[['항목','내용'],...(a.channel?[['채널',a.channel],['소속 기관',a.organizationLabel??a.organization],['발표자',a.presenter],['공유방',a.title]]:[]),['공유 시작 (KST)',t(a.startedAt)],['공유 종료 (KST)',a.endedAt===null?'공유 중':t(a.endedAt)],['기록 생성 (KST)',t(a.exportedAt)],['종료 사유',a.endReason||'공유 중'],['관측 참여 슬롯 수',p.length],['연결 확인 슬롯 수',p.filter(r=>r.connectedAt!==null).length],[a.endedAt===null?'현재 연결 수':'공유 종료 직전 연결 수',a.atEnd],['기록 기준','발표자 브라우저 관측 시각 · 같은 이름의 재접속은 별도 슬롯'],['연결 시간','연결 상태로 관측된 누적 초 · 일시 중단 제외 · 실제 영상 시청 증빙 아님']];
 const rows=[['참여 번호','참여자 이름','참여 요청 관측 (KST)','최초 연결 (KST)','연결 종료 (KST)','누적 연결 시간 (초)','누적 연결 시간 (시:분:초)','최종 상태'],...p.map(r=>[r.id,r.name,t(r.requestedAt),t(r.connectedAt),t(r.endedAt),r.connectedSeconds,[Math.floor(r.connectedSeconds/3600),Math.floor(r.connectedSeconds/60)%60,r.connectedSeconds%60].map(n=>String(n).padStart(2,'0')).join(':'),r.status])];
 return zip({
 '[Content_Types].xml':XML+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 '_rels/.rels':XML+'<Relationships xmlns="'+PKG+'"><Relationship Id="rId1" Type="'+REL+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 'xl/workbook.xml':XML+'<workbook xmlns="'+NS+'" xmlns:r="'+REL+'"><sheets><sheet name="공유 요약" sheetId="1" r:id="rId1"/><sheet name="참여자 기록" sheetId="2" r:id="rId2"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':XML+'<Relationships xmlns="'+PKG+'"><Relationship Id="rId1" Type="'+REL+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+REL+'/worksheet" Target="worksheets/sheet2.xml"/></Relationships>',
 'xl/worksheets/sheet1.xml':sheet(summary,[28,90]),'xl/worksheets/sheet2.xml':sheet(rows,[12,25,25,25,25,23,28,20])
 });
}

