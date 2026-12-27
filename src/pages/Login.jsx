import { useState } from 'react';
import logo from '../assets/logo.png';
import Icon from '../components/Icon.jsx';
import { Badge, Field } from '../components/ui.jsx';
import { DEMO, PANEL_VERSION } from '../config.js';
import { errText, login } from '../lib/api.js';

export default function Login({ onDone }) {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!email.trim() || !pw) return setErr('أدخل البريد وكلمة المرور.');
    setBusy(true);
    setErr('');
    try {
      await login(email, pw);
      onDone();
    } catch (x) {
      setErr(errText(x));
      setBusy(false);
    }
  };

  return (
    <form className="auth" onSubmit={submit} noValidate>
      <div className="auth-head">
        <img src={logo} alt="" />
        <h1>لوحة تحكم علاماتي</h1>
        <p>دخول المشرفين فقط</p>
        {DEMO && <Badge cls="t-ok demo-tag">وضع تجريبي: أي بريد وكلمة مرور تعمل</Badge>}
      </div>
      <div className="form">
        <Field label="البريد الإلكتروني">
          <input className="inp" type="email" inputMode="email" autoComplete="username" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@example.com" data-autofocus />
        </Field>
        <Field label="كلمة المرور" error={err}>
          <div className="pwbox">
            <input className="inp" type={show ? 'text' : 'password'} autoComplete="current-password" dir="ltr" value={pw} onChange={(e) => setPw(e.target.value)} />
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}>
              <Icon name="eye" size={20} />
            </button>
          </div>
        </Field>
        <button className="primary" type="submit" disabled={busy}>{busy ? 'جارٍ الدخول…' : 'تسجيل الدخول'}</button>
      </div>
      <p className="field-h" style={{ textAlign: 'center' }} dir="ltr">{PANEL_VERSION}</p>
    </form>
  );
}
