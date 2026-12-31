import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import { ConfirmSheet } from '../components/Sheet.jsx';
import { Badge, Empty, ErrorBox, Field, Hero, HeroBtn, Skeleton, useToast } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { useRole } from '../lib/role.js';
import { fmtDateTime, toMs, useLoad } from '../lib/util.js';

export default function Deletions({ go }) {
  const st = useLoad(() => rpc('admin_deletion_requests'), []);
  const toast = useToast();
  const { isOwner } = useRole();
  const [ask, setAsk] = useState(null);
  const [del, setDel] = useState(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const items = st.data?.items || [];
  const open = items.filter((r) => !r.handled_at);
  const done = items.filter((r) => r.handled_at);

  const mark = async () => {
    setBusy(true);
    try {
      const r = await rpc('admin_deletion_done', { p_id: ask.id });
      if (r?.status && r.status !== 'ok') toast('الطلب غير موجود أو عولج سابقاً.', 'err');
      else toast('عُلّم الطلب كمُعالَج.');
      setAsk(null);
      st.reload();
    } catch (e) { toast(errText(e), 'err'); setAsk(null); } finally { setBusy(false); }
  };

  const hardDelete = async () => {
    setBusy(true);
    try {
      const r = await rpc('admin_account_delete', { p_request_id: del.id, p_confirm_email: typed.trim() });
      const msg = { email_mismatch: 'البريد المكتوب لا يطابق بريد الطلب.', is_admin: 'هذا الحساب مشرف، لا يُحذف من هنا.', already_handled: 'الطلب عولج سابقاً.', not_found: 'الطلب غير موجود.' }[r?.status];
      if (msg) toast(msg, 'err');
      else { toast(r?.had_account ? 'حُذف الحساب نهائياً وعُلّم الطلب.' : 'الحساب غير موجود أصلاً؛ عُلّم الطلب.'); setDel(null); setTyped(''); st.reload(); }
    } catch (e) { toast(errText(e), 'err'); } finally { setBusy(false); }
  };

  const row = (r, isOpen) => (
    <div className="card" key={r.id} style={{ display: 'grid', gap: 8, ...(isOpen ? { borderColor: 'var(--danger, #b3261e)' } : {}) }}>
      <div className="msg-top" style={{ justifyContent: 'space-between' }}>
        <b dir="ltr" style={{ overflowWrap: 'anywhere' }}>{r.email || r.user_id}</b>
        <Badge cls={isOpen ? 't-fail' : 't-ok'}>{isOpen ? 'بانتظار المعالجة' : 'عولج'}</Badge>
      </div>
      <p className="field-h">طُلب <bdi>{fmtDateTime(toMs(r.created_at))}</bdi>{r.handled_at && <> · عولج <bdi>{fmtDateTime(toMs(r.handled_at))}</bdi></>}</p>
      {isOpen && isOwner && (
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="ghost danger grow" onClick={() => { setTyped(''); setDel(r); }}><Icon name="trash" size={20} />حذف الحساب نهائياً</button>
          <button className="ghost grow" onClick={() => setAsk(r)}><Icon name="check" size={20} />تعليم فقط</button>
        </div>
      )}
    </div>
  );

  return (
    <div className="page">
      <Hero title="طلبات حذف الحساب" sub="يحذف المالك الحساب نهائياً من هنا" back={() => go('/more')} actions={<HeroBtn icon="refresh" label="تحديث" onClick={st.reload} disabled={st.loading} spin={st.loading} />} />
      <p className="field-h">«حذف الحساب نهائياً» يحذف الحساب وارتباطاته واشتراكه ويعلّم الطلب. «تعليم فقط» لا يحذف شيئاً، يسجّل أنك عالجته يدوياً.</p>
      {st.loading && !st.data && <Skeleton rows={2} h={90} />}
      {st.error && !st.data && <ErrorBox text={errText(st.error)} onRetry={st.reload} />}
      {st.data && !items.length && <Empty icon="user" title="لا طلبات حذف" />}
      {open.map((r) => row(r, true))}
      {done.length > 0 && <h2 className="sec">المعالَجة</h2>}
      {done.map((r) => row(r, false))}
      <ConfirmSheet open={!!del} title="حذف الحساب نهائياً؟" confirmLabel="حذف نهائي" danger busy={busy} disabled={typed.trim().toLowerCase() !== (del?.email || '').toLowerCase()} onConfirm={hardDelete} onClose={() => setDel(null)}>
        سيُحذف حساب <bdi dir="ltr">{del?.email}</bdi> نهائياً مع ربطه بالطلاب واشتراكه، ولا يمكن التراجع. بيانات الأجهزة المربوطة بالطلاب أنفسهم لا تُحذف.
        <Field label="اكتب البريد للتأكيد"><input className="inp" dir="ltr" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={del?.email} /></Field>
      </ConfirmSheet>
      <ConfirmSheet open={!!ask} title="تعليم الطلب كمُعالَج؟" confirmLabel="تأكيد" busy={busy} onConfirm={mark} onClose={() => setAsk(null)}>
        تأكد أنك حذفت حساب <bdi dir="ltr">{ask?.email}</bdi> وبياناته فعلاً. لا يمكن التراجع عن التعليم.
      </ConfirmSheet>
    </div>
  );
}
