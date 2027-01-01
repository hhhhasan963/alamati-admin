import Icon from '../components/Icon.jsx';
import { Hero, useToast } from '../components/ui.jsx';
import { MAX_PINS, togglePin, usePins } from '../lib/pins.js';
import { PANEL_VERSION } from '../config.js';

const ITEMS = [
  ['/msgstats', 'إحصاءات الرسائل', 'الوصول وأفضل أوقات الإرسال', 'send'],
  ['/departments', 'الأقسام', 'استخدام التطبيق في كل قسم', 'users'],
  ['/deletions', 'طلبات حذف الحساب', 'طلبات المستخدمين بانتظار المعالجة', 'trash'],
  ['/schedule', 'برنامج الامتحان', 'الوضع لكل قسم واستيراد المواعيد', 'tag'],
  ['/subs', 'الاشتراكات', 'حسابات تتابع أصدقاءها', 'users'],
  ['/banned', 'المحظورون', 'قائمة الطلاب المحظورين ورفع الحظر', 'user'],
  ['/devices', 'الأجهزة المشبوهة', 'محاولات ربط مريبة وحظر الأجهزة', 'phone'],
  ['/bulk', 'تعديل جماعي', 'إضافة درجات لمادة كاملة مع معاينة', 'edit'],
  ['/admins', 'المشرفون', 'إضافة المشرفين وإزالتهم', 'user'],
  ['/audit', 'سجل التدقيق', 'من أرسل ماذا ومتى', 'eye'],
  ['/changelog', 'سجل التغييرات', 'ما الجديد في كل إصدار', 'tag'],
  ['/settings', 'الإعدادات', 'المظهر والتثبيت وإشعار التجربة', 'gear'],
];

export default function More({ go }) {
  const pins = usePins();
  const toast = useToast();
  const pin = (p) => { if (!togglePin(p)) toast(`يمكن تثبيت ${MAX_PINS} أقسام فقط. أزل قسماً أولاً.`, 'err'); };
  return (
    <div className="page">
      <Hero title="المزيد" sub="أدوات الإدارة" />
      <p className="field-h">اضغط «للرئيسية» لتثبيت قسم في الشريط السفلي (حتى {MAX_PINS} أقسام، على هذا الجهاز فقط).</p>
      {ITEMS.map(([p, t, s, icon]) => {
        const on = pins.includes(p);
        return (
          <div key={p} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 88px', gap: 8, alignItems: 'stretch' }}>
            <button className="vrow" style={{ margin: 0, width: '100%' }} onClick={() => go(p)}>
              <span className="lico"><Icon name={icon} size={22} /></span>
              <div className="grow"><div className="vn">{t}</div><div className="sub">{s}</div></div>
              <span className="arrow"><Icon name="chev" size={20} /></span>
            </button>
            <button className={on ? 'primary' : 'ghost'} style={{ padding: '0 6px', fontSize: '.78rem', display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 2 }} aria-pressed={on} aria-label={on ? `إزالة ${t} من الرئيسية` : `إضافة ${t} للرئيسية`} onClick={() => pin(p)}>
              {on ? <><Icon name="check" size={16} /> مثبّت</> : <><Icon name="plus" size={16} /> للرئيسية</>}
            </button>
          </div>
        );
      })}
      <p className="field-h" style={{ textAlign: 'center' }}>لوحة علاماتي <bdi dir="ltr">{PANEL_VERSION}</bdi></p>
    </div>
  );
}
