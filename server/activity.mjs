// One row per session, including sessions issued before this feature shipped.
// A separate random ID lets the browser select a row without seeing token hashes.
const schema = `CREATE TABLE IF NOT EXISTS session_activity (
  token_hash TEXT PRIMARY KEY NOT NULL REFERENCES sessions(token_hash) ON DELETE CASCADE,
  public_id TEXT NOT NULL UNIQUE,
  device TEXT,
  seen_at INTEGER
)`;
let ready;
export async function ensureActivity(db){
  if(ready===db)return;
  await db.prepare(schema).run();
  ready=db;
}

function deviceName(request){
  const ua=request.headers.get('User-Agent')||'';
  const platform=/iPhone|iPod/.test(ua)?'iPhone':/iPad/.test(ua)?'iPad':
    /Android/.test(ua)?'Android':/Windows/.test(ua)?'Windows':
    /Macintosh/.test(ua)?'Mac':/Linux/.test(ua)?'Linux':'';
  const browser=/Edg(iOS|A)?\//.test(ua)?'Edge':/Firefox|FxiOS/.test(ua)?'Firefox':
    /Chrome|CriOS/.test(ua)?'Chrome':/Version\/.*Safari/.test(ua)?'Safari':'';
  return [platform,browser].filter(Boolean).join(' · ')||'Неизвестное устройство';
}

export async function recordActivity(db,hash,request,now){
  // Optional metadata must never block login or sync. Do not extend expiry.
  try{
    await ensureActivity(db);
    await db.prepare(`INSERT INTO session_activity(token_hash,public_id,device,seen_at)
      SELECT token_hash,lower(hex(randomblob(16))),?,? FROM sessions WHERE token_hash=? AND expires_at>?
      ON CONFLICT(token_hash) DO UPDATE SET device=excluded.device,seen_at=excluded.seen_at
      WHERE session_activity.seen_at IS NULL OR session_activity.seen_at<=excluded.seen_at-60`)
      .bind(deviceName(request),now,hash,now).run();
  }catch{ready=undefined}
}
