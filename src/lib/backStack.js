// زر الرجوع (أندرويد/المتصفح) يغلق النافذة العليا بدل مغادرة الصفحة.
// pushBack(fn) يرجع دالة off() تُستدعى عند إغلاق النافذة بأي طريقة.
const stack = [];
let skip = 0;

// حارس أساسي: مدخل تاريخ إضافي يمتص أول ضغطة رجوع، فنقرّر نحن ما يحدث بدل الخروج الفوري.
// نافذة مفتوحة ← تُغلق. صفحة فرعية ← أمها. صفحة رئيسية لقسم ← الرئيسية. الرئيسية ← تنبيه ثم خروج عند الضغطة الثانية.
// ملاحظة: أندرويد يتجاهل مدخلات pushState التي لا يسبقها لمس من المستخدم، لذا نضيف الحارس عند أول لمسة وبعد كل استهلاك له.
const PARENT = { '/admins': '/more', '/audit': '/more', '/settings': '/more' };
let warnedAt = 0;
// سجل تشخيص صغير (آخر 14 حدثاً) يُحفظ محلياً ويظهر في الإعدادات
export const readLog = () => { try { return JSON.parse(localStorage.getItem('alamati-admin.backlog') || '[]'); } catch { return []; } };
const note = (ev) => {
  try {
    const l = readLog();
    l.push(`${new Date().toTimeString().slice(0, 8)} ${ev} p=${cur} len=${history.length} g=${history.state?.guard ? 1 : 0} st=${stack.length}`);
    localStorage.setItem('alamati-admin.backlog', JSON.stringify(l.slice(-14)));
  } catch { /* لا بأس */ }
};
let cur = location.hash.slice(1) || '/'; // نتتبّع المسار بأنفسنا: مدخل الحارس الأساسي قد يحمل # قديماً
const hasGuard = () => !!history.state?.guard;
const guard = () => {
  if (!hasGuard()) {
    history.pushState({ guard: 1 }, '');
    note('guard+');
  }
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

window.addEventListener('popstate', () => {
  note('pop');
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

export function pushBack(fn) {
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
