-- ============================================================================
-- لوحة تحكم علاماتي: الجزء 1 من SQL الخادم (مستقل عن بقية مخططك)
-- نفّذه في Supabase ▸ SQL Editor. آمن لإعادة التنفيذ (create if not exists / create or replace).
-- ملاحظات:
--  • لم أرَ سكربتات الخادم الحالية. تحقق أن الأسماء هنا لا تتعارض مع دوال عندك (app_whoami وadmin_*).
--  • دوال RPC يجب أن تكون في المخطط public ليستدعيها PostgREST، وتستدعي app_private (غير مكشوف).
--  • كل دالة admin_* تبدأ بفحص is_admin() على الخادم: هذا هو الحماية الحقيقية، وليس واجهة اللوحة.
-- الجزء 2 (المعاينة والإحصاءات والإصدارات) يعتمد على أسماء جداولك: انظر admin_part2_templates.sql
-- ============================================================================

create schema if not exists app_private;

-- ---------- 1) الأدمن ----------
create table if not exists app_private.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  note       text,
  created_at timestamptz not null default now()
);
alter table app_private.admins enable row level security;   -- بلا سياسات: لا وصول مباشر لأحد

-- أدمن = مستخدم حقيقي (غير مجهول) وموجود في الجدول. تُضاف الصفوف يدوياً فقط (انظر أسفل الملف).
create or replace function app_private.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
     and exists (select 1 from app_private.admins a where a.user_id = auth.uid());
$$;

create or replace function public.app_whoami()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object('admin', app_private.is_admin());
$$;

-- ---------- 2) الرسائل ----------
create table if not exists app_private.messages (
  id          uuid primary key default gen_random_uuid(),
  type        text not null check (type in ('announcement', 'exam', 'update')),
  title       text not null check (char_length(title) between 3 and 60),
  body        text not null check (char_length(body) between 1 and 400),
  dept_ids    int[],            -- null = كل الأقسام
  years       int[],            -- null = كل السنوات (قيم 1..6)
  students    text[],           -- null = بلا تحديد أفراد؛ كل عنصر 'deptId:uid'
  push        boolean not null default true,
  expires_at  timestamptz,
  recipients  int,              -- يُملأ من دالة الإرسال بعد معرفة العدد (اختياري)
  created_by  uuid not null references auth.users (id),
  created_at  timestamptz not null default now(),
  recalled_at timestamptz
);
create index if not exists messages_created_idx on app_private.messages (created_at desc);
alter table app_private.messages enable row level security;  -- بلا سياسات

create or replace function public.admin_list(p_limit int default 100)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not app_private.is_admin() then raise exception 'forbidden'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(m) - 'created_by' - 'recalled_at' order by m.created_at desc)
    from (
      select * from app_private.messages
      where recalled_at is null
      order by created_at desc
      limit greatest(1, least(coalesce(p_limit, 100), 200))
    ) m
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_send(
  p_type text, p_title text, p_body text,
  p_dept_ids int[], p_years int[], p_students text[],
  p_push boolean, p_expires timestamptz
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not app_private.is_admin() then raise exception 'forbidden'; end if;

  -- حدّ المعدّل: 20 رسالة في الساعة لكل أدمن
  if (select count(*) from app_private.messages
      where created_by = auth.uid() and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'rate_limited';
  end if;

  if p_years is not null and exists (select 1 from unnest(p_years) y where y not between 1 and 6) then
    raise exception 'bad_years';
  end if;
  if p_students is not null and exists (select 1 from unnest(p_students) s where s !~ '^\d+:\d+$') then
    raise exception 'bad_students';
  end if;

  insert into app_private.messages (type, title, body, dept_ids, years, students, push, expires_at, created_by)
  values (p_type, btrim(p_title), btrim(p_body),
          nullif(p_dept_ids, '{}'), nullif(p_years, '{}'), nullif(p_students, '{}'),
          coalesce(p_push, true), p_expires, auth.uid())
  returning id into v_id;

  -- الإرسال الفعلي (FCM): اربط هنا طابورك الحالي. مثال مفاهيمي (عدّله بحسب بنية الطابور عندك):
  --   if coalesce(p_push, true) then
  --     insert into app_private.push_queue (kind, message_id) values ('message', v_id);
  --   end if;
  -- ثم تقرأ Edge Function notify الصف وتختار الرموز بحسب الاستهداف وترسل (انظر NOTIFICATION_CATEGORIES.md القسم 7).

  return jsonb_build_object('status', 'ok', 'id', v_id);
end;
$$;

create or replace function public.admin_recall(p_id uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
begin
  if not app_private.is_admin() then raise exception 'forbidden'; end if;
  update app_private.messages set recalled_at = now() where id = p_id and recalled_at is null;
  return jsonb_build_object('status', 'ok');
end;
$$;

-- ---------- 3) الصلاحيات: للمستخدمين المسجَّلين فقط (والدالة نفسها تتحقق من الأدمن) ----------
revoke all on function public.app_whoami()                     from public, anon;
revoke all on function public.admin_list(int)                  from public, anon;
revoke all on function public.admin_send(text, text, text, int[], int[], text[], boolean, timestamptz) from public, anon;
revoke all on function public.admin_recall(uuid)               from public, anon;
grant execute on function public.app_whoami()                  to authenticated;
grant execute on function public.admin_list(int)               to authenticated;
grant execute on function public.admin_send(text, text, text, int[], int[], text[], boolean, timestamptz) to authenticated;
grant execute on function public.admin_recall(uuid)            to authenticated;

-- ---------- 4) إضافة أول أدمن (يدوياً، بعد إنشاء المستخدم من Authentication ▸ Users ▸ Add user) ----------
-- insert into app_private.admins (user_id, note)
-- select id, 'المالك' from auth.users where email = 'admin@example.com';
