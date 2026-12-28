# ملفات الخادم

الخادم **طُبّق مباشرة** على مشروع Supabase (`alamati`) عبر migrations، وهي محفوظة في Supabase ▸ Database ▸ Migrations:

- `admin_panel_messages_and_rpcs`: الرسائل والطابور ودوال اللوحة الأساسية.
- `admin_panel_v2_schema` و`admin_panel_v2_functions`: سجل التدقيق، الجدولة، إصدار كل جهاز، المشرفون، الطلاب.

ملفات `admin.sql` و`admin_part2_templates.sql` و`admin_final.sql` هنا **مرجعية وقديمة جزئياً** (لا تُنفَّذ). المرجع الأحدث هو الـ migrations على الخادم.
`notify-msg/index.ts` هي نسخة من الـ Edge Function المنشورة (تُرسل رسائل اللوحة عبر FCM).

- v0.04: جداول/دوال القوالب والتعديل ونتائج الإرسال والإشعار التجريبي طُبّقت عبر migration `admin_panel_v4_templates_edit_results_test`، ونُشرت notify-msg محدّثة.
