// زر الرجوع (أندرويد/المتصفح) يغلق النافذة العليا بدل مغادرة الصفحة.
// pushBack(fn) يرجع دالة off() تُستدعى عند إغلاق النافذة بأي طريقة.
const stack = [];
let skip = 0;

window.addEventListener('popstate', () => {
  if (skip > 0) {
    skip -= 1;
    return;
  }
  const top = stack.pop();
  top?.fn();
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
