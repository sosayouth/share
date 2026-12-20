import test from 'node:test';
import assert from 'node:assert/strict';
import {localInvite,readLocalInvite} from '../../docs/pilot/src/lan-client-r11.js';
import {qrInviteV2,validateQrInvite} from '../../docs/pilot/src/invite-qr.js';
const origin='https://sosayouth.github.io',token='ab'.repeat(16),code='001234',link=localInvite(origin,token);
test('QR uses copy-link secret with short alias as fragment-loss fallback',()=>{const url=new URL(qrInviteV2(link,origin,code));assert.equal(url.hash,'#room='+token);assert.equal(url.searchParams.get('join'),code);assert.ok(!url.search.includes(token));assert.equal(validateQrInvite(url.href,origin),url.href);assert.equal(readLocalInvite(url.href,origin),token);url.searchParams.set('utm_source','scanner');assert.equal(readLocalInvite(url.href,origin),token);url.hash='';assert.equal(readLocalInvite(url.href,origin),code);assert.equal(readLocalInvite(link,origin),token);});
test('reject ambiguous credentials, bad code, off-site and non-app paths',()=>{for(const raw of [origin+'/share/?join=001234&join=001235',origin+'/share/?join=bad#room='+token,origin+'/share/?join=001234#room=broken','https://example.com/share/?join=001234',origin+'/other/?join=001234'])assert.equal(readLocalInvite(raw,origin),null);assert.equal(readLocalInvite(origin+'/share/?utm_source=scan&join=001234',origin),code);});
