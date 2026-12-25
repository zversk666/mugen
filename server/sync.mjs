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

// History belongs to the current snapshot, so deleting the cloud copy
// (including account deletion) removes every archived version by cascade.
let initialized;
async function ensureHistory(db){
  if(initialized===db)return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS sync_history (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id TEXT NOT NULL REFERENCES sync_snapshots(account_id) ON DELETE CASCADE,
    revision TEXT NOT NULL, iv TEXT NOT NULL, ciphertext TEXT NOT NULL, updated_at INTEGER NOT NULL,
    UNIQUE(account_id,revision)
  )`).run();
  await db.prepare('CREATE INDEX IF NOT EXISTS history_recent ON sync_history(account_id,seq)').run();
  initialized=db;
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
  if (method === 'GET' && url.searchParams.has('history')) {
    await ensureHistory(db);
    const revision=url.searchParams.get('history');
    if(!revision){
      const rows=await db.prepare('SELECT revision,updated_at FROM sync_history WHERE account_id=? ORDER BY seq DESC LIMIT 9')
        .bind(id).all();
      return json({history:rows.results});
    }
    if(!uuid.test(revision))return json({error:'revision'},400);
    const snapshot=await db.prepare('SELECT revision,iv,ciphertext,updated_at FROM sync_history WHERE account_id=? AND revision=?')
      .bind(id,revision).first();
    return snapshot?json({snapshot}):json({error:'version_missing'},404);
  }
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
  let result;
  if(base==='new'){
    result=await db.prepare('INSERT INTO sync_snapshots(account_id,revision,iv,ciphertext,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(account_id) DO NOTHING')
      .bind(id,revision,iv,ciphertext,updated_at).run();
  }else{
    await ensureHistory(db);
    // Compare and archive within the same transaction. A stale base or
    // reused revision must not advance the head or evict any valid version.
    const eligible=`account_id=? AND revision=? AND NOT EXISTS
      (SELECT 1 FROM sync_history WHERE account_id=? AND revision=?)`;
    const args=[id,base,id,revision];
    const batch=await db.batch([
      db.prepare(`INSERT INTO sync_history(account_id,revision,iv,ciphertext,updated_at)
        SELECT account_id,revision,iv,ciphertext,updated_at FROM sync_snapshots WHERE ${eligible}`).bind(...args),
      db.prepare(`UPDATE sync_snapshots SET revision=?,iv=?,ciphertext=?,updated_at=?
        WHERE ${eligible}`).bind(revision,iv,ciphertext,updated_at,...args),
      db.prepare(`DELETE FROM sync_history WHERE account_id=? AND seq IN
        (SELECT seq FROM sync_history WHERE account_id=? ORDER BY seq DESC LIMIT -1 OFFSET 9)`).bind(id,id)
    ]);
    result=batch[1];
  }
  return result.meta.changes === 1 ? json({revision,updated_at}) : conflict();
}
