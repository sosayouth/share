import {test} from 'node:test';
import assert from 'node:assert/strict';
import {internetDirectConfig,gatherInternetIce} from '../../docs/pilot/src/lan-client-r11.js';
class Peer extends EventTarget{constructor(sdp,state='gathering'){super();this.localDescription={sdp};this.iceGatheringState=state;}}
const host='v=0\r\na=candidate:1 1 udp 123 192.0.2.1 9999 typ host\r\n';
const srflx='v=0\r\na=candidate:1 1 udp 123 192.0.2.2 9999 typ srflx\r\n';
test('STUN only, allow direct candidates and no relay credentials',()=>{const c=internetDirectConfig();assert.equal(c.iceTransportPolicy,'all');assert.deepEqual(c.iceServers,[{urls:['stun:stun.cloudflare.com:3478','stun:stun.cloudflare.com:443']}]);});
test('completed gather returns normally',()=>gatherInternetIce(new Peer(host,'complete'),{timeout:10}));
test('blocked STUN preserves existing host or reflexive candidate',async()=>{for(const s of [host,srflx])await gatherInternetIce(new Peer(s),{timeout:10});});
test('missing candidate or relay-only does not count as successful gather',async()=>{for(const s of ['v=0',host.replace('typ host','typ relay')])await assert.rejects(gatherInternetIce(new Peer(s),{timeout:10}),/시간 초과/);});
test('cancellation never falls back',async()=>{const a=new AbortController();a.abort();await assert.rejects(gatherInternetIce(new Peer(host),{signal:a.signal,timeout:10}),/취소/);});

import {decodeSignal} from '../src/direct-protocol.js';
test('signaling server accepts server-reflexive candidates, rejects relay',()=>{const msg={v:1,session:'a'.repeat(32),type:'offer',created:Date.now(),sdp:'v=0\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\na=sendonly\r\na=candidate:1 1 udp 123 192.0.2.2 9999 typ srflx\r\n'};assert.equal(decodeSignal(JSON.stringify(msg),{type:'offer'}).sdp,msg.sdp);assert.throws(()=>decodeSignal(JSON.stringify({...msg,sdp:msg.sdp.replace('typ srflx','typ relay')}),{type:'offer'}));});
