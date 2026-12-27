// تمرير قيمة بين صفحتين (مثلاً: «إرسال رسالة لهذا الطالب» من صفحة الطلاب إلى نافذة الإنشاء)
let v = null;
export const setHandoff = (x) => { v = x; };
export const takeHandoff = () => { const x = v; v = null; return x; };
