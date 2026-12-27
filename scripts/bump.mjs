// يزيد رقم إصدار اللوحة 0.01 ويضيف وصف التغيير إلى src/changelog.json
// الاستعمال: npm run bump -- "وصف التغيير الأول" "وصف ثانٍ"
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../src/changelog.json', import.meta.url);
const log = JSON.parse(readFileSync(file, 'utf8'));
const notes = process.argv.slice(2).map((s) => s.trim()).filter(Boolean);
if (!notes.length) {
  console.error('اكتب وصفاً للتغيير:  npm run bump -- "وصف التغيير"');
  process.exit(1);
}
const [maj, min] = log[0].v.split('.');
const next = `${maj}.${String(Number(min) + 1).padStart(2, '0')}`;
log.unshift({ v: next, date: new Date().toISOString().slice(0, 10), notes });
writeFileSync(file, JSON.stringify(log, null, 2) + '\n');
console.log('v' + next);
