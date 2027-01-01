import { setRole } from './lib/role.js';
import { useCallback, useEffect, useState } from 'react';
import logo from './assets/logo.png';
import Icon from './components/Icon.jsx';
import { ErrorBox, Skeleton } from './components/ui.jsx';
import { DEMO } from './config.js';
import { navigate } from './lib/backStack.js';
import { errText, hasSession, logout, rpc } from './lib/api.js';
import { PANEL_VERSION } from './config.js';
import Admins from './pages/Admins.jsx';
import Changelog from './pages/Changelog.jsx';
import Departments from './pages/Departments.jsx';
import MsgStats from './pages/MsgStats.jsx';
import Banned from './pages/Banned.jsx';
import BulkMarks from './pages/BulkMarks.jsx';
import Devices from './pages/Devices.jsx';
import Deletions from './pages/Deletions.jsx';
import Schedule from './pages/Schedule.jsx';
import Subscriptions from './pages/Subscriptions.jsx';
import Audit from './pages/Audit.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Login from './pages/Login.jsx';
import Messages from './pages/Messages.jsx';
import More from './pages/More.jsx';
import Settings from './pages/Settings.jsx';
import { usePins } from './lib/pins.js';
import Students from './pages/Students.jsx';
import Versions from './pages/Versions.jsx';

// الصفحات: [المسار، الاسم، الأيقونة، الصفحة]
const PAGES = [
  ['/', 'الرئيسية', 'home', Dashboard],
  ['/messages', 'الرسائل', 'mail', Messages],
  ['/students', 'الطلاب', 'users', Students],
  ['/versions', 'الإصدارات', 'phone', Versions],
  ['/departments', 'الأقسام', 'users', Departments],
  ['/msgstats', 'إحصاءات الرسائل', 'mail', MsgStats],
  ['/deletions', 'طلبات الحذف', 'trash', Deletions],
  ['/subs', 'الاشتراكات', 'users', Subscriptions],
  ['/schedule', 'برنامج الامتحان', 'tag', Schedule],
  ['/banned', 'المحظورون', 'user', Banned],
  ['/devices', 'الأجهزة المشبوهة', 'phone', Devices],
  ['/bulk', 'تعديل جماعي', 'edit', BulkMarks],
  ['/admins', 'المشرفون', 'user', Admins],
  ['/audit', 'سجل التدقيق', 'eye', Audit],
  ['/changelog', 'سجل التغييرات', 'tag', Changelog],
  ['/settings', 'الإعدادات', 'gear', Settings],
];
const MORE_PATHS = ['/more', '/departments', '/msgstats', '/subs', '/schedule', '/deletions', '/banned', '/devices', '/bulk', '/admins', '/audit', '/changelog', '/settings'];
// شريط الجوال السفلي: 4 أقسام + «المزيد» (يضم المشرفين والسجل والإعدادات)
const TABS = [
  ['/', 'الرئيسية', 'home'],
  ['/messages', 'الرسائل', 'mail'],
  ['/students', 'الطلاب', 'users'],
  ['/versions', 'الإصدارات', 'phone'],
  ['/more', 'المزيد', 'gear'],
];
const KNOWN = [...PAGES.map(([p]) => p), '/more'];
const SHORT = { '/schedule': 'الامتحان', '/deletions': 'الحذف', '/banned': 'المحظورون', '/devices': 'الأجهزة', '/bulk': 'التعديل', '/msgstats': 'الإحصاء', '/audit': 'السجل', '/changelog': 'التغييرات' };
const tabOn = (tab, path, pins = []) => (tab === '/more' ? MORE_PATHS.includes(path) && !pins.includes(path) : tab === path);

const readPath = () => {
  const p = location.hash.slice(1) || '/';
  return KNOWN.includes(p) ? p : '/';
};

function usePath() {
  const [path, set] = useState(readPath);
  useEffect(() => {
    const on = () => set(readPath());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  // التبديل بين الأقسام لا يضيف سجلاً في تاريخ المتصفح (حتى لا يتراكم زر الرجوع)
  const go = useCallback((p) => navigate(p), []);
  return [path, go];
}

export default function App() {
  // loading | out | denied | error | in
  const [auth, setAuth] = useState(hasSession() ? { s: 'loading' } : { s: 'out' });
  const [path, go] = usePath();
  const pins = usePins().filter((x) => PAGES.some(([p]) => p === x));

  const check = useCallback(async () => {
    setAuth({ s: 'loading' });
    try {
      const r = await rpc('app_whoami');
      if (r?.admin) setRole(r.role || 'owner');
      setAuth(r?.admin ? { s: 'in' } : { s: 'denied' });
    } catch (e) {
      if (e.code === 'expired') setAuth({ s: 'out' });
      else setAuth({ s: 'error', text: e.missing ? 'دالة app_whoami غير مثبّتة على الخادم. نفّذ server/admin.sql أولاً.' : errText(e) });
    }
  }, []);

  useEffect(() => {
    if (hasSession()) check();
  }, [check]);

  const signOut = () => {
    logout();
    setAuth({ s: 'out' });
  };

  if (auth.s === 'out') return <Login onDone={check} />;
  if (auth.s === 'loading') {
    return (
      <div className="auth">
        <div className="auth-head"><img src={logo} alt="" /></div>
        <Skeleton rows={2} h={64} />
      </div>
    );
  }
  if (auth.s === 'error') {
    return (
      <div className="auth">
        <ErrorBox text={auth.text} onRetry={check} />
        <button className="ghost" onClick={signOut}>تسجيل الخروج</button>
      </div>
    );
  }
  if (auth.s === 'denied') {
    return (
      <div className="auth">
        <div className="errbox" role="alert">
          <Icon name="lock" size={26} />
          <p>هذا الحساب ليس لديه صلاحية الإدارة.</p>
        </div>
        <button className="primary" onClick={signOut}>تسجيل الخروج</button>
      </div>
    );
  }

  const Page = path === '/more' ? More : PAGES.find(([p]) => p === path)[3];
  return (
    <div className="shell">
      <nav className="sidenav" aria-label="التنقل">
        <div className="brand"><img src={logo} alt="" /><span>إدارة علاماتي</span></div>
        {PAGES.map(([p, label, icon]) => (
          <button key={p} className="nav" aria-current={path === p ? 'page' : undefined} onClick={() => go(p)}>
            <Icon name={icon} size={22} />{label}
          </button>
        ))}
        <div className="grow" />
        <span className="ver" dir="ltr">{PANEL_VERSION}</span>
        <button className="nav" onClick={signOut}><Icon name="logout" size={22} />تسجيل الخروج</button>
      </nav>
      <main className="content">
        <Page go={go} onSignOut={signOut} />
      </main>
      <nav className="tabbar" aria-label="التنقل" style={{ gridTemplateColumns: `repeat(${TABS.length + pins.length}, 1fr)` }}>
        {[...TABS.slice(0, -1), ...pins.map((x) => PAGES.find(([p]) => p === x)).map(([p, label, icon]) => [p, SHORT[p] || label, icon]), TABS[TABS.length - 1]].map(([p, label, icon]) => (
          <button key={p} className="tab" aria-current={tabOn(p, path, pins) ? 'page' : undefined} onClick={() => go(p)}>
            <Icon name={icon} size={24} />{label}
          </button>
        ))}
      </nav>
      {DEMO && <span className="sr">وضع تجريبي</span>}
    </div>
  );
}
