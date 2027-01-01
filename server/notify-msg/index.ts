// Edge Function «notify-msg»: ترسل رسائل لوحة التحكم عبر FCM HTTP v1 (دالة منفصلة عن notify حتى لا نلمس إشعارات العلامات).
// الاستدعاء: POST بترويسة x-notify-secret، الجسم {"batch":500}. الأسرار نفسها: FCM_SERVICE_ACCOUNT, NOTIFY_SECRET.
// لا تسجّل نصوصاً ولا رموزاً؛ تُرجع أعداداً فقط.
const URL_ = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SECRET = Deno.env.get('NOTIFY_SECRET') ?? '';

type SA = { client_email: string; private_key: string; project_id: string };
let sa: SA | null = null;
try {
  sa = JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT') ?? 'null');
  if (!sa?.client_email || !sa?.private_key || !sa?.project_id) sa = null;
} catch {
  sa = null;
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
function same(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const b64url = (data: ArrayBuffer | string) => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  let s = '';
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
let keyPromise: Promise<CryptoKey> | null = null;
const signingKey = () =>
  (keyPromise ??= (async () => {
    const pem = sa!.private_key.replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, '');
    const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
    return await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  })());
let cached = { token: '', exp: 0 };
async function accessToken(force = false): Promise<string> {
  if (!force && cached.token && Date.now() < cached.exp - 60000) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({ iss: sa!.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', await signingKey(), new TextEncoder().encode(`${head}.${claim}`));
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${b64url(sig)}` }),
  });
  if (!r.ok) throw new Error('oauth');
  const j = await r.json();
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return cached.token;
}

type Row = { queue_id: number; token: string; type: string; title: string; body: string; message_id: string; url?: string | null; urgent?: boolean; page?: string | null };
// قنوات أندرويد (تُنشأ في التطبيق V0.34 فما بعد)
const CHANNELS: Record<string, string> = { exam: 'exam', announcement: 'announcement', update: 'update' };
const message = (r: Row) => ({
  message: {
    token: r.token,
    notification: { title: `${r.urgent ? '⚠️ ' : ''}${r.title}`.slice(0, 60), body: r.body.slice(0, 240) },
    data: { type: String(r.type), msg: String(r.message_id), ...(r.url && /^https:\/\//.test(r.url) ? { url: String(r.url).slice(0, 500) } : {}), ...(r.page && /^[a-z_]{1,30}$/.test(r.page) ? { page: r.page } : {}) }, // قيم data نصوص فقط
    android: { priority: 'HIGH', ttl: '86400s', notification: { channel_id: CHANNELS[String(r.type)] ?? 'general', tag: `msg${r.message_id}`, icon: 'ic_stat_notify', color: '#17407F' } },
  },
});

async function send(msg: unknown): Promise<'ok' | 'invalid' | 'retry'> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa!.project_id}/messages:send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await accessToken(attempt > 0)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(msg),
    }).catch(() => null);
    if (!r) return 'retry';
    if (r.ok) return 'ok';
    if (r.status === 401 && attempt === 0) continue;
    const j = await r.json().catch(() => ({}));
    const code = JSON.stringify(j?.error?.details ?? '');
    const text = String(j?.error?.message ?? '');
    if (r.status === 404 || code.includes('UNREGISTERED') || (r.status === 400 && text.includes('registration token')) || code.includes('SENDER_ID_MISMATCH')) return 'invalid';
    return 'retry';
  }
  return 'retry';
}

async function rpc(name: string, args: Record<string, unknown>) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`rpc ${name} ${r.status}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ status: 'bad_request' }, 405);
  if (!same(req.headers.get('x-notify-secret') ?? '', SECRET)) return json({ status: 'forbidden' }, 403);
  if (!sa) return json({ status: 'no_fcm' });
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* جسم فارغ */ }
  try {
    const started = Date.now();
    const rows: Row[] = (await rpc('msg_claim', { p_limit: Math.min(Number(body.batch) || 500, 2000) })) ?? [];
    const all = new Set<number>(rows.map((r) => r.queue_id));
    const retry = new Set<number>();
    const dead = new Set<string>();
    const invalidIds = new Set<number>();
    let sent = 0, cursor = 0;
    const worker = async () => {
      while (cursor < rows.length) {
        const r = rows[cursor++];
        if (Date.now() - started > 100000) { retry.add(r.queue_id); continue; }
        const res = await send(message(r));
        if (res === 'ok') sent++;
        else if (res === 'invalid') { dead.add(r.token); invalidIds.add(r.queue_id); }
        else retry.add(r.queue_id);
      }
    };
    await Promise.all(Array.from({ length: Math.min(25, rows.length) }, worker));
    const done = [...all].filter((id) => !retry.has(id) && !invalidIds.has(id));
    if (done.length) await rpc('msg_done', { p_ids: done });
    if (invalidIds.size) await rpc('msg_fail', { p_ids: [...invalidIds], p_result: 'invalid' });
    if (retry.size) await rpc('msg_retry', { p_ids: [...retry] });
    if (dead.size) await rpc('notify_drop_tokens', { p_tokens: [...dead] });
    return json({ status: 'ok', claimed: all.size, sent, retried: retry.size, dropped_tokens: dead.size });
  } catch (_e) {
    return json({ status: 'error' }, 500);
  }
});
