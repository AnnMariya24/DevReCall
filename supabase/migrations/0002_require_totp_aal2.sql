-- Require a verified MFA session (aal2) for all project data and writes.
-- This is a separate migration so it can be applied to projects that already ran 0001.
create or replace function public.is_project_member(target_project uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.project_memberships m
    where m.project_id = target_project
      and m.user_id = (select auth.uid())
      and (select auth.jwt() ->> 'aal') = 'aal2'
  );
$$;

create or replace function public.has_project_role(target_project uuid, allowed public.project_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.project_memberships m
    where m.project_id = target_project
      and m.user_id = (select auth.uid())
      and m.role = any(allowed)
      and (select auth.jwt() ->> 'aal') = 'aal2'
  );
$$;

create or replace function public.create_project_with_owner(
  project_name text,
  project_description text default null,
  project_framework text default null,
  project_platforms text[] default '{}'
) returns public.projects
language plpgsql security definer set search_path = '' as $$
declare created public.projects;
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if (auth.jwt() ->> 'aal') is distinct from 'aal2' then raise exception 'multi-factor authentication required' using errcode = '42501'; end if;
  insert into public.projects(name, description, framework, platforms, created_by)
  values (trim(project_name), project_description, project_framework, coalesce(project_platforms, '{}'), auth.uid())
  returning * into created;
  insert into public.project_memberships(project_id, user_id, role)
  values (created.id, auth.uid(), 'owner');
  insert into public.entity_revisions(project_id, entity_type, entity_id, entity_revision, actor_id, operation, after_value)
  values (created.id, 'project', created.id, 1, auth.uid(), 'create', jsonb_build_object('name', created.name, 'framework', created.framework, 'platforms', created.platforms));
  return created;
end;
$$;

revoke all on function public.is_project_member(uuid), public.has_project_role(uuid, public.project_role[]) from public, anon;
revoke all on function public.create_project_with_owner(text, text, text, text[]) from public, anon;
grant execute on function public.is_project_member(uuid), public.has_project_role(uuid, public.project_role[]) to authenticated;
grant execute on function public.create_project_with_owner(text, text, text, text[]) to authenticated;
