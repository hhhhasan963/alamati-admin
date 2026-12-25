-- ============================================================================
-- الجزء 2: قوالب تعتمد على أسماء جداولك الفعلية. لا تُنفَّذ كما هي!
-- لم أطّلع على مخطط قاعدتك، فالأسماء هنا (مكتوبة بعد «--  ⚠») افتراضات يجب تعديلها.
-- المطلوب منك أو من المطوّر: استبدل أسماء الجداول والأعمدة بما عندك ثم نفّذ.
-- ============================================================================

-- ⚠ افتراضات:
--   app_private.app_versions (code int pk, name text, allowed bool, mandatory bool, links jsonb, notes text, created_at timestamptz)
--   app_private.device_bindings (device text, department_id int, university_id bigint)
--   app_private.push_tokens (device text, token text, types text[])
--   app_private.student_year(dept int, uid bigint) returns int   -- أعلى study_year من علامات الطالب (تقدير)

-- ---------- الإصدارات ----------
create or replace function public.admin_versions()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not app_private.is_admin() then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(to_jsonb(v) order by v.code desc) from app_private.app_versions v), '[]'::jsonb);
end;
$$;

create or replace function public.admin_version_save(
  p_code int, p_name text, p_allowed boolean, p_mandatory boolean, p_links jsonb, p_notes text
) returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  if not app_private.is_admin() then raise exception 'forbidden'; end if;
  if p_code is null or p_code < 1 or p_code > 99999 then raise exception 'bad_code'; end if;
  -- الروابط https فقط (يمنع javascript: وغيرها)
  if exists (select 1 from jsonb_each_text(coalesce(p_links, '{}'::jsonb)) l where l.value !~* '^https://\S+$') then
    raise exception 'bad_links';
  end if;
  insert into app_private.app_versions (code, name, allowed, mandatory, links, notes)
  values (p_code, btrim(p_name), coalesce(p_allowed, true), coalesce(p_mandatory, false), coalesce(p_links, '{}'::jsonb), coalesce(p_notes, ''))
  on conflict (code) do update
    set name = excluded.name, allowed = excluded.allowed, mandatory = excluded.mandatory,
        links = excluded.links, notes = excluded.notes;
  return jsonb_build_object('status', 'ok');
end;
$$;

-- ---------- معاينة عدد المستلمين (نفس منطق الاستهداف الذي يستعمله notify) ----------
create or replace function public.admin_preview(
  p_type text, p_dept_ids int[], p_years int[], p_students text[]
) returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_count int;
begin
  if not app_private.is_admin() then raise exception 'forbidden'; end if;
  select count(distinct t.token) into v_count
  from app_private.push_tokens t
  join app_private.device_bindings b on b.device = t.device
  where (t.types is null or p_type = any (t.types))
    and (p_dept_ids is null or b.department_id = any (p_dept_ids))
    and (p_students is null or (b.department_id || ':' || b.university_id) = any (p_students))
    and (p_years is null or app_private.student_year(b.department_id, b.university_id) = any (p_years));
  return jsonb_build_object('count', v_count);
end;
$$;

-- ---------- إحصاءات الرئيسية ----------
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not app_private.is_admin() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'bound_devices', (select count(distinct device) from app_private.device_bindings),
    'push_devices',  (select count(distinct token) from app_private.push_tokens),
    'messages_7d',   (select count(*) from app_private.messages where created_at > now() - interval '7 days' and recalled_at is null),
    'latest_version',(select name from app_private.app_versions where allowed order by code desc limit 1)
    -- 'versions': [{name,count}] يحتاج أن تسجّل أنت الإصدار المستعمل لكل جهاز (عمود في جدول الأجهزة)؛ اختياري.
  );
end;
$$;

revoke all on function public.admin_versions()            from public, anon;
revoke all on function public.admin_version_save(int, text, boolean, boolean, jsonb, text) from public, anon;
revoke all on function public.admin_preview(text, int[], int[], text[]) from public, anon;
revoke all on function public.admin_stats()               from public, anon;
grant execute on function public.admin_versions()         to authenticated;
grant execute on function public.admin_version_save(int, text, boolean, boolean, jsonb, text) to authenticated;
grant execute on function public.admin_preview(text, int[], int[], text[]) to authenticated;
grant execute on function public.admin_stats()            to authenticated;
