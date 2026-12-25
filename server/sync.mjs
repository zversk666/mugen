import {lookupSession} from './accounts.mjs';

export async function syncAvailable(env, url) {
  if (url.protocol !== 'https:' || url.origin !== env.MUGEN_ORIGIN) return false;
  try {
    await env.DB.prepare('SELECT revision, iv, ciphertext, updated_at, account_id FROM sync_snapshots LIMIT 0').first();
    return true;
  } catch { return false; } // Existing deployments without migration 0002 keep login.
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function validCipher(value) {
  return typeof value === 'string' && value.length >= 24 && value.length <= 1400000 &&
    value.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(value);
}
async function boundedJSON(request) {
  const max = 1400300;
  if (Number(request.headers.get('Content-Length')) > max) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let bytes = 0, text = '';
  for (;;) {
    const {value, done} = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > max) { await reader.cancel(); return null; }
    text += decoder.decode(value,{stream:true});
  }
  try { return JSON.parse(text + decoder.decode()); } catch { return null; }
}

export async function sync(request, env, url, json) {
  const method = request.method;
  if (!['GET','PUT','DELETE'].includes(method)) return json({error:'method'},405,{Allow:'GET, PUT, DELETE'});
  if (method !== 'GET' && request.headers.get('Origin') !== url.origin) return json({error:'origin'},403);
  const account = await lookupSession(env.DB,request);
  if (!account) return json({error:'login'},401);
  // A cookie may have changed in another tab. Never use the header as the DB identity.
  if (request.headers.get('X-Mugen-Account') !== account.id) return json({error:'account'},403);
  if (!await syncAvailable(env,url)) return json({error:'unavailable'},503);
  const db = env.DB, id = account.id;
  if (method === 'GET') {
    const snapshot = await db.prepare('SELECT revision, iv, ciphertext, updated_at FROM sync_snapshots WHERE account_id=?').bind(id).first();
    return json({snapshot:snapshot ?? null});
  }
  const base = request.headers.get('X-Mugen-Base');
  if (!(method === 'PUT' && base === 'new') && !uuid.test(base)) return json({error:'revision'},400);
  const conflict = () => json({error:'conflict'},409);
  if (method === 'DELETE') {
    const result = await db.prepare('DELETE FROM sync_snapshots WHERE account_id=? AND revision=?').bind(id,base).run();
    return result.meta.changes === 1 ? json({deleted:true}) : conflict();
  }
  if (request.headers.get('Content-Type') !== 'application/json') return json({error:'format'},415);
  const data = await boundedJSON(request);
  if (!data || Object.keys(data).sort().join() !== 'ciphertext,iv,revision' ||
      typeof data.revision !== 'string' || !uuid.test(data.revision) || base === data.revision ||
      typeof data.iv !== 'string' || !/^[A-Za-z0-9+/]{16}$/.test(data.iv) ||
      !validCipher(data.ciphertext)) return json({error:'invalid_snapshot'},400);
  const {revision,iv,ciphertext} = data, updated_at = Date.now();
  // One conditional statement prevents concurrent clients from silently overwriting one another.
  const result = base === 'new'
    ? await db.prepare('INSERT INTO sync_snapshots(account_id,revision,iv,ciphertext,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(account_id) DO NOTHING')
      .bind(id,revision,iv,ciphertext,updated_at).run()
    : await db.prepare('UPDATE sync_snapshots SET revision=?,iv=?,ciphertext=?,updated_at=? WHERE account_id=? AND revision=?')
      .bind(revision,iv,ciphertext,updated_at,id,base).run();
  return result.meta.changes === 1 ? json({revision,updated_at}) : conflict();
}
