import { Children, createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import logo from '../assets/logo.png';
import Icon from './Icon.jsx';
import { ITEMS } from '../lib/sections.js';
import { PathCtx, togglePin, usePins } from '../lib/pins.js';

// ===== هيرو الصفحة (بنفس هيدر التطبيق: بطاقة عائمة متدرجة تصغر إلى شريط مثبّت عند التمرير) =====
const BAR = 56; // ارتفاع الشريط بعد التصغير
export function Hero({ title, sub, actions, home = false, back }) {
  const ref = useRef(null);
  const sig = `${title}|${sub}|${home}`;
  const path = useContext(PathCtx);
  const pins = usePins();
  const toast = useToast();
  const pinnable = !home && !!path && ITEMS.some(([p]) => p === path);
  const pinned = pins.includes(path);
  // زر التحديث لا يبقى في الهيدر: يُعرض تحت الهيدر في أول الصفحة
  const all = Children.toArray(actions);
  const isRefresh = (c) => c?.type === HeroBtn && c.props.icon === 'refresh';
  const refresh = all.find(isRefresh);
  const rest = all.filter((c) => !isRefresh(c));

  useLayoutEffect(() => {
    const h = ref.current;
    if (!h) return undefined;
    const t = h.querySelector('h1');
    let H = 0;
    let dy = 0;
    let gut = 16;
    let raf = 0;
    const measure = () => {
      h.style.height = '';
      h.style.marginBottom = '';
      t.style.transform = '';
      H = h.offsetHeight;
      gut = parseFloat(getComputedStyle(h.parentElement).paddingLeft) || 16;
      const hb = h.getBoundingClientRect();
      const tb = t.getBoundingClientRect();
      dy = BAR / 2 - (tb.top - hb.top + tb.height / 2);
      apply();
    };
    const apply = () => {
      raf = 0;
      if (H < BAR + 20) return;
      const y = Math.max(0, window.scrollY);
      const range = H - BAR;
      const p = Math.min(1, y / range);
      h.style.height = H - Math.min(y, range) + 'px';
      h.style.marginBottom = Math.min(y, range) + 'px'; // يبقى تخطيط ما تحتها ثابتاً أثناء التصغير
      h.style.marginInline = `${-gut * p}px`;
      const tr = 24 * (1 - p);
      const br = 24 - 8 * p;
      h.style.borderRadius = `${tr}px ${tr}px ${br}px ${br}px`;
      h.style.setProperty('--p', p);
      t.style.transform = `translateY(${dy * p}px) scale(${1 - 0.22 * p})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    measure();
    document.fonts?.ready?.then(measure);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [sig]);

  return (
    <>
    <header className={`hero${home ? ' home' : ''}`} ref={ref}>
      {back && <button className="hchip hero-back" onClick={back} aria-label="رجوع" title="رجوع"><Icon name="chev" size={20} /></button>}
      {(rest.length > 0 || pinnable) && (
        <div className="hero-actions">
          {rest}
          {pinnable && (
            <button className="hchip" style={{ width: 'auto', padding: '0 12px', gap: 6, display: 'inline-flex', alignItems: 'center', fontWeight: 800, fontSize: '.78rem' }} aria-pressed={pinned}
              onClick={() => { togglePin(path); toast?.(pinned ? 'أُزيل من الرئيسية.' : 'أُضيف إلى الرئيسية.'); }}>
              <Icon name={pinned ? 'check' : 'plus'} size={16} />{pinned ? 'في الرئيسية' : 'للرئيسية'}
            </button>
          )}
        </div>
      )}
      <div className="hero-body">
        {home && <img className="hero-logo" src={logo} alt="" />}
        <h1>{title}</h1>
        {sub && <p><bdi>{sub}</bdi></p>}
      </div>
    </header>
    {refresh && (
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button className={`ghost${refresh.props.spin ? ' spin' : ''}`} style={{ minHeight: 40, padding: '0 14px', fontSize: '.85rem' }} onClick={refresh.props.onClick} disabled={refresh.props.disabled}>
          <Icon name="refresh" size={18} />{refresh.props.label || 'تحديث'}
        </button>
      </div>
    )}
    </>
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
  useEffect(() => {
    const on = (e) => show(e.detail, 'ok');
    window.addEventListener('app-toast', on);
    return () => window.removeEventListener('app-toast', on);
  }, [show]);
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
