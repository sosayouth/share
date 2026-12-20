// Database administrator only. Feed one PIN via stdin, not a command-line argument.
// Output contains a salted verifier, never the PIN. Execute with the privileged
// database administration connection; browser and executor have no write permission.
import {randomBytes,pbkdf2Sync} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {organizations} from './server/channels.js';
const organization=process.argv[2],pin=readFileSync(0,'utf8').trim();
if(!organizations.includes(organization)||!/^\d{6}$/.test(pin))throw Error('Invalid institution or 6-digit PIN');
const salt=randomBytes(32),verifier=pbkdf2Sync(pin,salt,600000,32,'sha256');
console.log("insert into share_web_private.r11_presenter_auth(organization,salt,verifier) values ('"+organization+"','"+salt.toString('hex')+"','"+verifier.toString('hex')+"') on conflict (organization) do update set salt=excluded.salt,verifier=excluded.verifier;");
