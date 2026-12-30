import { useState } from 'react';
import Icon from '../components/Icon.jsx';
import { ConfirmSheet } from '../components/Sheet.jsx';
import { Badge, Empty, ErrorBox, Field, Hero, HeroBtn, Skeleton, useToast } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { useRole } from '../lib/role.js';
import { fmtDateTime, toMs, useLoad } from '../lib/util.js';

const KIND = { captcha_required: 'طلب تحقق', blocked_version: 'إصدار محظور', blocked_device: 'جهاز محظور' };

export default function Devices({ go }) {
  const [days, setDays] = useState(7);
  const st = useLoad(() => rpc('admin_abuse_devices', { p_days: days }), [days]);
  const toast = useToast();
  const { isOwner } = useRole();
  const [dev, setDev] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      await rpc('admin_device_block', { p_device_hash: dev.device_hash, p_blocked: !dev.blocked, p_reason: reason });
      toast(dev.blocked ? 'رُفع حظر الجهاز.' : 'حُظر الجهاز وفُصل عن الطالب.');
      setDev(null);
      setReason('');
      st.reload();
    } catch (e) {
      toast(errText(e), 'err');
    } finally { setBusy(false); }
  };

  return (
    <div className="page">
      <Hero title="الأجهزة المشبوهة" sub="أجهزة كثرت محاولاتها أو أحداثها الأمنية" back={() => go('/more')} actions={<HeroBtn icon="refresh" label="تحديث" onClick={st.reload} disabled={st.loading} spin={st.loading} />} />
      <div style={{ display: 'flex', gap: 8 }}>
        {[1, 7, 30].map((d) => <button key={d} className={days === d ? 'primary' : 'ghost'} onClick={() => setDays(d)}>{d === 1 ? 'اليوم' : `${d} يوماً`}</button>)}
      </div>
      {st.loading && !st.data && <Skeleton rows={3} h={100} />}
      {st.error && !st.data && <ErrorBox text={errText(st.error)} onRetry={st.reload} />}
      {st.data && !st.data.length && <Empty icon="phone" title="لا أجهزة مشبوهة">لا أحداث أمنية في هذه الفترة.</Empty>}
      {(st.data || []).map((d) => (
        <div className="card" key={d.device_hash} style={{ display: 'grid', gap: 8 }}>
          <div className="msg-top" style={{ justifyContent: 'space-between' }}>
            <b dir="ltr">{d.device_hash.slice(0, 12)}</b>
            {d.blocked && <Badge cls="t-fail">محظور</Badge>}
          </div>
          <div className="meta">
            <span>محاولات {d.attempts}</span>
            <span>أحداث {d.events}</span>
            <span>عناوين IP {d.ips}</span>
          </div>
          {Object.keys(d.kinds || {}).length > 0 && <div className="meta">{Object.entries(d.kinds).map(([k, c]) => <span key={k}>{KIND[k] || k}: {c}</span>)}</div>}
          {d.bound && <p className="field-h">مرتبط بالطالب {d.bound.name || ''} <bdi dir="ltr">{d.bound.uid}</bdi></p>}
          <p className="field-h">آخر نشاط <bdi>{fmtDateTime(toMs(d.last_at))}</bdi></p>
          {isOwner && <button className={`ghost${d.blocked ? '' : ' danger'}`} onClick={() => { setReason(''); setDev(d); }}><Icon name="trash" size={20} />{d.blocked ? 'رفع حظر الجهاز' : 'حظر الجهاز'}</button>}
        </div>
      ))}
      <ConfirmSheet open={!!dev} title={dev?.blocked ? 'رفع حظر الجهاز؟' : 'حظر هذا الجهاز؟'} confirmLabel={dev?.blocked ? 'رفع الحظر' : 'حظر'} danger={!dev?.blocked} busy={busy} onConfirm={run} onClose={() => setDev(null)}>
        {dev?.blocked ? 'سيستطيع الجهاز الربط من جديد.' : 'سيُفصل الجهاز عن الطالب ويُحذف رمز إشعاراته ولن يستطيع الربط مجدداً.'}
        {!dev?.blocked && <Field label="السبب (اختياري)"><input className="inp" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} /></Field>}
      </ConfirmSheet>
    </div>
  );
}
