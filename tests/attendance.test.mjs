import test from 'node:test';
import assert from 'node:assert/strict';
import {createAttendance,attendanceWorkbook,attendanceTime} from '../docs/pilot/src/attendance.js';
test('attendance begins only after host starts, keeps left guests and records reconnects',()=>{
 let t=Date.UTC(2026,11,17,7,0,0);const now=()=>t,a=createAttendance(now);assert.equal(a.snapshot(),null);a.start();
 t+=1000;a.observe([{id:1,state:'waiting'}]);t+=1000;a.observe([{id:1,name:'참여자 A',state:'connected'}]);
 t+=3000;a.observe([{id:1,name:'참여자 A',state:'disconnected'}]);t+=2000;a.observe([{id:1,name:'참여자 A',state:'connected'}]);
 t+=4000;a.observe([{id:2,name:'참여자 A',state:'connected'},{id:3,state:'waiting'}]);
 const mid=a.snapshot();assert.equal(mid.participants[0].connectedSeconds,7);assert.equal(mid.participants[0].status,'개별 연결 종료');assert.equal(mid.participants[1].name,'참여자 A');assert.equal(mid.endedAt,null);
 t+=5000;a.finish();const end=a.snapshot();assert.equal(end.atEnd,1);assert.equal(end.participants[1].connectedSeconds,5);assert.equal(end.participants[2].status,'미연결 종료');assert.equal(end.participants[2].connectedAt,null);assert.equal(end.participants[1].endedAt,t);
 t+=5000;a.observe([{id:4,state:'connected'}]);assert.equal(a.snapshot().participants.length,3);assert.equal(a.snapshot().endedAt,end.endedAt);
 assert.match(attendanceTime(end.startedAt),/2026-12-17 16:00:00/);
});
test('workbook ZIP has two sheets and writes name as text, not formula',()=>{
 const a=createAttendance(()=>Date.UTC(2026,11,17,7));a.start();a.observe([{id:1,name:'=1+1<&',state:'connected'}]);a.finish();
 const bytes=attendanceWorkbook(a.snapshot());assert.equal(new DataView(bytes.buffer).getUint32(0,true),0x04034b50);
 const xml=new TextDecoder().decode(bytes);
 for(const x of ['공유 요약','참여자 기록','xl/worksheets/sheet2.xml','=1+1&lt;&amp;','t="inlineStr"'])assert.ok(xml.includes(x));
 assert.ok(!xml.includes('<f>'));assert.ok(!xml.includes('token'));
});
