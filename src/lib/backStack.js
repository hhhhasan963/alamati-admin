// زر الرجوع (أندرويد/المتصفح) يغلق النافذة العليا بدل مغادرة الصفحة.
// pushBack(fn) يرجع دالة off() تُستدعى عند إغلاق النافذة بأي طريقة.
import { Capacitor } from '@capacitor/core';

const stack = [];
let skip = 0;
const NATIVE = Capacitor.isNativePlatform();

// حارس أساسي: مدخل تاريخ إضافي يمتص أول ضغطة رجوع، فنقرّر نحن ما يحدث بدل الخروج الفوري.
// نافذة مفتوحة ← تُغلق. صفحة فرعية ← أمها. صفحة رئيسية لقسم ← الرئيسية. الرئيسية ← تنبيه ثم خروج عند الضغطة الثانية.
// ملاحظة: أندرويد يتجاهل مدخلات pushState التي لا يسبقها لمس من المستخدم، لذا نضيف الحارس عند أول لمسة وبعد كل استهلاك له.
const PARENT = { '/departments': '/more', '/banned': '/more', '/subs': '/more', '/schedule': '/more', '/deletions': '/more', '/devices': '/more', '/bulk': '/more', '/msgstats': '/more', '/admins': '/more', '/audit': '/more', '/changelog': '/more', '/settings': '/more' };
let warnedAt = 0;
let cur = location.hash.slice(1) || '/'; // نتتبّع المسار بأنفسنا: مدخل الحارس الأساسي قد يحمل # قديماً
const hasGuard = () => !!history.state?.guard;
const guard = () => {
  if (NATIVE) return;
  if (!hasGuard()) history.pushState({ guard: 1 }, '');
};
// لا نضيف الحارس عند التحميل (قبل أي لمس سيُعدّه أندرويد مدخلاً يُتخطّى)؛ نضيفه بعد لمسة فعلية.
// pointerdown/touchstart لا يُحسبان «تفاعلاً» في كروم لمسياً، أما touchend/pointerup/click فيُحسب.
['pointerup', 'touchend', 'click', 'keydown'].forEach((ev) => window.addEventListener(ev, guard, { capture: true, passive: true }));

// تنقّل بلا إضافة سجل ولا إطلاق popstate، مع إبلاغ التطبيق عبر hashchange
function setPath(path) {
  cur = path;
  history.replaceState(history.state, '', '#' + path);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
export const navigate = (path) => {
  if (path !== cur) setPath(path);
};

if (!NATIVE) window.addEventListener('popstate', () => {
  if (skip > 0) {
    skip -= 1;
    return;
  }
  const top = stack.pop();
  if (top) return top.fn();
  // لا نوافذ مفتوحة: هذه ضغطة رجوع على الصفحة نفسها
  if (cur !== '/') {
    guard();
    setPath(PARENT[cur] || '/');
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

// داخل تغليف أندرويد: زر الرجوع الأصلي يصل مباشرة عبر @capacitor/app دون أي حيل تاريخ.
if (NATIVE) {
  let armed = 0;
  import('@capacitor/app').then(({ App }) => {
    App.addListener('backButton', () => {
      const top = stack.pop();
      if (top) return top.fn();
      if (cur !== '/') return setPath(PARENT[cur] || '/');
      if (Date.now() - armed < 2000) return App.exitApp();
      armed = Date.now();
      window.dispatchEvent(new CustomEvent('app-toast', { detail: 'اضغط مرة أخرى للإغلاق' }));
    });
  });
}

export function pushBack(fn) {
  if (NATIVE) {
    const it = { fn };
    stack.push(it);
    return () => {
      const i = stack.indexOf(it);
      if (i >= 0) stack.splice(i, 1);
    };
  }
  guard();
  const item = { fn };
  stack.push(item);
  history.pushState({ sheet: stack.length, guard: 1 }, '');
  return () => {
    const i = stack.indexOf(item);
    if (i < 0) return; // أُغلقت بزر الرجوع (أُزيلت من popstate)
    stack.splice(i, 1);
    skip += 1;
    history.back();
  };
}
