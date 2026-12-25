import {ensureActivity} from './activity.mjs';
import {lookupSession,readSessionCookie,hashSessionToken} from './accounts.mjs';

export async function manageSessions(request,env,url,json){
  const revoke=url.pathname==='/api/sessions/revoke';
  const method=revoke?'POST':'GET';
  if(request.method!==method)return json({error:'method'},405,{Allow:method});
  if(url.protocol!=='https:' || url.origin!==env.MUGEN_ORIGIN ||
    (revoke && request.headers.get('Origin')!==url.origin))return json({error:'origin'},403);
  const db=env.DB;
  const account=await lookupSession(db,request);
  if(!account)return json({error:'login'},401);
  const id=account.id;
  if(request.headers.get('X-Mugen-Account')!==id)return json({error:'account'},403);
  const hash=await hashSessionToken(readSessionCookie(request));
  await ensureActivity(db);
  const now=Math.floor(Date.now()/1000);
  const live='EXISTS (SELECT 1 FROM sessions WHERE token_hash=? AND account_id=? AND expires_at>?)';
  if(revoke){
    const target=request.headers.get('X-Mugen-Session');
    if(target!=='others'&&!/^[a-f0-9]{32}$/.test(target||''))return json({error:'target'},400);
    // Check the caller and exclude its cookie in the same statement as revocation.
    const result=await db.prepare(`DELETE FROM sessions WHERE account_id=? AND token_hash<>?
      AND expires_at>? AND ${live} AND (?='others' OR token_hash=(
        SELECT token_hash FROM session_activity WHERE public_id=?))`)
      .bind(id,hash,now,hash,id,now,target,target).run();
    if(target!=='others'&&!result.meta.changes)return json({error:'stale'},409);
  }
  const [,rows]=await db.batch([
    db.prepare(`INSERT INTO session_activity(token_hash,public_id)
      SELECT token_hash,lower(hex(randomblob(16))) FROM sessions
      WHERE account_id=? AND expires_at>? AND ${live}
      AND NOT EXISTS(SELECT 1 FROM session_activity a WHERE a.token_hash=sessions.token_hash)`)
      .bind(id,now,hash,id,now),
    db.prepare(`SELECT a.public_id AS id,a.device,a.seen_at AS lastSeen,s.created_at AS createdAt,
      (s.token_hash=?) AS isCurrent FROM sessions s JOIN session_activity a USING(token_hash)
      WHERE s.account_id=? AND s.expires_at>? AND ${live}
      ORDER BY isCurrent DESC,coalesce(a.seen_at,s.created_at) DESC,a.public_id`)
      .bind(hash,id,now,hash,id,now)
  ]);
  if(!rows.results[0]?.isCurrent)return json({error:'login'},401);
  return json({sessions:rows.results.map(row=>({...row,isCurrent:!!row.isCurrent}))});
}
