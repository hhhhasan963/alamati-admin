import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import Sheet, { ConfirmSheet } from '../components/Sheet.jsx';
import { Badge, Empty, ErrorBox, Field, Hero, HeroBtn, Skeleton, useToast } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { ROLES, ROLE_HINT, useRole } from '../lib/role.js';
import { fmtDateTime, toMs, useLoad } from '../lib/util.js';

export default function Admins({ go }) {
  const list = useLoad(() => rpc('admin_admins'), []);
  const toast = useToast();
  const { isOwner } = useRole();
  const [role, setRole] = useState('viewer');
  const [chg, setChg] = useState(null);
  const [add, setAdd] = useState(false);
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [rm, setRm] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const e = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(e)) return setErr('اكتب بريداً صحيحاً.');
    setBusy(true);
    setErr('');
    try {
      await rpc('admin_admin_add', { p_email: e, p_note: note.trim() || null, p_role: role });
      toast('أُضيف المشرف.');
      setAdd(false);
      setEmail('');
      setNote('');
      list.reload();
    } catch (x) {
      setErr(errText(x));
    } finally {
      setBusy(false);
    }
  };

  const changeRole = async (r) => {
    setBusy(true);
    try {
      await rpc('admin_admin_set_role', { p_user_id: chg.user_id, p_role: r });
      toast('تغيّر الدور.');
      setChg(null);
      list.reload();
    } catch (x) {
      toast(errText(x), 'err');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await rpc('admin_admin_remove', { p_user_id: rm.user_id });
      toast('أُزيل المشرف.');
      setRm(null);
      list.reload();
    } catch (x) {
      toast(errText(x), 'err');
      setRm(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page has-fab">
      <Hero title="المشرفون" sub="من يستطيع الدخول إلى اللوحة" back={() => go('/more')} actions={<HeroBtn icon="refresh" label="تحديث" onClick={list.reload} disabled={list.loading} spin={list.loading} />} />
      {list.loading && !list.data && <Skeleton rows={2} h={80} />}
      {list.error && !list.data && <ErrorBox text={list.error.missing ? 'الدالة admin_admins غير مثبّتة بعد.' : errText(list.error)} onRetry={list.reload} />}
      {list.data?.length === 0 && <Empty icon="user" title="لا مشرفين" />}
      {(list.data || []).map((a) => (
        <div className="card" key={a.user_id} style={{ display: 'grid', gap: 8 }}>
          <div className="msg-top" style={{ justifyContent: 'space-between' }}>
            <b dir="ltr" style={{ overflowWrap: 'anywhere' }}>{a.email}</b>
            <span style={{ display: 'flex', gap: 6 }}><Badge cls={a.role === 'owner' ? 't-ok' : 'gray'}>{ROLES[a.role] || 'مالك'}</Badge>{a.me && <Badge cls="t-ex">أنت</Badge>}</span>
          </div>
          {a.note && <p className="field-h">{a.note}</p>}
          <div className="meta">
            <span>أُضيف <bdi>{fmtDateTime(toMs(a.created_at))}</bdi></span>
            <span>آخر دخول <bdi>{fmtDateTime(toMs(a.last_sign_in_at))}</bdi></span>
          </div>
          {isOwner && <button className="ghost" onClick={() => setChg(a)}><Icon name="edit" size={20} />تغيير الدور</button>}
          {isOwner && !a.me && <button className="ghost danger" onClick={() => setRm(a)}><Icon name="trash" size={20} />إزالة من المشرفين</button>}
        </div>
      ))}
      {isOwner && <button className="fab" onClick={() => { setErr(''); setAdd(true); }}><Icon name="plus" size={22} />مشرف جديد</button>}

      <Sheet open={add} onClose={() => setAdd(false)} title="مشرف جديد" footer={<button className="primary" onClick={submit} disabled={busy}>{busy ? 'جارٍ الإضافة…' : 'إضافة'}</button>}>
        <div className="form">
          <Field label="البريد الإلكتروني" error={err}>
            <input className="inp" dir="ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="off" />
          </Field>
          <Field label="الدور">
            <RolePick value={role} onChange={setRole} />
          </Field>
          <Field label="ملاحظة (اختياري)">
            <input className="inp" value={note} maxLength={60} onChange={(e) => setNote(e.target.value)} placeholder="مثال: مشرف الامتحانات" />
          </Field>
          <p className="field-h">يجب أن يكون للشخص حساب مسبقاً: أنشئه من Supabase ثم Authentication ثم Users ثم Add user (مع Auto Confirm)، وبعدها أضِف بريده هنا.</p>
        </div>
      </Sheet>
      <Sheet open={!!chg} onClose={() => setChg(null)} title="تغيير الدور">
        <div className="form">
          <p className="field-h" dir="ltr" style={{ textAlign: 'start' }}>{chg?.email}</p>
          {Object.keys(ROLES).map((r) => (
            <button key={r} className="ghost" disabled={busy || chg?.role === r} onClick={() => changeRole(r)}>
              {ROLES[r]}{chg?.role === r ? ' (الحالي)' : ''} — {ROLE_HINT[r]}
            </button>
          ))}
        </div>
      </Sheet>
      <ConfirmSheet open={!!rm} title="إزالة المشرف؟" confirmLabel="إزالة" danger busy={busy} onConfirm={remove} onClose={() => setRm(null)}>
        سيفقد <bdi dir="ltr">{rm?.email}</bdi> الوصول إلى اللوحة فوراً. لا يُحذف حسابه.
      </ConfirmSheet>
    </div>
  );
}

function RolePick({ value, onChange }) {
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {Object.keys(ROLES).map((r) => (
        <button key={r} type="button" className={value === r ? 'primary' : 'ghost'} onClick={() => onChange(r)}>{ROLES[r]}</button>
      ))}
      <p className="field-h">{ROLE_HINT[value]}</p>
    </div>
  );
}
