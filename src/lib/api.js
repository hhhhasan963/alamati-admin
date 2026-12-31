// عميل Supabase صغير بـfetch (بلا مكتبات): تسجيل دخول بالبريد وكلمة المرور + استدعاء دوال RPC.
// كل صلاحية الأدمن تُفرض على الخادم (is_admin داخل دوال admin_*)؛ هذا الملف لا يقرّر شيئاً أمنياً.
import { DEMO, SUPABASE_KEY, SUPABASE_URL } from '../config.js';
import * as demo from './demo.js';

const KEY = 'alamati-admin.session.v1';

export class ApiError extends Error {
  constructor(message, { status = 0, code = '', missing = false } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.missing = missing; // الدالة غير موجودة على الخادم (لم يُنفَّذ server/admin.sql بعد)
  }
}

let session = null;
try {
  session = JSON.parse(localStorage.getItem(KEY) || 'null');
} catch {}

const save = (s) => {
  session = s;
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch {}
};

export const getSession = () => session;
export const hasSession = () => !!session?.refresh;

const toSession = (j) => ({
  access: j.access_token,
  refresh: j.refresh_token,
  exp: Date.now() + (j.expires_in ?? 3600) * 1000,
  email: j.user?.email ?? session?.email ?? '',
});

async function post(url, body, token) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 20000);
  try {
    return await fetch(url, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
      signal: abort.signal,
    });
  } catch {
    throw new ApiError('تعذّر الاتصال بالخادم. تحقق من الإنترنت.', { code: 'offline' });
  } finally {
    clearTimeout(timer);
  }
}

export async function login(email, password) {
  if (DEMO) return demo.login(email, password, save);
  const res = await post(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, { email: email.trim(), password });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const bad = res.status === 400 || res.status === 401 || j.error_code === 'invalid_credentials';
    throw new ApiError(bad ? 'البريد أو كلمة المرور غير صحيحة.' : j.msg || j.error_description || 'تعذّر تسجيل الدخول.', { status: res.status });
  }
  save(toSession(j));
  return session;
}

export function logout() {
  save(null);
}

let refreshing = null;
async function refresh() {
  refreshing ??= (async () => {
    try {
      const res = await post(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, { refresh_token: session.refresh });
      if (!res.ok) {
        // رفض صريح من الخادم = انتهت الجلسة. أما انقطاع الشبكة فيرمي خطأ آخر ولا نمسح الجلسة.
        save(null);
        throw new ApiError('انتهت الجلسة. سجّل الدخول من جديد.', { status: 401, code: 'expired' });
      }
      save(toSession(await res.json()));
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

async function token() {
  if (!session) throw new ApiError('سجّل الدخول أولاً.', { status: 401, code: 'expired' });
  if (session.exp - 60000 < Date.now()) await refresh();
  return session.access;
}

// استدعاء دالة RPC (PostgREST) باسم الأدمن
export async function rpc(name, params = {}) {
  if (DEMO) return demo.rpc(name, params);
  let res;
  for (let tries = 0; tries < 2; tries += 1) {
    res = await post(`${SUPABASE_URL}/rest/v1/rpc/${name}`, params, await token());
    if (res.status !== 401 || tries > 0) break;
    await refresh();
  }
  const text = await res.text();
  let j = null;
  try {
    j = text ? JSON.parse(text) : null;
  } catch {}
  if (!res.ok) {
    const missing = res.status === 404 || j?.code === 'PGRST202';
    if (/forbidden/i.test(j?.message || '') && !/forbidden_role/.test(j?.message || '')) throw new ApiError('ليس لديك صلاحية لهذا الإجراء.', { status: 403, code: 'forbidden' });
    const known = {
      rate_limited: 'تجاوزت حد الإرسال (20 رسالة في الساعة). حاول لاحقاً.',
      bad_schedule: 'موعد الجدولة يجب أن يكون خلال 90 يوماً.',
      bad_expiry: 'تاريخ الانتهاء يجب أن يكون بعد موعد الإرسال.',
      bad_years: 'قيمة السنة غير صحيحة.',
      bad_students: 'صيغة الأرقام الجامعية غير صحيحة.',
      user_not_found: 'لا يوجد حساب بهذا البريد. أنشئه أولاً من Supabase ثم أضِفه هنا.',
      cannot_remove_self: 'لا يمكنك إزالة نفسك.',
      last_admin: 'لا يمكن إزالة آخر مشرف.',
      bad_code: 'رقم الإصدار غير صحيح.',
      no_test_student: 'حدّد رقمك الجامعي للتجربة أولاً من الإعدادات.',
      no_test_device: 'لا يوجد جهاز مفعّل للإشعارات لهذا الرقم الجامعي.',
      student_not_found: 'لا يوجد طالب بهذا الرقم في هذا القسم.',
      not_editable: 'لا يمكن تعديل هذه الرسالة (أُرسلت أو أُلغيت).',
      too_many_templates: 'وصلت إلى حد 50 قالباً. احذف بعضها.',
      bad_name: 'الاسم يجب أن يكون بين 3 و120 حرفاً.',
      bad_uid: 'الرقم الجامعي غير صالح.',
      bad_dept: 'القسم غير موجود.',
      student_exists: 'يوجد طالب مسجّل بهذا الرقم في القسم المختار.',
      student_banned: 'هذا الحساب محظور.',
      mark_not_found: 'العلامة غير موجودة.',
      bad_mark: 'قيم العلامة غير صالحة (20 حرفاً كحد أقصى).',
      forbidden_role: 'صلاحية حسابك لا تسمح بهذا الإجراء.',
      changed_since: 'لا يمكن التراجع: تغيّرت البيانات بعد هذا الإجراء.',
      already_undone: 'تم التراجع عن هذا الإجراء سابقاً.',
      not_undoable: 'لا يمكن التراجع عن هذا النوع من الإجراءات.',
      audit_not_found: 'السجل غير موجود.',
      last_owner: 'لا يمكن إزالة أو خفض آخر مالك.',
      bad_url: 'الرابط غير صالح: يجب أن يبدأ بـ https:// (حتى 500 حرف).',
      email_mismatch: 'البريد المكتوب لا يطابق بريد الطلب.',
      is_admin: 'هذا الحساب مشرف، لا يُحذف من هنا.',
      bad_device: 'معرّف الجهاز غير صالح.',
      bad_delta: 'المقدار يجب أن يكون بين -50 و50 وغير صفر.',
      file_not_found: 'ملف المادة غير موجود.',
      preview_stale: 'تغيّرت البيانات بعد المعاينة. أعد المعاينة.',
      too_many: 'عدد العلامات كبير (أكثر من 3000). قسّم العملية.',
      bad_role: 'الدور غير صحيح.',
      bad_links: 'الروابط يجب أن تبدأ بـ https.',
    };
    const k = Object.keys(known).find((x) => (j?.message || '').includes(x));
    if (k) throw new ApiError(known[k], { status: res.status, code: k });
    throw new ApiError(missing ? `الدالة ${name} غير مثبّتة على الخادم بعد.` : j?.message || `خطأ من الخادم (${res.status})`, { status: res.status, code: j?.code || '', missing });
  }
  return j;
}

// رسالة عربية مناسبة لأي خطأ
export const errText = (e) => (e?.name === 'ApiError' ? e.message : 'حدث خطأ غير متوقع.');
