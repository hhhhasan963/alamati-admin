import Icon from '../components/Icon.jsx';
import { ErrorBox, Hero, HeroBtn, Skeleton } from '../components/ui.jsx';
import { errText, getSession, rpc } from '../lib/api.js';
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
  const d = st.data;
  const versions = Array.isArray(d?.versions) ? d.versions : [];
  const max = Math.max(1, ...versions.map((v) => v.count || 0));
  const opens = Array.isArray(d?.opens) ? d.opens : [];
  const omax = Math.max(1, ...opens.map((v) => v.count || 0));

  return (
    <div className="page">
      <Hero home title="لوحة التحكم" sub={getSession()?.email} actions={<HeroBtn icon="refresh" label="تحديث" onClick={st.reload} disabled={st.loading} spin={st.loading} />} />

      <div className="quick">
        <button className="qbtn" onClick={() => go('/messages')}><span className="ico"><Icon name="send" /></span>الرسائل</button>
        <button className="qbtn" onClick={() => go('/versions')}><span className="ico"><Icon name="tag" /></span>الإصدارات</button>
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
              <p className="field-h" style={{ marginTop: 10 }}>يُسجَّل إصدار الجهاز عندما يجلب التطبيق علاماته أو يفعّل الإشعارات، لذا قد تبقى أجهزة «غير معروف» حتى يحدث ذلك.</p>
            </section>
          )}
          {opens.length > 0 && (
            <section className="card">
              <h2>فتحات التطبيق آخر 7 أيام</h2>
              <div className="bars">
                {opens.map((v) => (
                  <div className="bar" key={v.name}>
                    <bdi dir="ltr">{v.name}</bdi>
                    <span className="track"><span className="fill" style={{ width: `${Math.max(3, ((v.count || 0) / omax) * 100)}%` }} /></span>
                    <span className="n num">{fmtNum(v.count)}</span>
                  </div>
                ))}
              </div>
              <p className="field-h" style={{ marginTop: 10 }}>عدد مرات فتح التطبيق لكل إصدار (وليس عدد الأجهزة). يبدأ العدّ من تفعيله ولا يشمل ما قبله.</p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
