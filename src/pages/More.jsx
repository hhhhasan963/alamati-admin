import Icon from '../components/Icon.jsx';
import { Hero } from '../components/ui.jsx';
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
  return (
    <div className="page">
      <Hero title="المزيد" sub="أدوات الإدارة" />
      {ITEMS.map(([p, t, s, icon]) => (
        <button key={p} className="vrow" onClick={() => go(p)}>
          <span className="lico"><Icon name={icon} size={22} /></span>
          <div className="grow"><div className="vn">{t}</div><div className="sub">{s}</div></div>
          <span className="arrow"><Icon name="chev" size={20} /></span>
        </button>
      ))}
      <p className="field-h" style={{ textAlign: 'center' }}>لوحة علاماتي <bdi dir="ltr">{PANEL_VERSION}</bdi></p>
    </div>
  );
}
