import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import { ConfirmSheet } from '../components/Sheet.jsx';
import { Badge, Empty, ErrorBox, Hero, HeroBtn, Skeleton, useToast } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { deptName, useCatalog } from '../lib/catalog.js';
import { useRole } from '../lib/role.js';
import { fmtDateTime, toMs, useLoad } from '../lib/util.js';

const key = (r) => `${r.dept}:${r.uid}`;

export default function Banned({ go }) {
  const st = useLoad(() => rpc('admin_banned_list'), []);
  const cat = useCatalog();
  const toast = useToast();
  const { isOwner } = useRole();
  const [sel, setSel] = useState({});
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const rows = st.data || [];
  const picked = rows.filter((r) => sel[key(r)]);

  const unban = async () => {
    setBusy(true);
    let ok = 0;
    for (const r of picked) {
      try {
        await rpc('admin_student_ban', { p_dept: r.dept, p_uid: r.uid, p_banned: false, p_reason: null });
        ok += 1;
      } catch (e) {
        toast(errText(e), 'err');
        break;
      }
    }
    setBusy(false);
    setAsk(false);
    setSel({});
    if (ok) toast(`رُفع الحظر عن ${ok} طالب.`);
    st.reload();
  };

  return (
    <div className="page">
      <Hero title="المحظورون" sub="الطلاب المحظورون وأسباب الحظر" back={() => go('/more')} actions={<HeroBtn icon="refresh" label="تحديث" onClick={st.reload} disabled={st.loading} spin={st.loading} />} />
      {st.loading && !st.data && <Skeleton rows={3} h={80} />}
      {st.error && !st.data && <ErrorBox text={errText(st.error)} onRetry={st.reload} />}
      {st.data && !rows.length && <Empty icon="user" title="لا طلاب محظورون" />}
      {rows.map((r) => (
        <label className="card" key={key(r)} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          {isOwner && <input type="checkbox" checked={!!sel[key(r)]} onChange={(e) => setSel((s) => ({ ...s, [key(r)]: e.target.checked }))} style={{ width: 22, height: 22, marginTop: 4 }} />}
          <div className="grow" style={{ display: 'grid', gap: 4 }}>
            <b>{r.name}</b>
            <div className="meta"><span dir="ltr">{r.uid}</span><span>{deptName(cat.list, r.dept)}</span></div>
            {r.reason && <p className="field-h">السبب: {r.reason}</p>}
            <Badge cls="t-fail">محظور <bdi>{fmtDateTime(toMs(r.banned_at))}</bdi></Badge>
          </div>
        </label>
      ))}
      {isOwner && picked.length > 0 && (
        <button className="fab" onClick={() => setAsk(true)}><Icon name="user" size={22} />رفع الحظر عن {picked.length}</button>
      )}
      <ConfirmSheet open={ask} title="رفع الحظر؟" confirmLabel="رفع الحظر" busy={busy} onConfirm={unban} onClose={() => setAsk(false)}>
        سيُرفع الحظر عن {picked.length} طالب، وسيحتاجون إلى ربط أجهزتهم من جديد.
      </ConfirmSheet>
    </div>
  );
}
