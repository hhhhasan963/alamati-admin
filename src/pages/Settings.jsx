import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Field, Hero, Seg, Switch, useToast } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { useCatalog } from '../lib/catalog.js';
import { DEMO, PANEL_VERSION, SUPABASE_URL } from '../config.js';
import { getSession } from '../lib/api.js';
import { FONT_SIZES, useSettings } from '../lib/settings.js';

function TestStudent() {
  const toast = useToast();
  const cat = useCatalog();
  const [cur, setCur] = useState(undefined);
  const [dept, setDept] = useState('');
  const [uid, setUid] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { rpc('admin_me').then((r) => setCur(r?.test_student || null)).catch(() => setCur(null)); }, []);
  const save = async (clear) => {
    setBusy(true);
    try {
      const r = await rpc('admin_set_test_student', clear ? { p_dept: null, p_uid: null } : { p_dept: Number(dept), p_uid: Number(uid) });
      setCur(r?.test_student || null);
      setUid('');
      toast(clear ? 'أُزيل رقم التجربة.' : 'حُفظ رقم التجربة.');
    } catch (e) { toast(errText(e), 'err'); } finally { setBusy(false); }
  };
  return (
    <section className="card form">
      <h2>إشعار تجريبي</h2>
      <p className="field-h">الرقم الجامعي الذي تصله «النسخة التجريبية» من نافذة الرسالة. يجب أن يكون مربوطاً بجهازك وفيه الإشعارات مفعّلة.</p>
      {cur && <div className="sum"><div><span>الرقم الحالي</span><b className="num" dir="ltr">{cur.split(':')[1]}</b></div></div>}
      <Field label="القسم">
        <select className="inp" value={dept} onChange={(e) => setDept(e.target.value)}>
          <option value="">اختر القسم…</option>
          {cat.list.map((f) => <optgroup key={f.id} label={f.name}>{f.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</optgroup>)}
        </select>
      </Field>
      <Field label="الرقم الجامعي"><input className="inp" dir="ltr" inputMode="numeric" value={uid} onChange={(e) => setUid(e.target.value.replace(/\D/g, ''))} /></Field>
      <button className="primary" disabled={busy || !dept || !uid} onClick={() => save(false)}>حفظ</button>
      {cur && <button className="ghost danger" disabled={busy} onClick={() => save(true)}>إزالة</button>}
    </section>
  );
}

function Alerts() {
  const toast = useToast();
  const [on, setOn] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { rpc('admin_alerts_get').then(setOn).catch(() => setOn(null)); }, []);
  const toggle = async (v) => {
    setOn(v);
    try { await rpc('admin_alerts_set', { p_on: v }); } catch (e) { setOn(!v); toast(errText(e), 'err'); }
  };
  const test = async () => {
    setBusy(true);
    try { await rpc('admin_alerts_test'); toast('أُرسل تنبيه تجريبي إلى جهازك.'); } catch (e) { toast(errText(e), 'err'); } finally { setBusy(false); }
  };
  if (on === null) return null;
  return (
    <section className="card form">
      <h2>تنبيهات الأحداث المهمة</h2>
      <p className="field-h">تصلك على جهاز «الإشعار التجريبي» أعلاه عند: فشل إرسال إشعارات، رموز إشعارات غير صالحة بكثرة، إشعارات عالقة، أو نشاط مريب في ربط الأجهزة. لا يتكرر التنبيه نفسه قبل مرور 3 ساعات.</p>
      <div className="msg-top" style={{ justifyContent: 'space-between' }}><b>تفعيل التنبيهات</b><Switch checked={on} onChange={toggle} label="تفعيل التنبيهات" /></div>
      <button className="ghost" disabled={busy || !on} onClick={test}><Icon name="bell" size={20} />إرسال تنبيه تجريبي</button>
    </section>
  );
}

export default function Settings({ onSignOut, go }) {
  const { settings, update } = useSettings();
  const [install, setInstall] = useState(null);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches;

  useEffect(() => {
    const on = (e) => {
      e.preventDefault();
      setInstall(e);
    };
    window.addEventListener('beforeinstallprompt', on);
    return () => window.removeEventListener('beforeinstallprompt', on);
  }, []);

  return (
    <div className="page">
      <Hero title="الإعدادات" sub={getSession()?.email} back={() => go('/more')} />

      <section className="card form">
        <h2>المظهر</h2>
        <Seg label="المظهر" value={settings.theme} onChange={(theme) => update({ theme })} options={[['auto', 'تلقائي'], ['light', 'فاتح'], ['dark', 'داكن']]} />
        <Seg label="حجم الخط" value={settings.fs} onChange={(fs) => update({ fs })} options={[[FONT_SIZES[0], 'صغير'], [FONT_SIZES[1], 'عادي'], [FONT_SIZES[2], 'كبير']]} />
      </section>

      <TestStudent />
      <Alerts />

      {!standalone && (
        <section className="card form">
          <h2>تثبيت كتطبيق</h2>
          {install ? (
            <button className="primary" onClick={() => install.prompt().finally(() => setInstall(null))}><Icon name="download" size={20} />تثبيت اللوحة على الجهاز</button>
          ) : (
            <p className="field-h">من قائمة المتصفح اختر «إضافة إلى الشاشة الرئيسية» (أندرويد: Chrome ثم ⋮، آيفون: مشاركة ثم إضافة إلى الشاشة الرئيسية).</p>
          )}
        </section>
      )}

      <section className="card">
        <h2>عن اللوحة</h2>
        <div className="sum">
          <div><span>الإصدار</span><b className="num" dir="ltr">{PANEL_VERSION}</b></div>
          <div><span>الخادم</span><b className="num" dir="ltr">{DEMO ? 'تجريبي (بيانات وهمية)' : new URL(SUPABASE_URL).host}</b></div>
        </div>
      </section>

      <button className="ghost danger" onClick={onSignOut}><Icon name="logout" size={20} />تسجيل الخروج</button>
    </div>
  );
}
