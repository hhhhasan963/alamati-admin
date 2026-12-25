import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { pushBack } from '../lib/backStack.js';
import Icon from './Icon.jsx';

// نافذة سفلية (على الشاشات الكبيرة تظهر في الوسط). زر الرجوع وEsc يغلقانها. tall = ارتفاع كامل تقريباً.
export default function Sheet({ open, onClose, title, children, tall = false, footer = null }) {
  const close = useRef(onClose);
  close.current = onClose;
  const box = useRef(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    const off = pushBack(() => close.current());
    const key = (e) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', key);
    box.current?.querySelector('[data-autofocus]')?.focus();
    return () => {
      html.style.overflow = prev;
      off();
      window.removeEventListener('keydown', key);
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="sheet-wrap" onClick={onClose}>
      <div className={`sheet${tall ? ' tall' : ''}`} ref={box} role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={(e) => e.stopPropagation()}>
        <div className="grab" aria-hidden="true" />
        <div className="sheet-head">
          <h3 id={titleId} tabIndex={-1} data-autofocus>{title}</h3>
          <button className="iconbtn sm" onClick={onClose} aria-label="إغلاق"><Icon name="x" size={18} /></button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

export function ConfirmSheet({ open, title, children, confirmLabel, danger = false, busy = false, disabled = false, onConfirm, onClose }) {
  return (
    <Sheet open={open} onClose={busy ? () => {} : onClose} title={title}>
      <div className="sheet-msg">{children}</div>
      <div className="sheet-actions">
        <button className={`primary${danger ? ' danger' : ''}`} onClick={onConfirm} disabled={busy || disabled}>{busy ? 'جارٍ التنفيذ…' : confirmLabel}</button>
        <button className="ghost" onClick={onClose} disabled={busy}>إلغاء</button>
      </div>
    </Sheet>
  );
}
