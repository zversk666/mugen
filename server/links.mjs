import {hashSessionToken,readSessionCookie,lookupSession} from './accounts.mjs';

const live = 'EXISTS (SELECT 1 FROM sessions WHERE account_id=? AND token_hash=? AND expires_at>?)';
const now = () => Math.floor(Date.now()/1000);

// Only OAuth callbacks supply the verified subject. Never resolve a new login here.
export async function linkVerified(db,request,hash,provider,subject){
  const token=readSessionCookie(request);
  if(!token || await hashSessionToken(token)!==hash)return 'link-session';
  const account=await lookupSession(db,request);
  if(!account)return 'link-session';
  const id=account.id;
  const old=await db.prepare('SELECT account_id AS id FROM identities WHERE provider=? AND subject=?')
    .bind(provider,subject).first();
  if(old?.id===id || account.providers.includes(provider))return 'link-conflict';
  const time=now();
  if(!old){
    const insert=await db.prepare(`INSERT INTO identities(provider,subject,account_id,created_at)
      SELECT ?,?,?,? WHERE ${live} ON CONFLICT DO NOTHING`)
      .bind(provider,subject,id,time,id,hash,time).run();
    return insert.meta.changes===1?'linked':'link-conflict';
  }
  // Transfer only a standalone login without a snapshot. Cascading deletion
  // revokes its sessions in the same transaction. Never move encrypted data.
  const [move]=await db.batch([
    db.prepare(`UPDATE OR IGNORE identities SET account_id=?,created_at=?
      WHERE provider=? AND subject=? AND account_id=?
      AND (SELECT count(*) FROM identities WHERE account_id=?)=1
      AND NOT EXISTS (SELECT 1 FROM sync_snapshots WHERE account_id=?)
      AND ${live}`).bind(id,time,provider,subject,old.id,old.id,old.id,id,hash,time),
    db.prepare(`DELETE FROM accounts WHERE id=? AND changes()=1
      AND NOT EXISTS (SELECT 1 FROM identities WHERE account_id=?)
      AND NOT EXISTS (SELECT 1 FROM sync_snapshots WHERE account_id=?)`).bind(old.id,old.id,old.id)
  ]);
  return move.meta.changes===1?'linked':'link-conflict';
}

export async function unlink(db,hash,id,provider,enabled){
  const others=enabled.filter(p=>p!==provider);
  if(!others.length)return false;
  const [remove]=await db.batch([
    db.prepare(`DELETE FROM identities WHERE account_id=? AND provider=? AND ${live}
      AND EXISTS (SELECT 1 FROM identities WHERE account_id=? AND provider IN (${others.map(()=>'?').join(',')}))`)
      .bind(id,provider,id,hash,now(),id,...others),
    db.prepare('DELETE FROM sessions WHERE account_id=? AND token_hash<>? AND changes()=1').bind(id,hash)
  ]);
  return remove.meta.changes===1;
}
