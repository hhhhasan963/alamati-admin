-- ============================================================================
-- لوحة علاماتي: SQL النهائي بأسماء جداولك الفعلية (مبني على قراءة المخطط الحالي).
-- إضافات فقط: لا يعدّل أي جدول أو دالة موجودة. (admins/is_admin/app_whoami منفَّذة مسبقاً.)
-- المتطلب: Edge Function جديدة باسم notify-msg (انظر server/notify-msg/index.ts) + سرّ NOTIFY_SECRET الموجود.
-- ============================================================================

-- ---------- 1) الرسائل وطابور إرسالها ----------
create table if not exists app_private.messages (
  id          uuid primary key default gen_random_uuid(),
  type        text not null check (type in ('announcement','exam','update')),
  title       text not null check (char_length(title) between 3 and 60),
  body        text not null check (char_length(body) between 1 and 400),
  dept_ids    bigint[],
  years       int[],
  students    text[],                -- عناصر 'deptId:universityId'
  push        boolean not null default true,
  expires_at  timestamptz,
  recipients  int not null default 0,
  created_by  uuid not null references auth.users(id),
  created_at  timestamptz not null default now(),
  recalled_at timestamptz
);
create index if not exists messages_created_idx on app_private.messages (created_at desc);
alter table app_private.messages enable row level security;

create table if not exists app_private.message_queue (
  id         bigint generated always as identity primary key,
  message_id uuid not null references app_private.messages(id) on delete cascade,
  token      text not null,
  state      text not null default 'pending' check (state in ('pending','sending','sent')),
  tries      int not null default 0,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at    timestamptz
);
create index if not exists message_queue_state_idx on app_private.message_queue (state, id);
alter table app_private.message_queue enable row level security;

-- ---------- 2) الاستهداف (مصدر واحد للمعاينة والإرسال) ----------
-- سنة الطالب = أعلى study_year بين المواد التي له فيها علامات (تقدير؛ لا يوجد عمود سنة في students).
create or replace function app_private.msg_targets(p_dept_ids bigint[], p_years int[], p_students text[])
returns table (token text)
language sql stable security definer set search_path = ''
as $$
  select distinct t.token
  from app_private.push_tokens t
  join app_private.device_bindings b on b.device_hash = t.device_hash
  where (p_dept_ids is null or b.department_id = any (p_dept_ids))
    and (p_students is null or (b.department_id::text || ':' || b.university_id::text) = any (p_students))
    and (p_years is null or exists (
          select 1
          from marks_db.students s
          join marks_db.marks m   on m.student_id = s.student_id
          join marks_db.files f   on f.file_id = m.file_id
          join marks_db.subjects sb on sb.subject_id = f.subject_id
          where s.department_id = b.department_id and s.university_id = b.university_id
          having max(sb.study_year) = any (p_years)
        ));
$$;
revoke all on function app_private.msg_targets(bigint[], int[], text[]) from public, anon, authenticated;

-- ---------- 3) دوال اللوحة (كلها تتحقق من is_admin()) ----------
create or replace function public.admin_preview(p_type text, p_dept_ids bigint[], p_years int[], p_students text[])
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not app_private.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object('count', (select count(*) from app_private.msg_targets(
    nullif(p_dept_ids,'{}'), nullif(p_years,'{}'), nullif(p_students,'{}'))));
end $$;

create or replace function public.admin_send(
  p_type text, p_title text, p_body text,
  p_dept_ids bigint[], p_years int[], p_students text[],
  p_push boolean, p_expires timestamptz)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_n int := 0;
begin
  if not app_private.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if (select count(*) from app_private.messages where created_by = auth.uid() and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'rate_limited';
  end if;
  if p_years is not null and exists (select 1 from unnest(p_years) y where y not between 1 and 6) then raise exception 'bad_years'; end if;
  if p_students is not null and exists (select 1 from unnest(p_students) s where s !~ '^\d+:\d+$') then raise exception 'bad_students'; end if;

  insert into app_private.messages (type,title,body,dept_ids,years,students,push,expires_at,created_by)
  values (p_type, btrim(p_title), btrim(p_body), nullif(p_dept_ids,'{}'), nullif(p_years,'{}'), nullif(p_students,'{}'),
          coalesce(p_push,true), p_expires, auth.uid())
  returning id into v_id;

  if coalesce(p_push,true) then
    insert into app_private.message_queue (message_id, token)
    select v_id, x.token from app_private.msg_targets(nullif(p_dept_ids,'{}'), nullif(p_years,'{}'), nullif(p_students,'{}')) x;
    get diagnostics v_n = row_count;
    update app_private.messages set recipients = v_n where id = v_id;
  end if;
  return jsonb_build_object('status','ok','id',v_id,'recipients',v_n);
end $$;

create or replace function public.admin_list(p_limit int default 100)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not app_private.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(m) - 'created_by' - 'recalled_at' order by m.created_at desc)
    from (select * from app_private.messages where recalled_at is null
          order by created_at desc limit greatest(1, least(coalesce(p_limit,100), 200))) m), '[]'::jsonb);
end $$;

create or replace function public.admin_recall(p_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  if not app_private.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update app_private.messages set recalled_at = now() where id = p_id and recalled_at is null;
  -- الإشعارات التي لم تُرسل بعد تُلغى؛ ما أُرسل لا يمكن سحبه من الأجهزة.
  delete from app_private.message_queue where message_id = p_id and state = 'pending';
  return jsonb_build_object('status','ok');
end $$;

create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not app_private.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'bound_devices',  (select count(*) from app_private.device_bindings),
    'push_devices',   (select count(*) from app_private.push_tokens),
    'messages_7d',    (select count(*) from app_private.messages where created_at > now() - interval '7 days' and recalled_at is null),
    'latest_version', (select version_name from app_private.app_versions where allowed order by version_code desc limit 1),
    'versions',       '[]'::jsonb);
end $$;

create or replace function public.admin_versions()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not app_private.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'code', v.version_code, 'name', v.version_name, 'allowed', v.allowed, 'mandatory', v.mandatory,
      'links', coalesce(v.links,'{}'::jsonb), 'notes', coalesce(v.notes,''), 'created_at', v.created_at)
      order by v.version_code desc) from app_private.app_versions v), '[]'::jsonb);
end $$;

create or replace function public.admin_version_save(
  p_code int, p_name text, p_allowed boolean, p_mandatory boolean, p_links jsonb, p_notes text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  if not app_private.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_code is null or p_code < 1 or p_code > 99999 then raise exception 'bad_code'; end if;
  if exists (select 1 from jsonb_each_text(coalesce(p_links,'{}'::jsonb)) l where l.value !~* '^https://\S+$') then
    raise exception 'bad_links';
  end if;
  insert into app_private.app_versions (version_code, version_name, allowed, mandatory, links, notes)
  values (p_code, btrim(p_name), coalesce(p_allowed,true), coalesce(p_mandatory,false), coalesce(p_links,'{}'::jsonb), coalesce(p_notes,''))
  on conflict (version_code) do update set version_name = excluded.version_name, allowed = excluded.allowed,
    mandatory = excluded.mandatory, links = excluded.links, notes = excluded.notes;
  return jsonb_build_object('status','ok');
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'admin_preview(text,bigint[],int[],text[])',
    'admin_send(text,text,text,bigint[],int[],text[],boolean,timestamptz)',
    'admin_list(int)','admin_recall(uuid)','admin_stats()','admin_versions()',
    'admin_version_save(int,text,boolean,boolean,jsonb,text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ---------- 4) واجهة Edge Function للإرسال (service_role فقط) ----------
create or replace function public.msg_claim(p_limit int)
returns table (queue_id bigint, token text, type text, title text, body text, message_id uuid)
language plpgsql security definer set search_path = ''
as $$
begin
  return query
  with picked as (
    select q.id from app_private.message_queue q
    where (q.state = 'pending' and q.created_at < now() - interval '3 seconds')
       or (q.state = 'sending' and q.claimed_at < now() - interval '2 minutes')
    order by q.id limit greatest(1, least(p_limit, 2000)) for update skip locked
  ), upd as (
    update app_private.message_queue q set state = 'sending', claimed_at = now(), tries = q.tries + 1
    from picked where q.id = picked.id returning q.*
  )
  select u.id, u.token, m.type, m.title, m.body, m.id
  from upd u join app_private.messages m on m.id = u.message_id
  where m.recalled_at is null and (m.expires_at is null or m.expires_at > now());
end $$;

create or replace function public.msg_done(p_ids bigint[]) returns void language sql security definer set search_path = ''
as $$ update app_private.message_queue set state = 'sent', sent_at = now() where id = any(p_ids) $$;

create or replace function public.msg_retry(p_ids bigint[]) returns void language sql security definer set search_path = ''
as $$ update app_private.message_queue
      set state = case when tries >= 5 then 'sent' else 'pending' end, created_at = now(),
          sent_at = case when tries >= 5 then now() else null end
      where id = any(p_ids) $$;

revoke all on function public.msg_claim(int), public.msg_done(bigint[]), public.msg_retry(bigint[]) from public, anon, authenticated;
grant execute on function public.msg_claim(int), public.msg_done(bigint[]), public.msg_retry(bigint[]) to service_role;

-- ---------- 5) المنبّه: يستدعي notify-msg كل 10 ثوانٍ عند وجود طابور ----------
create or replace function app_private.msg_poll() returns void
language plpgsql security definer set search_path = ''
as $$
declare s text; pending int; n int; i int;
begin
  select count(*) into pending from app_private.message_queue q
  where (q.state = 'pending' and q.created_at < now() - interval '3 seconds')
     or (q.state = 'sending' and q.claimed_at < now() - interval '2 minutes');
  if pending = 0 then return; end if;
  select decrypted_secret into s from vault.decrypted_secrets where name = 'notify_secret';
  if s is null then return; end if;
  n := least(ceil(pending / 500.0)::int, 8);
  for i in 1..n loop
    perform net.http_post(
      url := 'https://mqzgfbxovoopgknbmbfj.supabase.co/functions/v1/notify-msg',
      headers := jsonb_build_object('Content-Type','application/json','x-notify-secret', s),
      body := '{"batch":500}'::jsonb, timeout_milliseconds := 60000);
  end loop;
end $$;

-- select cron.schedule('msg_poll', '10 seconds', 'select app_private.msg_poll()');   -- بعد نشر الدالة
