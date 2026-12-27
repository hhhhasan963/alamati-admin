// رقم إصدار اللوحة: مصدره الوحيد src/changelog.json (أول عنصر = الإصدار الحالي).
// عند أي تغيير شغّل:  npm run bump -- "وصف التغيير"   فيزداد الرقم 0.01 ويُضاف سطر لسجل التغييرات.
import changelog from './changelog.json';

export const CHANGELOG = changelog;
export const PANEL_VERSION = 'v' + changelog[0].v;
