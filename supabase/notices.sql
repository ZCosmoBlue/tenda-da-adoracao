create table public.church_notices(
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(trim(title)) between 1 and 120),
 body text not null check(length(trim(body)) between 1 and 5000),
 category text not null check(category in ('Informativo','Importante','Urgente','Comunicado geral','Manutenção')),
 priority text not null check(priority in ('Normal','Alta','Crítica')),
 audience text not null check(audience in ('public','team','owner','editor')),
 state text not null check(state in ('draft','live','offline')),
 pinned boolean not null default false,
 starts timestamptz not null default now() check(isfinite(starts)),
 expires timestamptz check(isfinite(expires) and expires>starts),
 link text not null default '' check(link='' or (link ~ '^https://[^[:space:]]+$' and length(link)<=1500)),
 mime text, payload text,
 check((mime is null and payload is null) or (mime is not null and payload is not null and length(payload) between 12 and 2097152 and
 case mime when 'image/jpeg' then payload like '/9j/%' when 'image/png' then payload like 'iVBORw0KGgo%' when 'application/pdf' then payload like 'JVBERi0%' else false end)),
 created_by uuid not null default auth.uid(), updated_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 revision int not null default 1
);
create index notices_feed on public.church_notices(pinned desc,starts desc) where state='live';
create table public.church_notice_history(
 id bigint generated always as identity primary key,notice_id uuid not null,actor uuid not null,actor_name text,action text not null,recorded_at timestamptz default now(),snapshot jsonb not null
);
create index notices_history on public.church_notice_history(notice_id,id desc);
create table public.church_notice_reads(
 user_id uuid default auth.uid() references auth.users(id) on delete cascade,
 notice_id uuid references public.church_notices(id) on delete cascade,
 revision int not null, primary key(user_id,notice_id)
);
alter table public.church_notices enable row level security;
alter table public.church_notice_history enable row level security;
alter table public.church_notice_reads enable row level security;
revoke all on public.church_notices,public.church_notice_history,public.church_notice_reads from public,anon,authenticated;
grant select(id,title,body,category,priority,audience,state,pinned,starts,expires,link,mime,payload,revision) on public.church_notices to anon,authenticated;
grant insert(title,body,category,priority,audience,state,pinned,starts,expires,link,mime,payload),update(title,body,category,priority,audience,state,pinned,starts,expires,link,mime,payload),delete on public.church_notices to authenticated;
grant select on public.church_notice_history to authenticated;
grant select,insert,update(revision,user_id,notice_id) on public.church_notice_reads to authenticated;
create policy notice_public on public.church_notices for select to anon,authenticated using(audience='public' and state='live' and starts<=now() and (expires is null or expires>now()));
create policy notice_team on public.church_notices for select to authenticated using(audience in ('team','editor') and state='live' and starts<=now() and (expires is null or expires>now()) and exists(select from church_private.current_account() where role='editor'));
create policy notice_owner on public.church_notices for all to authenticated using(exists(select from church_private.current_account() where role='owner')) with check(exists(select from church_private.current_account() where role='owner'));
create policy notice_audit on public.church_notice_history for select to authenticated using(exists(select from church_private.current_account() where role='owner'));
create policy notice_read on public.church_notice_reads for all to authenticated using(user_id=auth.uid() and exists(select from church_private.current_account()))
 with check(user_id=auth.uid() and exists(select from church_private.current_account()) and exists(select from public.church_notices n where n.id=notice_id and n.revision=church_notice_reads.revision and n.state='live' and n.starts<=now() and (n.expires is null or n.expires>now())));
create function church_private.notice_audit() returns trigger language plpgsql security definer set search_path='' as $$
declare who text; item public.church_notices;
begin
 select name into who from church_private.current_account() where role='owner';
 if not found or auth.uid() is null then raise insufficient_privilege;end if;
 if tg_op='DELETE' then item:=old;
 else
 new.updated_at:=clock_timestamp();new.updated_by:=auth.uid();
 if tg_op='UPDATE' then new.revision:=old.revision+1;end if;
 item:=new;
 end if;
 insert into public.church_notice_history(notice_id,actor,actor_name,action,snapshot)
 values(item.id,auth.uid(),who,tg_op,to_jsonb(item)-'payload');
 return item;
end;$$;
revoke all on function church_private.notice_audit() from public,anon,authenticated;
create trigger notice_audit before insert or update or delete on public.church_notices for each row execute function church_private.notice_audit();
