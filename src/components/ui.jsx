import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import logo from '../assets/logo.png';
import Icon from './Icon.jsx';

// ===== هيرو الصفحة (بطاقة متدرجة كما في التطبيق) =====
export function Hero({ title, sub, actions, home = false }) {
  return (
    <header className={`hero${home ? ' home' : ''}`}>
      {actions && <div className="hero-actions">{actions}</div>}
      <div className="hero-body">
        {home && <img className="hero-logo" src={logo} alt="" />}
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
    </header>
  );
}

export const HeroBtn = ({ icon, label, onClick, disabled, spin }) => (
  <button className={`hchip${spin ? ' spin' : ''}`} onClick={onClick} disabled={disabled} aria-label={label} title={label}>
    <Icon name={icon} size={20} />
  </button>
);

// ===== حقول =====
export function Field({ label, hint, error, children, count }) {
  return (
    <label className="field">
      <span className="field-l">
        {label}
        {count != null && <small className="field-c"><bdi dir="ltr">{count}</bdi></small>}
      </span>
      {children}
      {hint && !error && <small className="field-h">{hint}</small>}
      {error && <small className="field-e" role="alert">{error}</small>}
    </label>
  );
}

export function Seg({ value, onChange, options, label }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label }) {
  return <button type="button" role="switch" className="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} />;
}

export const Chip = ({ on, onClick, children, count }) => (
  <button type="button" className={`chip${on ? ' on' : ''}`} aria-pressed={on} onClick={onClick}>
    {children}
    {count != null && <bdi>{count}</bdi>}
  </button>
);

export const Badge = ({ cls = '', children }) => <span className={`badge ${cls}`}>{children}</span>;

// ===== حالات =====
export const Skeleton = ({ rows = 3, h = 92 }) => (
  <div className="skel-wrap" aria-busy="true" aria-label="جارٍ التحميل">
    {Array.from({ length: rows }, (_, i) => <span key={i} className="skel" style={{ height: h }} />)}
  </div>
);

export const Empty = ({ icon = 'mail', title, children }) => (
  <div className="empty-list">
    <span className="empty-ico"><Icon name={icon} size={30} /></span>
    <b>{title}</b>
    {children && <p>{children}</p>}
  </div>
);

export const ErrorBox = ({ text, onRetry }) => (
  <div className="errbox" role="alert">
    <Icon name="alert" size={22} />
    <p>{text}</p>
    {onRetry && <button className="ghost" onClick={onRetry}>إعادة المحاولة</button>}
  </div>
);

// ===== إشعارات صغيرة (toast) =====
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [t, setT] = useState(null);
  const timer = useRef(0);
  const show = useCallback((text, kind = 'ok') => {
    clearTimeout(timer.current);
    setT({ text, kind, k: Date.now() });
    timer.current = setTimeout(() => setT(null), 3800);
  }, []);
  const value = useMemo(() => show, [show]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="toast-zone" role="status" aria-live="polite">
        {t && <div key={t.k} className={`toast ${t.kind}`}>{t.text}</div>}
      </div>
    </ToastCtx.Provider>
  );
}
