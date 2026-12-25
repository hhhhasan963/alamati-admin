import { useCallback, useEffect, useState } from 'react';
import logo from './assets/logo.png';
import Icon from './components/Icon.jsx';
import { ErrorBox, Skeleton } from './components/ui.jsx';
import { DEMO } from './config.js';
import { errText, hasSession, logout, rpc } from './lib/api.js';
import Dashboard from './pages/Dashboard.jsx';
import Login from './pages/Login.jsx';
import Messages from './pages/Messages.jsx';
import Settings from './pages/Settings.jsx';
import Versions from './pages/Versions.jsx';

const TABS = [
  ['/', 'الرئيسية', 'home'],
  ['/messages', 'الرسائل', 'mail'],
  ['/versions', 'الإصدارات', 'phone'],
  ['/settings', 'الإعدادات', 'gear'],
];

const readPath = () => {
  const p = location.hash.slice(1) || '/';
  return TABS.some(([path]) => path === p) ? p : '/';
};

function usePath() {
  const [path, set] = useState(readPath);
  useEffect(() => {
    const on = () => set(readPath());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  // التبديل بين الأقسام لا يضيف سجلاً في تاريخ المتصفح (حتى لا يتراكم زر الرجوع)
  const go = useCallback((p) => location.replace('#' + p), []);
  return [path, go];
}

export default function App() {
  // loading | out | denied | error | in
  const [auth, setAuth] = useState(hasSession() ? { s: 'loading' } : { s: 'out' });
  const [path, go] = usePath();

  const check = useCallback(async () => {
    setAuth({ s: 'loading' });
    try {
      const r = await rpc('app_whoami');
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

  const Page = { '/': Dashboard, '/messages': Messages, '/versions': Versions, '/settings': Settings }[path];
  return (
    <div className="shell">
      <nav className="sidenav" aria-label="التنقل">
        <div className="brand"><img src={logo} alt="" /><span>إدارة علاماتي</span></div>
        {TABS.map(([p, label, icon]) => (
          <button key={p} className="nav" aria-current={path === p ? 'page' : undefined} onClick={() => go(p)}>
            <Icon name={icon} size={22} />{label}
          </button>
        ))}
        <div className="grow" />
        <button className="nav" onClick={signOut}><Icon name="logout" size={22} />تسجيل الخروج</button>
      </nav>
      <main className="content">
        <Page go={go} onSignOut={signOut} />
      </main>
      <nav className="tabbar" aria-label="التنقل">
        {TABS.map(([p, label, icon]) => (
          <button key={p} className="tab" aria-current={path === p ? 'page' : undefined} onClick={() => go(p)}>
            <Icon name={icon} size={24} />{label}
          </button>
        ))}
      </nav>
      {DEMO && <span className="sr">وضع تجريبي</span>}
    </div>
  );
}
