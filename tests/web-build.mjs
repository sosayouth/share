import assert from 'node:assert/strict';import {readFile,readdir} from 'node:fs/promises';import {localInvite,readLocalInvite} from '../dist/web/src/lan-client.js';import {validateQrInvite} from '../dist/web/src/invite-qr.js';import {WEB_CONFIG} from '../dist/web/src/web-config.js';
const origin='https://sosayouth.github.io',code='a'.repeat(32),link=localInvite(origin,code);
assert.equal(link,origin+'/share/lan.html#room='+code);assert.equal(readLocalInvite(link,origin),code);assert.equal(readLocalInvite(origin+'/lan.html#room='+code,origin),null);assert.equal(validateQrInvite(link,origin),link);
assert.equal(WEB_CONFIG.enabled,false);assert.equal(WEB_CONFIG.publishableKey,'');
const page=await readFile(new URL('../dist/web/lan.html',import.meta.url),'utf8');assert.match(page,/Content-Security-Policy/);
const js=await readFile(new URL('../dist/web/src/lan.js',import.meta.url),'utf8');assert.match(js,/let launchMatch=null/);assert.match(js,/interval:2500,steadyInterval:10000/);assert.match(js,/interval:2500,steadyInterval:5000/);
const files=await readdir(new URL('../dist/web/',import.meta.url));assert.ok(!files.includes('server')&&!files.includes('supabase')&&!files.includes('runtime'));
console.log('SHARE_WEB_STATIC_BUILD_TEST_PASS');
