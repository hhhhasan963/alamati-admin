import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import Sheet, { ConfirmSheet } from '../components/Sheet.jsx';
import { Badge, Empty, ErrorBox, Field, Hero, HeroBtn, Skeleton, Switch, useToast } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { fmtDate, toMs, useLoad } from '../lib/util.js';

// نفس صيغة التطبيق: V<major>.<minor> ↔ major*1000 + minor
const nameOf = (code) => `V${Math.floor(code / 1000)}.${String(code % 1000).padStart(2, '0')}`;
const isHttps = (u) => /^https:\/\/\S+$/i.test(u.trim());

const emptyForm = (next) => ({ isNew: true, code: next || '', name: next ? nameOf(next) : '', autoName: true, allowed: true, mandatory: false, notes: '', links: [{ n: '', u: '' }] });

export default function Versions() {
  const list = useLoad(() => rpc('admin_versions'), []);
  const items = list.data || [];
  const latest = items.reduce((m, v) => (v.allowed !== false && v.code > m ? v.code : m), 0);
  const [form, setForm] = useState(null);

  return (
    <div className="page has-fab">
      <Hero title="الإصدارات" sub="إدارة تحديثات التطبيق وحظر النسخ القديمة" actions={<HeroBtn icon="refresh" label="تحديث" onClick={list.reload} disabled={list.loading} spin={list.loading} />} />

      <div className="notice t-ok">
        <Icon name="alert" size={20} />
        <span>أي إصدار تعطّله أو تجعله إجبارياً يُمنع مستخدموه من استعمال التطبيق حتى يحدّثوا. تأكد من عمل رابط التنزيل قبل ذلك.</span>
      </div>

      {list.loading && !list.data && <Skeleton rows={3} h={84} />}
      {list.error && !list.data && <ErrorBox text={list.error.missing ? 'الدالة admin_versions غير مثبّتة على الخادم بعد. نفّذ server/admin.sql وطابق أعمدة جدول الإصدارات.' : errText(list.error)} onRetry={list.reload} />}
      {list.data && items.length === 0 && <Empty icon="phone" title="لا توجد إصدارات">أضف أول إصدار بزر «إصدار جديد».</Empty>}

      {items.map((v) => {
        const linkCount = Object.keys(v.links || {}).length;
        return (
          <button key={v.code} className="vrow" onClick={() => setForm({ isNew: false, code: v.code, name: v.name, autoName: false, allowed: v.allowed !== false, mandatory: !!v.mandatory, notes: v.notes || '', links: Object.entries(v.links || {}).map(([n, u]) => ({ n, u })).concat(linkCount ? [] : [{ n: '', u: '' }]) })}>
            <div className="grow">
              <div className="vn"><bdi dir="ltr">{v.name}</bdi> <span style={{ color: 'var(--muted)', fontWeight: 700, fontSize: '.82rem' }}>(<bdi>{v.code}</bdi>)</span></div>
              <div className="vs">
                {v.code === latest && <Badge cls="t-ex">الأحدث</Badge>}
                {v.mandatory && <Badge cls="t-ok">إجباري</Badge>}
                {v.allowed === false && <Badge cls="t-fail">محظور</Badge>}
                {linkCount > 0 && <Badge cls="gray"><Icon name="link" size={13} />{linkCount} رابط</Badge>}
              </div>
              <div className="sub">{v.notes ? v.notes.split('\n')[0] : fmtDate(toMs(v.created_at))}</div>
            </div>
            <span className="arrow"><Icon name="chev" size={20} /></span>
          </button>
        );
      })}

      <button className="fab" onClick={() => setForm(emptyForm(latest + 1))}><Icon name="plus" size={22} />إصدار جديد</button>

      <Editor form={form} onClose={() => setForm(null)} existing={items} latest={latest} onSaved={() => { setForm(null); list.reload(); }} />
    </div>
  );
}

function Editor({ form, onClose, existing, latest, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState(null);
  const [errs, setErrs] = useState({});
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setF(form);
    setErrs({});
    setConfirm(false);
  }, [form]);

  if (!f) return null;
  const set = (patch) => setF((s) => ({ ...s, ...patch }));
  const setCode = (v) => {
    const n = v.replace(/\D/g, '');
    set({ code: n, ...(f.autoName && n ? { name: nameOf(Number(n)) } : {}) });
  };
  const setLink = (i, patch) => set({ links: f.links.map((l, j) => (j === i ? { ...l, ...patch } : l)) });

  const validate = () => {
    const e = {};
    const code = Number(f.code);
    if (!Number.isInteger(code) || code < 1 || code > 99999) e.code = 'رقم الإصدار غير صالح.';
    else if (f.isNew && existing.some((v) => v.code === code)) e.code = 'هذا الرقم موجود مسبقاً.';
    if (!f.name.trim()) e.name = 'اكتب اسم الإصدار.';
    const used = f.links.filter((l) => l.n.trim() || l.u.trim());
    const bad = used.find((l) => !l.n.trim() || !isHttps(l.u));
    if (bad) e.links = 'كل رابط يحتاج اسماً وعنواناً يبدأ بـ https://';
    if (new Set(used.map((l) => l.n.trim())).size !== used.length) e.links = 'أسماء الروابط يجب ألا تتكرر.';
    setErrs(e);
    return !Object.keys(e).length;
  };

  const risky = !f.allowed || f.mandatory;
  const save = async () => {
    setBusy(true);
    try {
      const links = Object.fromEntries(f.links.filter((l) => l.n.trim() && l.u.trim()).map((l) => [l.n.trim(), l.u.trim()]));
      await rpc('admin_version_save', { p_code: Number(f.code), p_name: f.name.trim(), p_allowed: f.allowed, p_mandatory: f.mandatory, p_links: links, p_notes: f.notes.trim() });
      toast('تم حفظ الإصدار.');
      onSaved();
    } catch (e) {
      toast(errText(e), 'err');
    } finally {
      setBusy(false);
    }
  };
  const submit = () => {
    if (!validate()) return;
    if (risky) setConfirm(true);
    else save();
  };

  return (
    <>
      <Sheet open onClose={onClose} title={f.isNew ? 'إصدار جديد' : `الإصدار ${f.name}`} tall footer={
        <button className="primary" onClick={submit} disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ'}</button>
      }>
        <div className="form">
          <div className="row2">
            <Field label="رقم الإصدار (versionCode)" error={errs.code} hint={f.isNew && latest ? `الأحدث الآن: ${latest}` : undefined}>
              <input className="inp" dir="ltr" inputMode="numeric" value={f.code} readOnly={!f.isNew} onChange={(e) => setCode(e.target.value)} data-autofocus />
            </Field>
            <Field label="الاسم" error={errs.name}>
              <input className="inp" dir="ltr" value={f.name} onChange={(e) => set({ name: e.target.value, autoName: false })} />
            </Field>
          </div>

          <div className="setrow">
            <div><b>مسموح</b><small>عند إيقافه يُمنع مستخدمو هذا الإصدار حتى يحدّثوا.</small></div>
            <Switch checked={f.allowed} onChange={(allowed) => set({ allowed })} label="مسموح" />
          </div>
          <div className="setrow">
            <div><b>تحديث إجباري</b><small>يمنع كل من لديه نسخة أقدم من هذا الإصدار.</small></div>
            <Switch checked={f.mandatory} onChange={(mandatory) => set({ mandatory })} label="تحديث إجباري" />
          </div>

          <Field label="ملاحظات الإصدار" hint="تظهر للمستخدم في نافذة التحديث. نص عادي.">
            <textarea className="inp" value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder={'ما الجديد:\n- ...'} />
          </Field>

          <Field label="روابط التنزيل" error={errs.links} hint="https فقط. يُنصح بكتابة بصمة SHA-256 للملف في الملاحظات.">
            <div className="form" style={{ gap: 10 }}>
              {f.links.map((l, i) => (
                <div className="linkrow" key={i}>
                  <div className="col">
                    <input className="inp" value={l.n} onChange={(e) => setLink(i, { n: e.target.value })} placeholder="اسم الرابط: تنزيل مباشر" />
                    <input className="inp" dir="ltr" inputMode="url" value={l.u} onChange={(e) => setLink(i, { u: e.target.value })} placeholder="https://" />
                  </div>
                  <button type="button" className="iconbtn" onClick={() => set({ links: f.links.filter((_, j) => j !== i) })} aria-label="حذف الرابط"><Icon name="trash" size={18} /></button>
                </div>
              ))}
              <button type="button" className="ghost sm" onClick={() => set({ links: [...f.links, { n: '', u: '' }] })}><Icon name="plus" size={18} />إضافة رابط</button>
            </div>
          </Field>

        </div>
      </Sheet>

      <ConfirmSheet open={confirm} title="تأكيد الحفظ" confirmLabel="حفظ وتطبيق" danger busy={busy} onConfirm={save} onClose={() => setConfirm(false)}>
        {!f.allowed && <p>سيُمنع مستخدمو <b>{f.name}</b> من استعمال التطبيق حتى يحدّثوا.</p>}
        {f.mandatory && <p>سيُمنع كل من لديه نسخة أقدم من <b>{f.name}</b> حتى يحدّث.</p>}
        {!Object.values(f.links).some((l) => l.u.trim()) && <p className="field-e">تنبيه: لا يوجد أي رابط تنزيل، وسيعلق المحظورون بلا طريقة للتحديث.</p>}
      </ConfirmSheet>
    </>
  );
}
