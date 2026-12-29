# لوحة تحكم علاماتي (alamati-admin)

لوحة ويب منفصلة، مصمَّمة للجوال أولاً، بنفس هوية التطبيق (ألوان، خط Cairo، فاتح/داكن).
تُستخدم كموقع، ويمكن تثبيتها PWA، أو تغليفها بـ Capacitor كتطبيق APK مستقل.

## التشغيل
```bash
npm install
npm run dev:demo     # وضع تجريبي ببيانات وهمية (لا يحتاج خادماً). أي بريد/كلمة سر تدخل.
npm run dev          # يتصل بـ Supabase الحقيقي (انظر src/config.js)
npm run build        # الناتج في dist/
```

## ترقيم الإصدارات
إصدار اللوحة يبدأ من **v0.01** ويزداد 0.01 مع كل تغيير، ويظهر في اللوحة (الدخول، القائمة الجانبية، الإعدادات ثم «سجل التغييرات»).
مصدره الوحيد `src/changelog.json`. عند أي تغيير شغّل: `npm run bump -- "وصف التغيير"` ثم ابنِ وارفع.

## ما الموجود (v0.01)
- تسجيل دخول (بريد + كلمة سر) والتحقق من صلاحية الأدمن من الخادم.
- الرئيسية: إحصاءات.
- الرسائل: إرسال بتصنيف (إعلان/امتحان/تحديث)، استهداف الجميع أو قسم+سنة أو طلاب محددين،
  معاينة عدد المستلمين، تأكيد إضافي عند الإرسال للجميع، سحب رسالة.
- الإصدارات: إضافة/تعديل إصدار، إلزامي/محظور، روابط https فقط، ملاحظات.
- الرسائل المجدولة، الطلاب (بحث وإلغاء ربط الأجهزة)، المشرفون، سجل التدقيق، توزيع الإصدارات على الأجهزة.
- الإعدادات: المظهر، حجم الخط، تثبيت PWA، سجل التغييرات، خروج.

## إعداد الخادم (مطلوب للوضع الحقيقي)
1. نفّذ `server/admin.sql` في Supabase ▸ SQL Editor (أدمن + رسائل + admin_list/send/recall).
2. `server/admin_part2_templates.sql` **قوالب** تعتمد على أسماء جداولك (لم أطّلع على مخطط قاعدتك):
   عدّل الأسماء ثم نفّذها (admin_preview, admin_stats, admin_versions, admin_version_save).
3. أنشئ مستخدماً من Authentication ▸ Users ثم أضفه أدمن:
   `insert into app_private.admins(user_id) select id from auth.users where email='you@example.com';`
4. اربط الإرسال الفعلي (FCM) بطابورك الحالي داخل `admin_send` (موضع التعليق في الملف).
5. فعّل مزوّد Email/Password في Supabase، وعطّل التسجيل العام (Sign ups) إن لم يلزم.

### عقد الدوال (RPC)
| الدالة | المعاملات | الناتج |
|---|---|---|
| app_whoami | — | `{admin}` |
| admin_stats | — | `{bound_devices,push_devices,messages_7d,latest_version,versions?}` |
| admin_list | p_limit | مصفوفة رسائل |
| admin_preview | p_type,p_dept_ids,p_years,p_students | `{count}` |
| admin_send | p_type,p_title,p_body,p_dept_ids,p_years,p_students,p_push,p_expires | `{status,id}` |
| admin_recall | p_id | `{status}` |
| admin_versions | — | مصفوفة إصدارات |
| admin_version_save | p_code,p_name,p_allowed,p_mandatory,p_links,p_notes | `{status}` |

## النشر
أي استضافة ملفات ثابتة (Cloudflare Pages، GitHub Pages، Netlify): ارفع محتوى `dist/`.
المسارات نسبية (`base:'./'`) والتوجيه بـ hash فلا حاجة لإعداد إعادة توجيه.
يُفضَّل وضعها على نطاق فرعي خاص وعدم نشر رابطها.

## تغليف كتطبيق APK
```bash
npm i @capacitor/core @capacitor/cli @capacitor/android
npm run build
npx cap add android      # مرة واحدة (الإعداد جاهز في capacitor.config.json)
npx cap sync
npx cap open android     # ثم Build ▸ APK من Android Studio
```
الـ appId: `com.alamati_lite.admin` (يختلف عن التطبيق). لا يلزم Firebase للوحة.
البديل الأخف: PWA من متصفح Chrome ▸ «تثبيت التطبيق».

## الأمان
- الحماية الحقيقية على الخادم: كل دالة admin_* تتحقق من is_admin() (مستخدم غير مجهول + موجود في admins).
- لا تضع service_role ولا مفتاح FCM في هذا المشروع أبداً؛ المفتاح المستعمل publishable فقط.
- الجلسة تُحفظ في localStorage؛ استعمل كلمة سر قوية. للمستقبل: فعّل MFA (TOTP) واشترط aal2 في is_admin().
- الـ Service Worker يخزّن هيكل الواجهة فقط، ولا يخزّن طلبات Supabase.

## خطوات مقترحة تالية
تفعيل MFA، سجل تدقيق (من أرسل ماذا)، رسائل مجدولة، إدارة الأدمن من اللوحة، إحصاءات الإصدارات، إدارة الأقسام.

## APK يقرأ من الموقع مباشرة
`capacitor.config.json` يحوي `server.url` يشير إلى GitHub Pages، فالتطبيق يفتح الموقع الحي: أي رفع جديد يظهر دون إعادة بناء APK.
البناء مرة واحدة: GitHub ← Actions ← «بناء APK» ← Run workflow، ثم حمّل `alamati-admin-apk` من نتيجة التشغيل.
