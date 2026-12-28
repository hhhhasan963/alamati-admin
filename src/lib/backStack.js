// زر الرجوع (أندرويد/المتصفح) يغلق النافذة العليا بدل مغادرة الصفحة.
// pushBack(fn) يرجع دالة off() تُستدعى عند إغلاق النافذة بأي طريقة.
const stack = [];
let skip = 0;

// حارس أساسي: مدخل تاريخ إضافي يمتص أول ضغطة رجوع، فنقرّر نحن ما يحدث بدل الخروج الفوري.
// نافذة مفتوحة ← تُغلق. صفحة غير الرئيسية ← الرئيسية. الرئيسية ← تنبيه ثم خروج عند الضغطة الثانية.
let warnedAt = 0;
// المسار الحالي نتتبعه بأنفسنا: مدخل الحارس الأساسي قد يحمل جزء # قديماً بعد التنقل.
let cur = location.hash.slice(1) || '/';
const home = () => cur === '/';
const guard = () => history.pushState({ guard: 1 }, '');
guard();

window.addEventListener('popstate', () => {
  if (skip > 0) {
    skip -= 1;
    return;
  }
  const top = stack.pop();
  if (top) return top.fn();
  // لا نوافذ مفتوحة: هذه ضغطة رجوع على الصفحة نفسها
  if (!home()) {
    guard();
    cur = '/';
    if ((location.hash.slice(1) || '/') !== '/') {
      skip += 1;
      location.replace('#/');
    }
    return;
  }
  if (Date.now() - warnedAt < 2500) {
    skip += 1; // الضغطة الثانية: اخرج فعلاً
    history.back();
    return;
  }
  warnedAt = Date.now();
  guard();
  window.dispatchEvent(new CustomEvent('app-toast', { detail: 'اضغط مرة أخرى للإغلاق' }));
});

export function pushBack(fn) {
  const item = { fn };
  stack.push(item);
  history.pushState({ sheet: stack.length }, '');
  return () => {
    const i = stack.indexOf(item);
    if (i < 0) return; // أُغلقت بزر الرجوع (أُزيلت من popstate)
    stack.splice(i, 1);
    skip += 1;
    history.back();
  };
}

// تنقّل داخلي بين الأقسام: لا يضيف سجلاً، لكن المتصفح يطلق popstate عند تغيّر الجزء بعد # فنتجاهله.
export function navigate(path) {
  cur = path;
  if ((location.hash.slice(1) || '/') === path) return;
  skip += 1;
  location.replace('#' + path);
}
