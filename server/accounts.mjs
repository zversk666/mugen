import {recordActivity} from './activity.mjs';
// Server-only helpers. A provider adapter must verify the provider's identity
// before calling resolveVerifiedIdentity. Never call it with browser-supplied IDs.
export const PROVIDERS = Object.freeze(['google','yandex','vk','telegram']);
export const SESSION_COOKIE = '__Host-mugen_session';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const nowSeconds = () => Math.floor(Date.now() / 1000);

function identityCheck(provider, subject) {
  if (!PROVIDERS.includes(provider) || typeof subject !== 'string' ||
      !subject.length || subject.length > 255 || subject.trim() !== subject ||
      /[\u0000-\u001f\u007f]/.test(subject)) {
    throw new TypeError('Invalid verified identity');
  }
}

export async function resolveVerifiedIdentity(db, provider, subject, now = nowSeconds()) {
  identityCheck(provider, subject);
  const id = crypto.randomUUID();
  // D1 batches are transactional. The second insert only runs when the
  // account was created in this batch. Concurrent logins reuse the same identity.
  const statements = [
    db.prepare(`INSERT INTO accounts (id, created_at)
      SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM identities WHERE provider = ? AND subject = ?)`)
      .bind(id, now, provider, subject),
    db.prepare(`INSERT INTO identities (provider, subject, account_id, created_at)
      SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM accounts WHERE id = ?)`)
      .bind(provider, subject, id, now, id),
    db.prepare('SELECT account_id AS id FROM identities WHERE provider = ? AND subject = ?')
      .bind(provider, subject)
  ];
  const result = await db.batch(statements);
  const account = result[2]?.results?.[0];
  if (!account?.id) throw new Error('Account resolution failed');
  return account.id;
}

export function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}

export async function hashSessionToken(token) {
  if (typeof token !== 'string' || !tokenPattern.test(token)) throw new TypeError('Invalid token');
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
  return Array.from(hash, b => b.toString(16).padStart(2,'0')).join('');
}

export function readSessionCookie(request) {
  const matches = [];
  for (const part of (request.headers.get('Cookie') || '').split(';')) {
    const value = part.trim();
    if (value.startsWith(SESSION_COOKIE + '=')) matches.push(value.slice(SESSION_COOKIE.length + 1));
  }
  return matches.length === 1 && tokenPattern.test(matches[0]) ? matches[0] : null;
}

function sessionCookie(token, lifetime) {
  return `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${lifetime}; Secure; HttpOnly; SameSite=Lax`;
}
export function clearSessionCookie() { return sessionCookie('', 0); }

export async function createSession(db, accountId, {previousToken = null, request = null, identity = null, now = nowSeconds()} = {}) {
  const token = randomToken(), hash = await hashSessionToken(token);
  const expires = now + SESSION_TTL_SECONDS;
  const statements = [
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now),
    identity ? db.prepare(`INSERT INTO sessions(token_hash,account_id,created_at,expires_at)
      SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM identities WHERE account_id=? AND provider=? AND subject=?)`)
      .bind(hash,accountId,now,expires,accountId,identity.provider,identity.subject)
    : db.prepare('INSERT INTO sessions (token_hash, account_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .bind(hash, accountId, now, expires)
  ];
  if (typeof previousToken === 'string' && tokenPattern.test(previousToken)) {
    statements.push(db.prepare('DELETE FROM sessions WHERE token_hash = ? AND changes()=1').bind(await hashSessionToken(previousToken)));
  }
  const [,insert]=await db.batch(statements);
  if(insert.meta.changes!==1)throw Error('Identity changed');
  if(request)await recordActivity(db,hash,request,now);
  return { cookie: sessionCookie(token, SESSION_TTL_SECONDS), expiresAt: expires };
}

export async function lookupSession(db, request, now = nowSeconds()) {
  const token = readSessionCookie(request);
  if (!token) return null;
  const hash = await hashSessionToken(token);
  const data = await db.prepare(`SELECT s.account_id AS id, s.expires_at
    FROM sessions s JOIN accounts a ON a.id = s.account_id
    WHERE s.token_hash = ? AND s.expires_at > ?`).bind(hash, now).first();
  if (!data) return null;
  await recordActivity(db,hash,request,now);
  const result = await db.prepare('SELECT provider FROM identities WHERE account_id = ? ORDER BY provider')
    .bind(data.id).all();
  return { id: data.id, providers: (result.results || []).map(x => x.provider), expiresAt: data.expires_at };
}

export async function revokeSession(db, request) {
  const token = readSessionCookie(request);
  if (!token) return;
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await hashSessionToken(token)).run();
}
