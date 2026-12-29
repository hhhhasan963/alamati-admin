import { Badge, Empty, ErrorBox, Hero, HeroBtn, Skeleton } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { fmtDateTime, fmtNum, toMs, useLoad } from '../lib/util.js';

const DOW = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);

function Cols({ data, labels, rtl }) {
  const max = Math.max(1, ...data);
  return (
    <div className="cols" style={rtl ? { direction: 'rtl' } : undefined} role="img" aria-label="توزيع الرسائل">
      {data.map((n, i) => (
        <div className="col" key={i} title={`${labels[i]}: ${n}`}>
          <span className="cn num">{n || ''}</span>
          <span className="cb" style={{ height: `${n ? Math.max(6, (n / max) * 100) : 0}%` }} />
          <span className="cl">{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}

export default function MsgStats({ go }) {
  const st = useLoad(() => rpc('admin_msg_stats'), []);
  const d = st.data;
  const t = d?.totals;
  const sentTotal = t ? t.ok + t.invalid + t.failed : 0;
  const hours = d?.by_hour || [];
  const best = hours.length ? hours.indexOf(Math.max(...hours)) : -1;
  return (
    <div className="page">
      <Hero title="إحصاءات الرسائل" sub="الوصول وأوقات الإرسال" back={() => go('/more')} actions={<HeroBtn icon="refresh" label="تحديث" onClick={st.reload} disabled={st.loading} spin={st.loading} />} />
      {st.loading && !d && <Skeleton rows={3} h={110} />}
      {st.error && !d && <ErrorBox text={errText(st.error)} onRetry={st.reload} />}
      {d && (
        <>
          <section className="card">
            <h2>آخر 30 يوماً</h2>
            {sentTotal === 0 ? <p className="field-h">لا توجد رسائل بإشعارات خلال هذه المدة.</p> : (
              <div className="sum">
                <div><span>رسائل بإشعارات</span><b className="num">{fmtNum(t.messages)}</b></div>
                <div><span>وصلت إلى FCM ({pct(t.ok, sentTotal)}%)</span><b className="num">{fmtNum(t.ok)}</b></div>
                <div><span>رمز غير صالح</span><b className="num">{fmtNum(t.invalid)}</b></div>
                <div><span>فشلت</span><b className="num">{fmtNum(t.failed)}</b></div>
              </div>
            )}
          </section>

          <section className="card">
            <h2>ساعات الإرسال (آخر 6 أشهر)</h2>
            <Cols data={hours} labels={hours.map((_, i) => String(i))} />
            {best >= 0 && Math.max(...hours) > 0 && <p className="field-h" style={{ marginTop: 8 }}>أكثر الساعات إرسالاً: <b className="num">{best}:00</b> بتوقيت دمشق.</p>}
          </section>

          <section className="card">
            <h2>أيام الأسبوع</h2>
            <Cols rtl data={d.by_dow || []} labels={DOW.map((x) => x.slice(0, 3))} />
          </section>

          <section className="card">
            <h2>آخر الرسائل ونسبة الوصول</h2>
            {!d.recent?.length && <Empty icon="mail" title="لا توجد رسائل" />}
            <div className="bars">
              {(d.recent || []).slice().reverse().map((m) => {
                const tot = m.ok + m.invalid + m.failed;
                return (
                  <div className="rrow" key={m.id}>
                    <div className="msg-top"><b className="ellip">{m.title}</b><Badge cls="gray"><bdi>{fmtDateTime(toMs(m.at))}</bdi></Badge></div>
                    <div className="bar"><span className="track"><span className="fill" style={{ width: `${tot ? Math.max(3, pct(m.ok, tot)) : 0}%` }} /></span><span className="n num">{tot ? `${pct(m.ok, tot)}%` : '—'}</span></div>
                    <div className="field-h">وصلت {fmtNum(m.ok)} · غير صالح {fmtNum(m.invalid)} · فشلت {fmtNum(m.failed)}</div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
