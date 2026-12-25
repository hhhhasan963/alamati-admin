// خادم وهمي للتجربة والتصميم: يعمل في المتصفح فقط ويحفظ في localStorage. لا يتصل بأي خادم.
const KEY = 'alamati-admin.demo.v1';
const day = 86400000;

const seed = () => ({
  messages: [
    { id: 'm1', type: 'exam', title: 'موعد امتحانات الفصل الأول', body: 'تبدأ الامتحانات يوم الأحد القادم. راجعوا برنامج الامتحانات المنشور على موقع الكلية.', created_at: Date.now() - 2 * 3600000, push: true, dept_ids: [11, 12], years: [3], students: null, expires_at: null, recipients: 412 },
    { id: 'm2', type: 'announcement', title: 'صيانة مجدولة للتطبيق', body: 'سيتوقف التطبيق لدقائق ليلة الجمعة لأعمال الصيانة.', created_at: Date.now() - day, push: true, dept_ids: null, years: null, students: null, expires_at: null, recipients: 3180 },
    { id: 'm3', type: 'update', title: 'تحديث جديد V0.29', body: 'يتضمن إشعارات العلامات وتحسينات في السرعة.', created_at: Date.now() - 3 * day, push: false, dept_ids: null, years: null, students: null, expires_at: Date.now() + 5 * day, recipients: 0 },
    { id: 'm4', type: 'announcement', title: 'رسالة لطالب محدد', body: 'يرجى مراجعة شؤون الطلاب لاستكمال الأوراق.', created_at: Date.now() - 6 * day, push: true, dept_ids: null, years: null, students: ['11:20231045'], expires_at: null, recipients: 1 },
  ],
  versions: [
    { code: 28, name: 'V0.28', allowed: true, mandatory: false, links: { 'تنزيل مباشر': 'https://example.com/alamati-lite-v0.28.apk' }, notes: 'إشعارات العلامات وتحسينات.', created_at: Date.now() - 2 * day },
    { code: 27, name: 'V0.27', allowed: true, mandatory: false, links: {}, notes: '', created_at: Date.now() - 20 * day },
    { code: 24, name: 'V0.24', allowed: false, mandatory: false, links: {}, notes: 'نسخة قديمة فيها خلل بالربط.', created_at: Date.now() - 60 * day },
  ],
});

let db;
try {
  db = JSON.parse(localStorage.getItem(KEY) || 'null');
} catch {}
db ??= seed();
const persist = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {}
};

export const catalog = () => [
  { code: 'eng', name: 'كلية الهندسة المعلوماتية', departments: [{ id: 11, name: 'هندسة البرمجيات' }, { id: 12, name: 'الذكاء الاصطناعي' }, { id: 13, name: 'الشبكات' }] },
  { code: 'sci', name: 'كلية العلوم', departments: [{ id: 21, name: 'الرياضيات' }, { id: 22, name: 'الفيزياء' }, { id: 23, name: 'الكيمياء' }] },
  { code: 'adab', name: 'كلية الآداب', departments: [{ id: 31, name: 'اللغة العربية' }, { id: 32, name: 'اللغة الإنكليزية' }] },
];

const wait = (v) => new Promise((r) => setTimeout(() => r(v), 280));

export async function login(email, password, save) {
  await wait();
  if (!email || !password) throw Object.assign(new Error('البريد أو كلمة المرور غير صحيحة.'), { name: 'ApiError' });
  save({ access: 'demo', refresh: 'demo', exp: Date.now() + 3600000, email: email.trim() });
  return { email };
}

const audienceCount = (p) => {
  if (p.p_students?.length) return p.p_students.length;
  const base = 3200;
  const d = p.p_dept_ids?.length ? Math.min(1, p.p_dept_ids.length * 0.12) : 1;
  const y = p.p_years?.length ? p.p_years.length / 5 : 1;
  return Math.round(base * d * y);
};

export async function rpc(name, p = {}) {
  await wait();
  switch (name) {
    case 'app_whoami':
      return { admin: true };
    case 'admin_stats':
      return { bound_devices: 3412, push_devices: 2780, messages_7d: db.messages.length, latest_version: 'V0.28', versions: [{ name: 'V0.28', count: 1840 }, { name: 'V0.27', count: 1210 }, { name: 'V0.24', count: 362 }] };
    case 'admin_list':
      return [...db.messages].sort((a, b) => b.created_at - a.created_at);
    case 'admin_preview':
      return { count: audienceCount(p) };
    case 'admin_send': {
      const m = { id: 'm' + Date.now(), type: p.p_type, title: p.p_title, body: p.p_body, created_at: Date.now(), push: p.p_push, dept_ids: p.p_dept_ids, years: p.p_years, students: p.p_students, expires_at: p.p_expires ? Date.parse(p.p_expires) : null, recipients: p.p_push ? audienceCount(p) : 0 };
      db.messages.unshift(m);
      persist();
      return { status: 'ok', id: m.id };
    }
    case 'admin_recall':
      db.messages = db.messages.filter((m) => m.id !== p.p_id);
      persist();
      return { status: 'ok' };
    case 'admin_versions':
      return [...db.versions].sort((a, b) => b.code - a.code);
    case 'admin_version_save': {
      const v = { code: p.p_code, name: p.p_name, allowed: p.p_allowed, mandatory: p.p_mandatory, links: p.p_links || {}, notes: p.p_notes || '', created_at: Date.now() };
      const i = db.versions.findIndex((x) => x.code === v.code);
      if (i >= 0) db.versions[i] = { ...db.versions[i], ...v, created_at: db.versions[i].created_at };
      else db.versions.push(v);
      persist();
      return { status: 'ok' };
    }
    default:
      throw Object.assign(new Error('demo: unknown ' + name), { name: 'ApiError', missing: true });
  }
}
