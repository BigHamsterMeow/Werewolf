-- 狼人殺連線。資料表完全不對外開放，手機只能呼叫 ww_poll，拿到自己那份畫面。
create table public.ww_rooms(code text primary key, st jsonb not null, ver int not null default 1, at timestamptz not null default now());
create table public.ww_views(tok text primary key, code text not null references public.ww_rooms(code) on delete cascade, pid text not null, view jsonb not null, ver int not null, seen timestamptz not null default now());
create index ww_views_code on public.ww_views(code);
alter table public.ww_rooms enable row level security;
alter table public.ww_views enable row level security;
revoke all on public.ww_rooms, public.ww_views from public, anon, authenticated;
grant all on public.ww_rooms, public.ww_views to service_role;

-- 手機每秒來問一次：有新版本才回傳畫面
create function public.ww_poll(t text, v int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.ww_views; o jsonb;
begin
  select * into r from public.ww_views where tok = t;
  if not found then return jsonb_build_object('gone', 1); end if;
  if r.seen < now() - interval '8 seconds' then update public.ww_views set seen = now() where tok = t; end if;
  select coalesce(jsonb_agg(pid), '[]') into o from public.ww_views where code = r.code and (tok = t or seen > now() - interval '25 seconds');
  return jsonb_build_object('v', r.ver, 'now', floor(extract(epoch from clock_timestamp()) * 1000), 'on', o) || case when r.ver <> v then jsonb_build_object('view', r.view) else '{}'::jsonb end;
end $$;

-- 以下只給伺服器用
create function public.ww_load(c text) returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('st', r.st, 'ver', r.ver, 'toks', (select coalesce(jsonb_agg(jsonb_build_object('tok', tok, 'pid', pid)), '[]') from public.ww_views where code = c)) from public.ww_rooms r where r.code = c $$;
create function public.ww_who(t text) returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('code', code, 'pid', pid) from public.ww_views where tok = t $$;
-- 版本對不上代表有人先存了，回 false 讓伺服器重算
create function public.ww_save(c text, old int, s jsonb, vs jsonb) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if old = 0 then
    delete from public.ww_rooms where at < now() - interval '24 hours';
    if (select count(*) from public.ww_rooms where at > now() - interval '1 hour') > 300 then return false; end if;
    insert into public.ww_rooms(code, st, ver) values (c, s, 1) on conflict do nothing;
  else
    update public.ww_rooms set st = s, ver = ver + 1, at = now() where code = c and ver = old;
  end if;
  if not found then return false; end if;
  delete from public.ww_views where code = c and tok not in (select x->>0 from jsonb_array_elements(vs) x);
  insert into public.ww_views(tok, code, pid, view, ver) select x->>0, c, x->>1, x->2, old + 1 from jsonb_array_elements(vs) x
    on conflict (tok) do update set code = excluded.code, pid = excluded.pid, view = excluded.view, ver = excluded.ver;
  return true;
end $$;
revoke all on function public.ww_poll(text, int), public.ww_load(text), public.ww_who(text), public.ww_save(text, int, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.ww_poll(text, int) to anon, authenticated;
grant execute on function public.ww_load(text), public.ww_who(text), public.ww_save(text, int, jsonb, jsonb) to service_role;
