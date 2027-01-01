import Icon from '../components/Icon.jsx';
import { ErrorBox, Hero, HeroBtn, Skeleton } from '../components/ui.jsx';
import { errText, getSession, rpc } from '../lib/api.js';
import { usePins } from '../lib/pins.js';
import { ITEMS } from '../lib/sections.js';
import { fmtNum, useLoad } from '../lib/util.js';

const STATS = [
  ['bound_devices', 'الأجهزة المرتبطة', 'phone', 't-vg'],
  ['push_devices', 'أجهزة الإشعارات', 'bell', 't-ex'],
  ['active_7d', 'نشطة آخر 7 أيام', 'users', 't-ok'],
  ['messages_7d', 'رسائل آخر 7 أيام', 'mail', 't-ok'],
  ['scheduled', 'رسائل مجدولة', 'send', 't-ex'],
  ['latest_version', 'آخر إصدار', 'tag', 't-gd'],
];

export default function Dashboard({ go }) {
  const st = useLoad(() => rpc('admin_stats'), []);
  const pinned = usePins().map((p) => ITEMS.find(([x]) => x === p)).filter(Boolean);
  const del = useLoad(() => rpc('admin_deletion_requests').catch(() => null), []);
  const pendingDel = (del.data?.items || []).filter((r) => !r.handled_at).length;
  const d = st.data;
  const versions = Array.isArray(d?.versions) ? d.versions : [];
  const max = Math.max(1, ...versions.map((v) => v.count || 0));

  return (
    <div className="page">
      <Hero home title="لوحة التحكم" sub={getSession()?.email} actions={<HeroBtn icon="refresh" label="تحديث" onClick={st.reload} disabled={st.loading} spin={st.loading} />} />

      {pendingDel > 0 && (
        <button className="card" onClick={() => go('/deletions')} style={{ textAlign: 'start', borderColor: 'var(--danger, #b3261e)', display: 'flex', gap: 10, alignItems: 'center' }}>
          <Icon name="alert" /><span><b>{pendingDel} طلب حذف حساب بانتظار المعالجة</b><br /><small>اضغط للمراجعة</small></span>
        </button>
      )}
      <div className="quick">
        <button className="qbtn" onClick={() => go('/messages')}><span className="ico"><Icon name="send" /></span>الرسائل</button>
        <button className="qbtn" onClick={() => go('/versions')}><span className="ico"><Icon name="tag" /></span>الإصدارات</button>
        {pinned.map(([p, t, , icon]) => <button key={p} className="qbtn" onClick={() => go(p)}><span className="ico"><Icon name={icon} /></span>{t}</button>)}
      </div>

      {st.loading && !d && <Skeleton rows={2} h={96} />}
      {st.error && !d && (
        <ErrorBox text={st.error.missing ? 'الإحصاءات غير متاحة بعد (الدالة admin_stats غير مثبّتة). بقية اللوحة تعمل.' : errText(st.error)} onRetry={st.reload} />
      )}

      {d && (
        <>
          <div className="stats">
            {STATS.filter(([k]) => d[k] !== undefined).map(([k, label, icon, cls]) => (
              <div key={k} className={`stat ${cls}`}>
                <span className="ico"><Icon name={icon} size={20} /></span>
                <b className="num">{typeof d[k] === 'number' ? fmtNum(d[k]) : d[k] ?? '—'}</b>
                <span className="l">{label}</span>
              </div>
            ))}
          </div>
          {versions.length > 0 && (
            <section className="card">
              <h2>الإصدارات المستعملة (أجهزة)</h2>
              <div className="bars">
                {versions.map((v) => (
                  <div className="bar" key={v.name}>
                    <bdi dir="ltr">{v.name}</bdi>
                    <span className="track"><span className="fill" style={{ width: `${Math.max(3, ((v.count || 0) / max) * 100)}%` }} /></span>
                    <span className="n num">{fmtNum(v.count)}</span>
                  </div>
                ))}
              </div>
              <p className="field-h" style={{ marginTop: 10 }}>يُسجَّل إصدار كل جهاز عند ربطه أو جلب علاماته أو تفعيل إشعاراته، وبشكل دقيق عند فتح التطبيق بعد أن يضيف المطوّر نبضة الفتح. حتى ذلك الحين قد يظهر «غير معروف».</p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
