import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Hero, Seg } from '../components/ui.jsx';
import { DEMO, PANEL_VERSION, SUPABASE_URL } from '../config.js';
import { getSession } from '../lib/api.js';
import { FONT_SIZES, useSettings } from '../lib/settings.js';

export default function Settings({ onSignOut }) {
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
      <Hero title="الإعدادات" sub={getSession()?.email} />

      <section className="card form">
        <h2>المظهر</h2>
        <Seg label="المظهر" value={settings.theme} onChange={(theme) => update({ theme })} options={[['auto', 'تلقائي'], ['light', 'فاتح'], ['dark', 'داكن']]} />
        <Seg label="حجم الخط" value={settings.fs} onChange={(fs) => update({ fs })} options={[[FONT_SIZES[0], 'صغير'], [FONT_SIZES[1], 'عادي'], [FONT_SIZES[2], 'كبير']]} />
      </section>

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
          <div><span>الإصدار</span><b className="num">{PANEL_VERSION}</b></div>
          <div><span>الخادم</span><b className="num" dir="ltr">{DEMO ? 'تجريبي (بيانات وهمية)' : new URL(SUPABASE_URL).host}</b></div>
        </div>
      </section>

      <button className="ghost danger" onClick={onSignOut}><Icon name="logout" size={20} />تسجيل الخروج</button>
    </div>
  );
}
