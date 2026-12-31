# ملفات الخادم

الخادم **طُبّق مباشرة** على مشروع Supabase (`alamati`) عبر migrations، وهي محفوظة في Supabase ▸ Database ▸ Migrations:

- `admin_panel_messages_and_rpcs`: الرسائل والطابور ودوال اللوحة الأساسية.
- `admin_panel_v2_schema` و`admin_panel_v2_functions`: سجل التدقيق، الجدولة، إصدار كل جهاز، المشرفون، الطلاب.

ملفات `admin.sql` و`admin_part2_templates.sql` و`admin_final.sql` هنا **مرجعية وقديمة جزئياً** (لا تُنفَّذ). المرجع الأحدث هو الـ migrations على الخادم.
`notify-msg/index.ts` هي نسخة من الـ Edge Function المنشورة (تُرسل رسائل اللوحة عبر FCM).

- v0.04: جداول/دوال القوالب والتعديل ونتائج الإرسال والإشعار التجريبي طُبّقت عبر migration `admin_panel_v4_templates_edit_results_test`، ونُشرت notify-msg محدّثة.

- v0.07: migration `admin_panel_v5_inbox_stats_departments` (admin_msg_stats, admin_departments) و`panel_messages_mirror_to_app_inbox` (مشغّل msg_inbox_sync ينسخ الرسائل إلى app_private.inbox بنوع announce ويحذفها عند السحب).

- v0.08: migrations `admin_panel_v8_student_management` (أعمدة الحظر + بحث موسّع + admin_student_get/admin_mark_update/admin_student_update/admin_student_ban + فرض الحظر في api_claim/api_marks/app_marks/app_marks_v2/api_lookup/app_account_restore) و`admin_send_test_mark`.

## v0.09 — الأدوار والتراجع
- `admin_panel_v9_roles_and_undo`: `admins.role` (owner/messages/viewer)، `app_private.need()`، `admin_admin_set_role`، `admin_undo`، `audit_log.undone_at`.
- `fix_admin_mark_update_*`: أعمدة `theory_num/practical_num/total_num/status` محسوبة تلقائياً؛ «حجب» يُخزَّن في `total` ويُشتق منه `status`.

## v0.10 — المحظورون والأجهزة والتعديل الجماعي
- `admin_panel_v10_banned_abuse_bulk`: جدول `blocked_devices` (يُفرض في `api_claim` ويظهر كـ not_found)، `admin_banned_list`, `admin_abuse_devices`, `admin_device_block`, `admin_bulk_files`, `admin_bulk_marks` (معاينة ثم تنفيذ مع `p_expect`، القيم القديمة في سجل التدقيق).

## v0.11 — تنبيهات المشرف
- `admin_panel_v11_alerts` + `alerts_fix_type`: `admins.alerts`, `alert_state`, `app_private.fire_alert/alerts_check` (cron `alamati-alerts` كل 10 دقائق؛ تهدئة 3 ساعات لكل نوع)، `admin_alerts_get/set/test`. يصل التنبيه كرسالة تجربة إلى جهاز `test_student` للمشرف.

## v0.12 — رسائل برابط
- `admin_panel_v12_message_url` + `message_url_fix_regex`: `messages.url` و`inbox.url` (https فقط حتى 500 حرف)، `admin_send/admin_update_scheduled` بمعامل `p_url`، `msg_inbox_sync` ينسخ الرابط، `inbox_visible`/`app_inbox` يعيدان `url`، `msg_claim` يعيد `url`.
- Edge Function `notify-msg` (v3) تضيف `data.url` إلى الإشعار.

## صندوق الإشعارات (بعد ردّ مطوّر التطبيق V0.34)
- `inbox_type_and_push_respects_mute`: عناصر `app_inbox` تحمل `type` (marks/exam/announcement/update/general)؛ `msg_targets(..., p_type)` يستثني الأجهزة التي أوقفت النوع (`announce` يوقف كل رسائل اللوحة، و`exam`/`update`/`general` منفردة)؛ `app_inbox_mute` يقبل الآن `mark, changed, announce, exam, update, general`.
- لم يُضف `channel_id` لرسائل اللوحة بعد: ينتظر إبلاغ المطوّر بصدور V0.34 للطلاب.
- `notify-msg` (v4): `channel_id` لرسائل اللوحة = `exam` / `announcement` / `update`، وغير ذلك `general`.
- `inbox_mute_per_type`: `announce` = الإعلانات فقط (لا كل رسائل اللوحة)؛ الإيقاف حسب نوع الرسالة (`announcement→announce`, `exam`, `update`, `general`) في الصندوق والعدد والإشعار؛ `app_inbox` تعيد `mute_kinds`. الإعلانات القديمة بلا رسالة لوحة تُعدّ `announcement`.

## v0.13 — الاشتراكات
- دوال `admin_subs/admin_sub_grant/admin_sub_revoke/admin_sub_remove_student` (من مطوّر التطبيق). `subscriptions_owner_only_writes`: المنح والإلغاء والحذف للمالك فقط عبر `need('owner')`، والقائمة لأي مشرف.

## v0.14 — طلبات حذف الحساب
- دوال `admin_deletion_requests/admin_deletion_done` (من مطوّر التطبيق). `deletion_requests_owner_and_alert`: التعليم كمُعالَج للمالك فقط، و`alerts_check` ينبّه المشرف على هاتفه بطلبات حذف جديدة (تهدئة 3 ساعات).

## v0.15
- `admin_account_delete(p_request_id, p_confirm_email)` (owner): deletes auth user (cascade), marks request handled, audit `account.delete`.
- `admin_student_diag(p_dept, p_uid)`: devices/token/mute/unread + last pushes.
- `admin_list` returns `reads` per message; `alerts_check` fires `sub_expiry` (7 days).
- `admin_undo` supports `marks.bulk`.
- Urgent messages: `messages.urgent`, `p_urgent` in admin_send/admin_update_scheduled (owner), bypasses per-type mute; notify-msg v5 prefixes ⚠️.
