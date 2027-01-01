import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import Sheet, { ConfirmSheet } from '../components/Sheet.jsx';
import { Badge, Empty, ErrorBox, Field, Hero, HeroBtn, Skeleton, useToast } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { deptName, useCatalog } from '../lib/catalog.js';
import { useRole } from '../lib/role.js';
import { fmtDate, toMs, useLoad } from '../lib/util.js';

const ST = { active: ['فعّال', 't-ok'], expired: ['منتهٍ', 'gray'], revoked: ['ملغى', 't-fail'] };
const NOTE = { no_account: 'لا يوجد حساب بهذا البريد، أو لم يوثّق بريده بعد.', bad_request: 'القيم غير صحيحة: عدد الأصدقاء من 0 إلى 99 والمدة من 1 إلى 3650 يوماً.', not_found: 'العنصر غير موجود.' };

export default function Subscriptions({ go }) {
  const [q, setQ] = useState('');
  const [applied, setApplied] = useState('');
  const st = useLoad(() => rpc('admin_subs', { p_q: applied.trim() || null, p_limit: 100, p_offset: 0 }), [applied]);
  const cat = useCatalog();
  const toast = useToast();
  const { isOwner } = useRole();
  const [grant, setGrant] = useState(null); // { email, max, days, note, cur } | null
  const [revoke, setRevoke] = useState(null);
  const [rem, setRem] = useState(null); // { sub, s }
  const [busy, setBusy] = useState(false);
  const [soon, setSoon] = useState(false);
  const all = st.data?.items || [];
  const isSoon = (s) => s.status === 'active' && toMs(s.expires_at) - Date.now() <= 7 * 86400000;
  const soonCount = all.filter(isSoon).length;
  const items = soon ? all.filter(isSoon) : all;

  const run = async (fn, okMsg, after) => {
    setBusy(true);
    try {
      const r = await fn();
      if (r?.status && r.status !== 'ok') { toast(NOTE[r.status] || 'تعذّر التنفيذ.', 'err'); return; }
      toast(typeof okMsg === 'function' ? okMsg(r) : okMsg);
      after?.();
      st.reload();
    } catch (e) { toast(errText(e), 'err'); } finally { setBusy(false); }
  };

  const openGrant = (s) => setGrant(s ? { email: s.email, max: String(s.friends_max ?? Math.max((s.max_students || 1) - 1, 0)), days: '90', note: s.note || '', cur: s } : { email: '', max: '2', days: '90', note: '', cur: null });
  const g = grant;
  const max = Number(g?.max), days = Number(g?.days);
  const valid = g && /^\S+@\S+\.\S+$/.test(g.email.trim()) && Number.isInteger(max) && max >= 0 && max <= 99 && Number.isInteger(days) && days >= 1 && days <= 3650;
  const shrink = g?.cur && g.cur.students.length > max;

  return (
    <div className="page has-fab">
      <Hero title="الاشتراكات" sub="حسابات تتابع أصدقاءها" back={() => go('/more')} actions={<HeroBtn icon="refresh" label="تحديث" onClick={st.reload} disabled={st.loading} spin={st.loading} />} />
      <form className="card" style={{ display: 'flex', gap: 8 }} onSubmit={(e) => { e.preventDefault(); setApplied(q); }}>
        <input className="inp grow" dir="ltr" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث بالبريد" />
        <button className="ghost" type="submit"><Icon name="eye" size={20} /></button>
      </form>
      {soonCount > 0 && <button className={soon ? 'primary' : 'ghost'} onClick={() => setSoon(!soon)}><Icon name="alert" size={20} />{soonCount} تنتهي خلال 7 أيام{soon ? ' (إظهار الكل)' : ''}</button>}
      {st.loading && !st.data && <Skeleton rows={3} h={100} />}
      {st.error && !st.data && <ErrorBox text={errText(st.error)} onRetry={st.reload} />}
      {st.data && !items.length && <Empty icon="user" title="لا اشتراكات">{applied ? 'لا نتائج لهذا البريد.' : 'أضف أول اشتراك بالزر أدناه.'}</Empty>}
      {items.map((s) => (
        <div className="card" key={s.id} style={{ display: 'grid', gap: 8 }}>
          <div className="msg-top" style={{ justifyContent: 'space-between' }}>
            <b dir="ltr" style={{ overflowWrap: 'anywhere' }}>{s.email}</b>
            <Badge cls={ST[s.status]?.[1]}>{ST[s.status]?.[0] || s.status}</Badge>
          </div>
          <div className="meta">
            <span>الأصدقاء {s.students.length} / {s.friends_max ?? Math.max((s.max_students || 1) - 1, 0)}</span>
            <span style={isSoon(s) ? { color: 'var(--danger, #b3261e)', fontWeight: 700 } : undefined}>ينتهي <bdi>{fmtDate(toMs(s.expires_at))}</bdi></span>
          </div>
          {s.note && <p className="field-h">{s.note}</p>}
          {s.students.map((t) => (
            <div className="mrow" key={`${t.department_id}:${t.university_id}`}>
              <div className="grow"><b>{t.name || 'طالب'}</b><div className="field-h"><bdi dir="ltr">{t.university_id}</bdi> · {deptName(cat.list, t.department_id)}</div></div>
              {isOwner && <button className="ghost danger" onClick={() => setRem({ sub: s, s: t })} aria-label="حذف الطالب"><Icon name="trash" size={18} /></button>}
            </div>
          ))}
          {isOwner && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="ghost grow" onClick={() => openGrant(s)}><Icon name="refresh" size={20} />تجديد / تعديل</button>
              {s.status !== 'revoked' && <button className="ghost danger grow" onClick={() => setRevoke(s)}><Icon name="trash" size={20} />إلغاء الاشتراك</button>}
            </div>
          )}
        </div>
      ))}
      {isOwner && <button className="fab" onClick={() => openGrant(null)}><Icon name="plus" size={22} />اشتراك جديد</button>}

      <Sheet open={!!g} onClose={() => setGrant(null)} title={g?.cur ? 'تجديد الاشتراك' : 'اشتراك جديد'} footer={<button className="primary" disabled={!valid || busy} onClick={() => run(() => rpc('admin_sub_grant', { p_email: g.email.trim(), p_max: max + 1, p_days: days, p_note: g.note.trim() || null }), (r) => `تم الحفظ. ينتهي ${fmtDate(toMs(r.expires_at))}.`, () => setGrant(null))}>{busy ? 'جارٍ الحفظ…' : 'حفظ'}</button>}>
        {g && (
          <div className="form">
            <Field label="بريد الحساب">
              <input className="inp" dir="ltr" type="email" value={g.email} disabled={!!g.cur} onChange={(e) => setGrant({ ...g, email: e.target.value })} placeholder="parent@example.com" />
            </Field>
            <Field label="عدد الأصدقاء المسموح (0–99)" hint="لا يشمل صاحب الحساب نفسه.">
              <input className="inp" dir="ltr" inputMode="numeric" value={g.max} onChange={(e) => setGrant({ ...g, max: e.target.value.replace(/\D/g, '') })} />
            </Field>
            <Field label="المدة بالأيام من الآن (1–3650)" hint={g.cur ? `ينتهي حالياً ${fmtDate(toMs(g.cur.expires_at))}. التجديد لا يضيف على المدة المتبقية: ينتهي بعد هذه المدة من الآن.` : 'يبدأ الاشتراك الآن.'}>
              <input className="inp" dir="ltr" inputMode="numeric" value={g.days} onChange={(e) => setGrant({ ...g, days: e.target.value.replace(/\D/g, '') })} />
            </Field>
            <Field label="ملاحظة (اختياري)">
              <input className="inp" value={g.note} maxLength={100} onChange={(e) => setGrant({ ...g, note: e.target.value })} placeholder="مثال: دفع نقدي" />
            </Field>
            {shrink && <p className="field-h" style={{ color: 'var(--danger, #b3261e)' }}>تنبيه: لدى الحساب {g.cur.students.length} أصدقاء مضافين، والعدد الجديد {max}. تقليل العدد لا يحذف أحداً منهم.</p>}
            {g.cur?.status === 'revoked' && <p className="field-h">الاشتراك ملغى، والتجديد يعيد تفعيله.</p>}
          </div>
        )}
      </Sheet>
      <ConfirmSheet open={!!revoke} title="إلغاء الاشتراك؟" confirmLabel="إلغاء الاشتراك" danger busy={busy} onConfirm={() => run(() => rpc('admin_sub_revoke', { p_id: revoke.id }), 'أُلغي الاشتراك.', () => setRevoke(null))} onClose={() => setRevoke(null)}>
        سيفقد <bdi dir="ltr">{revoke?.email}</bdi> متابعة الطلاب الإضافيين فوراً. يمكن تجديده لاحقاً.
      </ConfirmSheet>
      <ConfirmSheet open={!!rem} title="حذف الصديق من الاشتراك؟" confirmLabel="حذف" danger busy={busy} onConfirm={() => run(() => rpc('admin_sub_remove_student', { p_id: rem.sub.id, p_dept: rem.s.department_id, p_uid: rem.s.university_id }), 'حُذف الصديق من الاشتراك.', () => setRem(null))} onClose={() => setRem(null)}>
        سيُحذف {rem?.s.name || 'الطالب'} من أصدقاء <bdi dir="ltr">{rem?.sub.email}</bdi>.
      </ConfirmSheet>
    </div>
  );
}
