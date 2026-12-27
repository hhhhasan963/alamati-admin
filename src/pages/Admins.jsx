import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import Sheet, { ConfirmSheet } from '../components/Sheet.jsx';
import { Badge, Empty, ErrorBox, Field, Hero, HeroBtn, Skeleton, useToast } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { fmtDateTime, toMs, useLoad } from '../lib/util.js';

export default function Admins({ go }) {
  const list = useLoad(() => rpc('admin_admins'), []);
  const toast = useToast();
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
      await rpc('admin_admin_add', { p_email: e, p_note: note.trim() || null });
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
            {a.me && <Badge cls="t-ex">أنت</Badge>}
          </div>
          {a.note && <p className="field-h">{a.note}</p>}
          <div className="meta">
            <span>أُضيف <bdi>{fmtDateTime(toMs(a.created_at))}</bdi></span>
            <span>آخر دخول <bdi>{fmtDateTime(toMs(a.last_sign_in_at))}</bdi></span>
          </div>
          {!a.me && <button className="ghost danger" onClick={() => setRm(a)}><Icon name="trash" size={20} />إزالة من المشرفين</button>}
        </div>
      ))}
      <button className="fab" onClick={() => { setErr(''); setAdd(true); }}><Icon name="plus" size={22} />مشرف جديد</button>

      <Sheet open={add} onClose={() => setAdd(false)} title="مشرف جديد" footer={<button className="primary" onClick={submit} disabled={busy}>{busy ? 'جارٍ الإضافة…' : 'إضافة'}</button>}>
        <div className="form">
          <Field label="البريد الإلكتروني" error={err}>
            <input className="inp" dir="ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="off" />
          </Field>
          <Field label="ملاحظة (اختياري)">
            <input className="inp" value={note} maxLength={60} onChange={(e) => setNote(e.target.value)} placeholder="مثال: مشرف الامتحانات" />
          </Field>
          <p className="field-h">يجب أن يكون للشخص حساب مسبقاً: أنشئه من Supabase ثم Authentication ثم Users ثم Add user (مع Auto Confirm)، وبعدها أضِف بريده هنا.</p>
        </div>
      </Sheet>
      <ConfirmSheet open={!!rm} title="إزالة المشرف؟" confirmLabel="إزالة" danger busy={busy} onConfirm={remove} onClose={() => setRm(null)}>
        سيفقد <bdi dir="ltr">{rm?.email}</bdi> الوصول إلى اللوحة فوراً. لا يُحذف حسابه.
      </ConfirmSheet>
    </div>
  );
}
