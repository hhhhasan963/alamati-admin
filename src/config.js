// نفس مشروع Supabase الخاص بالتطبيق. المفتاح «publishable» عام بطبيعته (لا سر هنا).
// لا تضع هنا أبداً مفتاح الخدمة (service_role) ولا مفتاح FCM: صلاحية الأدمن تُفرض على الخادم فقط.
export const SUPABASE_URL = 'https://mqzgfbxovoopgknbmbfj.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_iPoNM-2JlynZGnN0DoXUQw_tk67uYzT';

// رقم إصدار يُرسل مع طلب «الكليات» (الدالة api ترفض الإصدارات المحظورة). حدّثه إن حظرت هذا الرقم يوماً.
export const CATALOG_VER = 28;

// وضع تجريبي ببيانات وهمية (لا يتصل بالخادم): npm run dev:demo أو build:demo
export const DEMO = import.meta.env.VITE_DEMO === '1';

export { PANEL_VERSION } from './version.js';
