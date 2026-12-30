// Connection must use the dedicated SHARE web executor, never the shared service role.
import {timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';
export function createWebStateStore(sql){
 if(typeof sql?.begin!=='function')throw Error('Transactional SQL connection required');
 async function checkRole(tx){
  const [role]=await tx`select current_user::text as actor, session_user::text as login, (select not rolsuper and not rolbypassrls and not rolcreaterole and not rolcreatedb from pg_catalog.pg_roles where rolname=current_user) as limited`;
  if(role?.actor!=='share_web_executor'||role.login!=='share_web_executor'||role.limited!==true)throw Error('Scoped role required');
 }
 return {probe(){return sql.begin(async tx=>{await checkRole(tx);const [row]=await tx`select id from share_web_private.r11_state where id=1`;const [auth]=await tx`select count(*)::int as count from share_web_private.r11_presenter_auth where organization in ('foundation','women','bucheon','sanullim','sosa','goriul')`;return row?.id===1&&auth?.count===6;});},run(fn){return sql.begin(async tx=>{
  await checkRole(tx);
  const [row]=await tx`select payload from share_web_private.r11_state where id=1 for update`;
  if(!row||!row.payload||typeof row.payload!=='object'||Array.isArray(row.payload))throw Error('Invalid stored state');
  const verifyPresenter=async (organization,pin)=>{if(typeof pin!=='string'||!/^\d{6}$/.test(pin))return false;const [a]=await tx`select salt,verifier from share_web_private.r11_presenter_auth where organization=${organization}`;if(!/^[a-f0-9]{64}$/.test(a?.salt??'')||! /^[a-f0-9]{64}$/.test(a?.verifier??''))return false;const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);const derived=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:Buffer.from(a.salt,'hex'),iterations:600000},key,256);return timingSafeEqual(Buffer.from(derived),Buffer.from(a.verifier,'hex'));};
  const x=await fn(row.payload,verifyPresenter);
  if(!x?.record||typeof x.record!=='object'||Array.isArray(x.record))throw Error('Invalid next state');
  // postgres.js serializes JSON parameters itself; pre-stringifying can persist a JSON string.
  const [saved]=await tx`update share_web_private.r11_state set payload=${tx.json(x.record)} where id=1 returning jsonb_typeof(payload) as kind`;
  if(saved?.kind!=='object')throw Error('Invalid persisted state');
  return x.result;
 });}};
}

