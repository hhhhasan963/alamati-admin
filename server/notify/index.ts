// Edge Function «notify»: ترسل إشعارات العلامات والإعلانات عبر FCM HTTP v1.
// الاستدعاء: POST بترويسة x-notify-secret (النفس سر stamps-sync).
//   {"batch":500}                     ← تحجز دفعة من طابور العلامات (notify_queue) ودفعة من طابور الإعلانات (announce_queue) وترسلهما (تستدعيها pg_cron كل 10 ثوانٍ عند وجود عمل)
//   {"action":"test","token":"..."}   ← إشعار تجريبي إلى رمز جهاز (لاختبار الإعداد)
// الأسرار: FCM_SERVICE_ACCOUNT (محتوى ملف JSON لحساب الخدمة كاملاً)، NOTIFY_SECRET.
// لا تسجّل أسماء ولا علامات ولا رموز؛ تُرجع أعداداً فقط.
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

type Row = { queue_id: number; token: string | null; kind: string; subject: string | null; total: string | null; status: string | null; hide_mark: boolean };
type ARow = { queue_id: number; token: string | null; kind: string; title: string | null; body: string | null };

function message(r: Row) {
  const mark = (r.total || r.status || '—').toString().slice(0, 40);
  const subject = (r.subject || 'مادة').slice(0, 60);
  const changed = r.kind === 'changed';
  const title = changed ? 'تعديل علامة' : 'علامة جديدة';
  const body = changed
    ? (r.hide_mark ? `تعدّلت علامة ${subject}، اضغط لعرضها.` : `تعدّلت علامة ${subject}: ${mark}`)
    : (r.hide_mark ? `نزلت علامة ${subject}، اضغط لعرضها.` : `${subject}: ${mark}`);
  return {
    message: {
      token: r.token,
      notification: { title, body },
      data: { type: 'marks' },
      android: { priority: 'HIGH', ttl: '86400s', notification: { channel_id: 'marks', tag: `m${r.queue_id}`, icon: 'ic_stat_notify', color: '#17407F' } },
    },
  };
}

// إعلان من الفريق (announce) أو عاجل (urgent): العنوان والنص كما كتبهما المالك
function amessage(r: ARow) {
  const urgent = r.kind === 'urgent';
  const title = `${urgent ? '⚠️ ' : ''}${(r.title || 'إعلان').slice(0, 80)}`;
  return {
    message: {
      token: r.token,
      notification: { title, body: (r.body || '').slice(0, 300) },
      data: { type: r.kind },
      android: { priority: 'HIGH', ttl: '86400s', notification: { channel_id: 'marks', tag: `a${r.queue_id}`, icon: 'ic_stat_notify', color: '#17407F' } },
    },
  };
}

// 'ok' | 'invalid' (رمز منتهٍ يُحذف) | 'retry' (فشل مؤقت)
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

// عمل واحد: رسالة إلى رمز، من طابور العلامات (m) أو الإعلانات (a)
type Job = { src: 'm' | 'a'; id: number; token: string; msg: () => unknown };

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ status: 'bad_request' }, 405);
  if (!same(req.headers.get('x-notify-secret') ?? '', SECRET)) return json({ status: 'forbidden' }, 403);
  if (!sa) return json({ status: 'no_fcm' });
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    /* جسم فارغ */
  }
  try {
    if (body.action === 'test') {
      if (typeof body.token !== 'string') return json({ status: 'bad_request' }, 400);
      const res = await send(message({ queue_id: 0, token: body.token, kind: 'new', subject: 'مادة تجريبية', total: '88', status: null, hide_mark: body.hide === true }));
      return json({ status: res });
    }
    const started = Date.now();
    const limit = Math.min(Number(body.batch) || 500, 2000);
    const mrows: Row[] = (await rpc('notify_claim', { p_limit: limit })) ?? [];
    const arows: ARow[] = (await rpc('announce_claim', { p_limit: limit })) ?? [];
    const retryM = new Set<number>();
    const retryA = new Set<number>();
    const allM = new Set<number>(mrows.map((r) => r.queue_id));
    const allA = new Set<number>(arows.map((r) => r.queue_id));
    const dead = new Set<string>();
    const work: Job[] = [
      ...mrows.filter((r) => r.token).map((r): Job => ({ src: 'm', id: r.queue_id, token: r.token!, msg: () => message(r) })),
      ...arows.filter((r) => r.token).map((r): Job => ({ src: 'a', id: r.queue_id, token: r.token!, msg: () => amessage(r) })),
    ];
    let sent = 0;
    let cursor = 0;
    const worker = async () => {
      while (cursor < work.length) {
        const j = work[cursor++];
        const retry = j.src === 'm' ? retryM : retryA;
        if (Date.now() - started > 100000) {
          retry.add(j.id); // ضاق الوقت: يعود للطابور
          continue;
        }
        const res = await send(j.msg());
        if (res === 'ok') sent++;
        else if (res === 'invalid') dead.add(j.token);
        else retry.add(j.id);
      }
    };
    await Promise.all(Array.from({ length: Math.min(25, work.length) }, worker));
    const doneM = [...allM].filter((id) => !retryM.has(id));
    const doneA = [...allA].filter((id) => !retryA.has(id));
    if (doneM.length) await rpc('notify_done', { p_ids: doneM });
    if (retryM.size) await rpc('notify_retry', { p_ids: [...retryM] });
    if (doneA.length) await rpc('announce_done', { p_ids: doneA });
    if (retryA.size) await rpc('announce_retry', { p_ids: [...retryA] });
    if (dead.size) await rpc('notify_drop_tokens', { p_tokens: [...dead] });
    return json({ status: 'ok', claimed: allM.size + allA.size, sent, retried: retryM.size + retryA.size, dropped_tokens: dead.size });
  } catch (_e) {
    return json({ status: 'error' }, 500);
  }
});

