// خادم وهمي للتجربة والتصميم: يعمل في المتصفح فقط ويحفظ في localStorage. لا يتصل بأي خادم.
const KEY = 'alamati-admin.demo.v2';
const day = 86400000;

const seed = () => ({
  messages: [
    { id: 'm0', type: 'announcement', title: 'تذكير بموعد التسجيل', body: 'آخر موعد للتسجيل يوم الخميس القادم.', created_at: Date.now() - 600000, scheduled_at: Date.now() + 20 * 3600000, released_at: null, push: true, dept_ids: null, years: [1], students: null, expires_at: null, recipients: 0 },
    { id: 'm1', type: 'exam', title: 'موعد امتحانات الفصل الأول', body: 'تبدأ الامتحانات يوم الأحد القادم. راجعوا برنامج الامتحانات المنشور على موقع الكلية.', created_at: Date.now() - 2 * 3600000, push: true, dept_ids: [11, 12], years: [3], students: null, expires_at: null, recipients: 412 },
    { id: 'm2', type: 'announcement', title: 'صيانة مجدولة للتطبيق', body: 'سيتوقف التطبيق لدقائق ليلة الجمعة لأعمال الصيانة.', created_at: Date.now() - day, push: true, dept_ids: null, years: null, students: null, expires_at: null, recipients: 3180 },
    { id: 'm3', type: 'update', title: 'تحديث جديد V0.29', body: 'يتضمن إشعارات العلامات وتحسينات في السرعة.', created_at: Date.now() - 3 * day, push: false, dept_ids: null, years: null, students: null, expires_at: Date.now() + 5 * day, recipients: 0 },
    { id: 'm4', type: 'announcement', title: 'رسالة لطالب محدد', body: 'يرجى مراجعة شؤون الطلاب لاستكمال الأوراق.', created_at: Date.now() - 6 * day, push: true, dept_ids: null, years: null, students: ['11:20231045'], expires_at: null, recipients: 1 },
  ],
  audit: [
    { id: 5, at: Date.now() - 1800000, admin_email: 'admin@example.com', undoable: true, action: 'mark.edit', target: '11:20231045', detail: { mark_id: 1, before: { total: '70' }, after: { total: '80' } } },
    { id: 4, at: Date.now() - 3600000, admin_email: 'admin@example.com', action: 'message.send', target: 'm1', detail: { title: 'موعد امتحانات الفصل الأول', recipients: 412 } },
    { id: 3, at: Date.now() - day, admin_email: 'admin@example.com', action: 'version.save', target: '28', detail: { name: 'V0.28', allowed: true, mandatory: false } },
    { id: 2, at: Date.now() - 2 * day, admin_email: 'admin@example.com', action: 'device.unbind', target: '11:20231045', detail: { device: 'a1b2c3' } },
    { id: 1, at: Date.now() - 5 * day, admin_email: 'admin@example.com', action: 'admin.add', target: 'sara@example.com', detail: null },
  ],
  admins: [
    { user_id: 'u1', email: 'admin@example.com', note: 'المالك', role: 'owner', created_at: Date.now() - 40 * day, last_sign_in_at: Date.now() - 600000, me: true },
    { user_id: 'u2', email: 'sara@example.com', note: 'مشرفة الامتحانات', role: 'messages', created_at: Date.now() - 5 * day, last_sign_in_at: Date.now() - 2 * day, me: false },
  ],
  students: [
    { dept: 11, uid: 20231045, name: 'أحمد محمد العلي', devices: 2, push: 1, last_seen: Date.now() - 3600000 },
    { dept: 11, uid: 20231046, banned: true, ban_reason: 'مشاركة الحساب', name: 'ليلى حسن الأحمد', devices: 1, push: 1, last_seen: Date.now() - 2 * day },
    { dept: 12, uid: 20221310, name: 'محمد خالد درويش', devices: 0, push: 0, last_seen: null },
  ],
  devices: [
    { id: 'a1b2c3d4e5', short: 'a1b2c3', created_at: Date.now() - 30 * day, last_seen: Date.now() - 3600000, version: 'V0.28', push: true },
    { id: 'f6e5d4c3b2', short: 'f6e5d4', created_at: Date.now() - 80 * day, last_seen: Date.now() - 20 * day, version: 'V0.24', push: false },
  ],
  versions: [
    { code: 28, name: 'V0.28', allowed: true, mandatory: false, links: { 'تنزيل مباشر': 'https://example.com/alamati-lite-v0.28.apk' }, notes: 'إشعارات العلامات وتحسينات.', created_at: Date.now() - 2 * day },
    { code: 27, name: 'V0.27', allowed: true, mandatory: false, links: {}, notes: '', created_at: Date.now() - 20 * day },
    { code: 24, name: 'V0.24', allowed: false, mandatory: false, links: {}, notes: 'نسخة قديمة فيها خلل بالربط.', created_at: Date.now() - 60 * day },
  ],
});

const seedExtra = (d) => {
  d.templates ??= [{ id: 't1', name: 'تذكير بالامتحانات', type: 'exam', title: 'تذكير: الامتحانات قريباً', body: 'نذكّركم باقتراب موعد الامتحانات. بالتوفيق للجميع.' }];
  d.me ??= { test_student: null };
  d.messages.forEach((m) => { if (m.push && m.released_at !== null && !m.stats) m.stats = { ok: Math.max(0, (m.recipients || 0) - 3), invalid: m.recipients ? 2 : 0, failed: m.recipients ? 1 : 0, pending: 0 }; });
};
let db;
try {
  db = JSON.parse(localStorage.getItem(KEY) || 'null');
} catch {}
db ??= seed();
seedExtra(db);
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
      return { admin: true, role: 'owner' };
    case 'admin_stats':
      return { bound_devices: 3412, push_devices: 2780, active_7d: 2150, messages_7d: db.messages.length, scheduled: db.messages.filter((m) => m.scheduled_at && !m.released_at).length, latest_version: 'V0.28', versions: [{ name: 'V0.28', count: 1840 }, { name: 'V0.27', count: 1010 }, { name: 'V0.24', count: 362 }, { name: 'غير معروف', count: 200 }] };
    case 'admin_student_diag':
      return { status: 'ok', banned: false, devices: [{ hash: 'a1b2c3d4', last_seen: Date.now() - 3600000, app_ver: 'V0.34', has_token: true, hide_mark: false, token_updated: Date.now() - 86400000, muted: ['exam'], unread: 2 }, { hash: 'e5f6a7b8', last_seen: Date.now() - 9 * 86400000, app_ver: null, has_token: false, hide_mark: true, token_updated: null, muted: [], unread: 0 }], marks_push: [{ kind: 'mark', state: 'sent', at: Date.now() - 7200000 }], messages: [{ title: 'موعد الامتحان', result: 'ok', at: Date.now() - 86400000 }] };
    case 'admin_account_delete':
      return { status: p.p_confirm_email === 'esraa@example.com' ? 'ok' : 'email_mismatch', had_account: true };
    case 'admin_list':
      return [...db.messages].map((m) => ({ reads: 5, ...m })).sort((a, b) => b.created_at - a.created_at);
    case 'admin_preview':
      return { count: audienceCount(p) };
    case 'admin_send': {
      const sched = p.p_scheduled ? Date.parse(p.p_scheduled) : null;
      const later = sched && sched > Date.now() + 30000;
      const m = { scheduled_at: later ? sched : null, released_at: later ? null : Date.now(), id: 'm' + Date.now(), type: p.p_type, title: p.p_title, body: p.p_body, created_at: Date.now(), push: p.p_push, dept_ids: p.p_dept_ids, years: p.p_years, students: p.p_students, url: p.p_url || null, urgent: !!p.p_urgent, reads: 0, expires_at: p.p_expires ? Date.parse(p.p_expires) : null, recipients: p.p_push && !later ? audienceCount(p) : 0 };
      db.messages.unshift(m);
      db.audit.unshift({ id: Date.now(), at: Date.now(), admin_email: 'admin@example.com', action: later ? 'message.schedule' : 'message.send', target: m.id, detail: { title: m.title, recipients: m.recipients } });
      persist();
      return { status: later ? 'scheduled' : 'ok', id: m.id };
    }
    case 'admin_recall':
      db.audit.unshift({ id: Date.now(), at: Date.now(), admin_email: 'admin@example.com', action: 'message.recall', target: p.p_id, detail: { title: db.messages.find((m) => m.id === p.p_id)?.title } });
      db.messages = db.messages.filter((m) => m.id !== p.p_id);
      persist();
      return { status: 'ok' };
    case 'admin_msg_stats':
      return { totals: { messages: 6, ok: 2400, invalid: 90, failed: 12 }, by_hour: [0,0,0,0,0,0,0,1,2,3,5,4,2,1,0,1,2,6,3,1,0,0,0,0], by_dow: [3,5,2,4,6,1,0],
        recent: [1,2,3,4,5].map((i) => ({ id: 'r' + i, title: ['تذكير التسجيل', 'نتائج المادة', 'موعد الامتحان', 'تحديث التطبيق', 'إعلان عام'][i - 1], at: Date.now() - i * 86400000, recipients: 500, ok: 480 - i * 20, invalid: i * 4, failed: i })) };
    case 'admin_alerts_get':
      return db.alertsOn !== false;
    case 'admin_alerts_set':
      db.alertsOn = p.p_on;
      return { status: 'ok' };
    case 'admin_alerts_test':
      return { status: 'ok', recipients: 1 };
    case 'admin_app_users': {
      const all = [[11, 20231045, 'أحمد محمد العلي', 2, 1, 0], [11, 20231046, 'سارة خالد', 1, 0, 2], [12, 20221100, 'عمر حسن', 1, 1, 3], [12, 20221101, 'لينا يوسف', 1, 0, 5]]
        .map(([dept, uid, name, devices, push, ago]) => ({ dept, uid, name, banned: false, devices, push, last_seen: Date.now() - ago * 86400000 }))
        .filter((x) => (!p.p_q || x.name.includes(p.p_q) || String(x.uid) === p.p_q) && (!p.p_dept || x.dept === p.p_dept));
      return { status: 'ok', total: all.length, items: all.slice(p.p_offset || 0, (p.p_offset || 0) + (p.p_limit || 30)) };
    }
    case 'admin_student_reset':
      return p.p_apply ? { status: 'ok', devices: 2, accounts: 1, admin_accounts: 0, subscriptions: 1 } : { status: 'preview', devices: 2, accounts: 1, emails: ['student@example.com'], admin_accounts: 0, subscriptions: 1 };
    case 'admin_schedule_overview': {
      db.sch ??= { settings: [{ scope: 'global', key: null, mode: 'exam' }], exams: [] };
      const depts = catalog().flatMap((f) => f.departments.map((d) => d.id));
      return { status: 'ok', settings: db.sch.settings, depts: depts.map((id) => {
        const st = db.sch.settings.find((x) => x.scope === 'department' && String(x.key) === String(id)) || db.sch.settings.find((x) => x.scope === 'global');
        return { department_id: id, subjects: 40, exams: db.sch.exams.filter((e) => e.dept === id).length, mode: st?.mode || 'off' };
      }) };
    }
    case 'admin_schedule_set_mode': {
      db.sch ??= { settings: [], exams: [] };
      db.sch.settings = db.sch.settings.filter((x) => !(x.scope === p.p_scope && String(x.key ?? '') === String(p.p_key ?? '')));
      if (p.p_mode) db.sch.settings.push({ scope: p.p_scope, key: p.p_key, mode: p.p_mode });
      persist();
      return { status: 'ok' };
    }
    case 'admin_schedule_list': {
      db.sch ??= { settings: [], exams: [] };
      return { status: 'ok', items: db.sch.exams.filter((e) => e.dept === p.p_dept) };
    }
    case 'admin_schedule_delete':
      db.sch.exams = db.sch.exams.filter((e) => e.id !== p.p_id); persist(); return { status: 'ok' };
    case 'admin_schedule_clear': {
      const n = db.sch.exams.filter((e) => e.dept === p.p_dept).length;
      db.sch.exams = db.sch.exams.filter((e) => e.dept !== p.p_dept); persist();
      return { status: 'ok', deleted: n };
    }
    case 'admin_schedule_import': {
      db.sch ??= { settings: [], exams: [] };
      const ex = p.p_data?.exams;
      if (!Array.isArray(ex)) return { status: 'bad_format' };
      const errors = ex.map((e, i) => (/^\d{4}-\d{2}-\d{2}$/.test(e?.date || '') ? (/^([01]\d|2[0-3]):[0-5]\d$/.test(e?.time || '') ? null : { i: i + 1, error: 'bad_time' }) : { i: i + 1, error: 'bad_date' })).filter(Boolean);
      if (errors.length) return { status: 'invalid', errors, error_count: errors.length };
      if (p.p_dry) return { status: 'dry', count: ex.length, subjects: new Set(ex.map((e) => e.course || e.subject_id)).size, replaces: 0 };
      ex.forEach((e, i) => db.sch.exams.push({ id: Date.now() + i, dept: e.department_id || 11, subject_id: e.subject_id || i, name: e.course || 'مادة ' + (e.subject_id || i), year: e.year || 3, term: 1, date: e.date, time: e.time, room: e.room || null }));
      persist();
      return { status: 'ok', count: ex.length, subjects: ex.length, replaced: 0, notified: p.p_notify ? 3 : 0 };
    }
    case 'admin_subs': {
      db.subs ??= [
        { id: 1, email: 'parent1@example.com', max_students: 3, friends_max: 2, expires_at: Date.now() + 60 * day, revoked_at: null, note: 'دفع نقدي', created_at: Date.now() - 20 * day, status: 'active', students: [{ department_id: 11, university_id: 20231045, name: 'أحمد محمد العلي', added_at: Date.now() - 19 * day }, { department_id: 11, university_id: 20231046, name: 'ليلى حسن الأحمد', added_at: Date.now() - 10 * day }] },
        { id: 2, email: 'old@example.com', max_students: 2, friends_max: 1, expires_at: Date.now() - 5 * day, revoked_at: null, note: null, created_at: Date.now() - 100 * day, status: 'expired', students: [] },
      ];
      const q = String(p.p_q || '').toLowerCase();
      return { status: 'ok', items: db.subs.filter((s) => !q || s.email.includes(q)) };
    }
    case 'admin_sub_grant': {
      if (!/@/.test(p.p_email) || /nouser/.test(p.p_email)) return { status: 'no_account' };
      db.subs ??= [];
      const exp = Date.now() + p.p_days * day;
      const cur = db.subs.find((s) => s.email === p.p_email);
      if (cur) Object.assign(cur, { max_students: p.p_max, friends_max: Math.max(p.p_max - 1, 0), expires_at: exp, note: p.p_note, revoked_at: null, status: 'active' });
      else db.subs.unshift({ id: Date.now(), email: p.p_email, max_students: p.p_max, expires_at: exp, revoked_at: null, note: p.p_note, created_at: Date.now(), status: 'active', students: [] });
      persist();
      return { status: 'ok', expires_at: exp, students_count: cur?.students.length || 0 };
    }
    case 'admin_sub_revoke': {
      const s = db.subs.find((x) => x.id === p.p_id);
      if (s) { s.revoked_at = Date.now(); s.status = 'revoked'; }
      persist();
      return { status: s ? 'ok' : 'not_found' };
    }
    case 'admin_sub_remove_student': {
      const s = db.subs.find((x) => x.id === p.p_id);
      if (s) s.students = s.students.filter((t) => !(t.department_id === p.p_dept && t.university_id === p.p_uid));
      persist();
      return { status: 'ok' };
    }
    case 'admin_deletion_requests':
      db.dels ??= [{ id: 3, user_id: 'u3', email: 'esraa@example.com', created_at: Date.now() - 6 * 3600000, handled_at: null }, { id: 2, user_id: 'u2', email: 'old@example.com', created_at: Date.now() - 9 * day, handled_at: Date.now() - 8 * day }];
      return { status: 'ok', items: db.dels };
    case 'admin_deletion_done': {
      const r = db.dels.find((x) => x.id === p.p_id);
      if (r) { r.handled_at = Date.now(); persist(); }
      return { status: r ? 'ok' : 'not_found' };
    }
    case 'admin_banned_list':
      return db.students.filter((s) => s.banned).map((s) => ({ dept: s.dept, uid: s.uid, name: s.name, reason: s.ban_reason || null, banned_at: Date.now() - 86400000 }));
    case 'admin_abuse_devices':
      return [
        { device_hash: 'a1b2c3d4e5f60718', attempts: 14, events: 3, kinds: { captcha_required: 3 }, ips: 4, last_at: Date.now() - 3600000, bound: null, blocked: !!db.blockedDev },
        { device_hash: '99aa88bb77cc66dd', attempts: 6, events: 0, kinds: {}, ips: 1, last_at: Date.now() - 2 * day, bound: { dept: 11, uid: 20231046, name: 'ليلى حسن الأحمد' }, blocked: false },
      ];
    case 'admin_device_block':
      db.blockedDev = p.p_blocked;
      return { status: 'ok', unbound: 0 };
    case 'admin_bulk_files':
      return [{ file_id: 1, subject: 'برمجة 1', study_year: 1, term: 1, academic_year: '2025-2026', semester: 1, marks: 120 }, { file_id: 2, subject: 'رياضيات', study_year: 1, term: 1, academic_year: '2025-2026', semester: 1, marks: 98 }];
    case 'admin_bulk_marks':
      if (!p.p_apply) return { status: 'preview', subject: 'برمجة 1', total: 120, numeric: 118, changed: 110, sample: [{ mark_id: 1, before: '50', after: String(50 + p.p_delta) }, { mark_id: 2, before: '62', after: String(62 + p.p_delta) }] };
      return { status: 'ok', changed: 110 };
    case 'admin_departments':
      return [['اللغة العربية', 11919, 640, 410, 280], ['اللغة الانكليزية', 8259, 520, 400, 300], ['التاريخ', 4848, 90, 40, 30], ['الآثار', 953, 0, 0, 0]].map(([name, students, devices, push, active_7d], i) => ({ id: i + 1, name, faculty: 'كلية الآداب', students, devices, push, active_7d }));
    case 'admin_templates':
      return db.templates;
    case 'admin_template_save':
      db.templates.unshift({ id: 't' + Date.now(), name: p.p_name, type: p.p_type, title: p.p_title, body: p.p_body });
      persist();
      return { status: 'ok' };
    case 'admin_template_delete':
      db.templates = db.templates.filter((t) => t.id !== p.p_id);
      persist();
      return { status: 'ok' };
    case 'admin_update_scheduled': {
      const m = db.messages.find((x) => x.id === p.p_id);
      if (!m || m.released_at) throw Object.assign(new Error('لا يمكن تعديل هذه الرسالة (أُرسلت أو أُلغيت).'), { name: 'ApiError' });
      Object.assign(m, { type: p.p_type, title: p.p_title, body: p.p_body, dept_ids: p.p_dept_ids, years: p.p_years, students: p.p_students, push: p.p_push, expires_at: p.p_expires ? Date.parse(p.p_expires) : null, scheduled_at: Date.parse(p.p_scheduled) });
      persist();
      return { status: 'ok' };
    }
    case 'admin_me':
      return db.me;
    case 'admin_set_test_student':
      db.me.test_student = p.p_dept ? `${p.p_dept}:${p.p_uid}` : null;
      persist();
      return { status: 'ok', test_student: db.me.test_student };
    case 'admin_send_test':
      if (!db.me.test_student) throw Object.assign(new Error('حدّد رقمك الجامعي للتجربة أولاً من الإعدادات.'), { name: 'ApiError' });
      return { status: 'ok', recipients: 1 };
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
    case 'admin_audit':
      return db.audit.filter((a) => !p.p_before || a.id < p.p_before).slice(0, p.p_limit || 50);
    case 'admin_admins':
      return db.admins;
    case 'admin_admin_add':
      if (!/sara|admin|@/.test(p.p_email)) throw Object.assign(new Error('لا يوجد حساب بهذا البريد.'), { name: 'ApiError' });
      db.admins.push({ role: p.p_role || 'viewer', user_id: 'u' + Date.now(), email: p.p_email, note: p.p_note, created_at: Date.now(), last_sign_in_at: null, me: false });
      db.audit.unshift({ id: Date.now(), at: Date.now(), admin_email: 'admin@example.com', action: 'admin.add', target: p.p_email, detail: null });
      persist();
      return { status: 'ok' };
    case 'admin_admin_set_role': {
      const a = db.admins.find((x) => x.user_id === p.p_user_id);
      if (a) a.role = p.p_role;
      persist();
      return { status: 'ok' };
    }
    case 'admin_undo': {
      const r = db.audit.find((x) => x.id === p.p_id);
      if (!r || r.undone_at) throw Object.assign(new Error('تم التراجع عن هذا الإجراء سابقاً.'), { name: 'ApiError' });
      r.undone_at = Date.now();
      r.undoable = false;
      persist();
      return { status: 'ok' };
    }
    case 'admin_admin_remove': {
      const a = db.admins.find((x) => x.user_id === p.p_user_id);
      db.admins = db.admins.filter((x) => x.user_id !== p.p_user_id);
      db.audit.unshift({ id: Date.now(), at: Date.now(), admin_email: 'admin@example.com', action: 'admin.remove', target: a?.email, detail: null });
      persist();
      return { status: 'ok' };
    }
    case 'admin_students': {
      const q = String(p.p_q || '');
      return db.students.filter((s) => (!p.p_dept || s.dept === p.p_dept) && (/^\d+$/.test(q) ? String(s.uid).includes(q) : s.name.includes(q)));
    }
    case 'admin_student_get': {
      const st = db.students.find((x) => x.dept === p.p_dept && x.uid === p.p_uid);
      if (!st) throw Object.assign(new Error('لا يوجد طالب بهذا الرقم في هذا القسم.'), { name: 'ApiError' });
      db.marks ??= {};
      db.marks[st.uid] ??= [
        { mark_id: 1, subject: 'برمجة 1', study_year: 1, term: 1, academic_year: '2025-2026', semester: 1, theory: '45', practical: '35', total: '80', status: null },
        { mark_id: 2, subject: 'رياضيات', study_year: 1, term: 1, academic_year: '2025-2026', semester: 1, theory: '30', practical: null, total: '55', status: null },
        { mark_id: 3, subject: 'فيزياء', study_year: 1, term: 2, academic_year: '2025-2026', semester: 2, theory: null, practical: null, total: null, status: 'حجب' },
      ];
      return { dept: st.dept, uid: st.uid, name: st.name, dept_name: 'القسم', faculty: 'الكلية', banned: !!st.banned, ban_reason: st.ban_reason || null, banned_at: null, accounts: st.uid === 20231045 ? [{ email: 'ahmad@example.com', linked_at: Date.now() - 86400000 }] : [], marks: db.marks[st.uid] };
    }
    case 'admin_mark_update': {
      Object.values(db.marks || {}).flat().filter((m) => m.mark_id === p.p_mark_id).forEach((m) => Object.assign(m, { theory: p.p_theory || null, practical: p.p_practical || null, total: p.p_total || null, status: p.p_status || null }));
      db.audit.unshift({ id: Date.now(), at: Date.now(), admin_email: 'admin@example.com', undoable: true, action: 'mark.edit', target: '11:20231045', detail: { mark_id: p.p_mark_id, before: { total: '80' }, after: { total: p.p_total, status: p.p_status } } });
      persist();
      return { status: 'ok' };
    }
    case 'admin_student_update': {
      const st = db.students.find((x) => x.dept === p.p_dept && x.uid === p.p_uid);
      if (db.students.some((x) => x !== st && x.dept === p.p_new_dept && x.uid === p.p_new_uid)) throw Object.assign(new Error('يوجد طالب مسجّل بهذا الرقم في القسم المختار.'), { name: 'ApiError' });
      Object.assign(st, { name: p.p_name, dept: p.p_new_dept, uid: p.p_new_uid });
      persist();
      return { status: 'ok', dept: p.p_new_dept, uid: p.p_new_uid };
    }
    case 'admin_student_ban': {
      const st = db.students.find((x) => x.dept === p.p_dept && x.uid === p.p_uid);
      st.banned = !!p.p_banned; st.ban_reason = p.p_reason || null;
      if (p.p_banned) { st.devices = 0; st.push = 0; db.devices = []; }
      persist();
      return { status: 'ok', unbound: 1 };
    }
    case 'admin_send_test_mark':
      return { status: 'ok', devices: 1 };
    case 'admin_student_devices':
      return db.devices;
    case 'admin_unbind':
      db.devices = db.devices.filter((d) => d.id !== p.p_device);
      db.audit.unshift({ id: Date.now(), at: Date.now(), admin_email: 'admin@example.com', action: 'device.unbind', target: '11:20231045', detail: { device: p.p_device.slice(0, 6) } });
      persist();
      return { status: 'ok' };
    default:
      throw Object.assign(new Error('demo: unknown ' + name), { name: 'ApiError', missing: true });
  }
}
