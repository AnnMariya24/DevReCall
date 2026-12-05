-- DevRecall v1 service foundation. Apply to a Supabase project with Auth enabled.
create extension if not exists pgcrypto;

create type public.project_role as enum ('owner', 'editor', 'viewer');
create type public.fact_source_kind as enum ('manual', 'detector', 'import');
create type public.fact_state as enum ('current', 'archived');

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  description text,
  framework text,
  platforms text[] not null default '{}',
  created_by uuid not null references auth.users(id) on delete restrict,
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.project_memberships (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.project_role not null,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create table public.project_facts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  key text not null check (key ~ '^[a-z][a-z0-9]*(\\.[a-z][a-zA-Z0-9]*)+$' and char_length(key) <= 120),
  value text not null check (char_length(value) <= 4000),
  value_type text not null default 'string' check (value_type = 'string'),
  source_kind public.fact_source_kind not null,
  source_tool text,
  source_tool_version text,
  source_file text check (source_file is null or (source_file !~ '(^/|^[A-Za-z]:|(^|/)\\.\\.(/|$))' and char_length(source_file) <= 500)),
  state public.fact_state not null default 'current',
  observed_at timestamptz,
  updated_by uuid not null references auth.users(id) on delete restrict,
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, key)
);

create table public.entity_revisions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  entity_type text not null check (entity_type in ('project', 'fact')),
  entity_id uuid not null,
  entity_revision integer not null check (entity_revision > 0),
  actor_id uuid not null references auth.users(id) on delete restrict,
  operation text not null check (operation in ('create', 'update', 'archive')),
  before_value jsonb,
  after_value jsonb,
  created_at timestamptz not null default now(),
  unique (entity_type, entity_id, entity_revision)
);

create index project_memberships_user_idx on public.project_memberships(user_id, project_id);
create index project_facts_project_state_idx on public.project_facts(project_id, state, key);
create index entity_revisions_project_created_idx on public.entity_revisions(project_id, created_at desc);

create function public.is_project_member(target_project uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.project_memberships m
    where m.project_id = target_project and m.user_id = (select auth.uid())
  );
$$;

create function public.has_project_role(target_project uuid, allowed public.project_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.project_memberships m
    where m.project_id = target_project
      and m.user_id = (select auth.uid())
      and m.role = any(allowed)
  );
$$;

alter table public.projects enable row level security;
alter table public.project_memberships enable row level security;
alter table public.project_facts enable row level security;
alter table public.entity_revisions enable row level security;

create policy projects_read_member on public.projects for select
  using (public.is_project_member(id));
create policy projects_create_authenticated on public.projects for insert
  with check (auth.uid() is not null and created_by = auth.uid());
create policy projects_update_editor on public.projects for update
  using (public.has_project_role(id, array['owner','editor']::public.project_role[]))
  with check (public.has_project_role(id, array['owner','editor']::public.project_role[]));

create policy memberships_read_member on public.project_memberships for select
  using (public.is_project_member(project_id));
create policy memberships_creator_owner on public.project_memberships for insert
  with check (
    user_id = auth.uid() and role = 'owner'
    and exists (select 1 from public.projects p where p.id = project_id and p.created_by = auth.uid())
  );

create policy facts_read_member on public.project_facts for select
  using (public.is_project_member(project_id));
create policy facts_create_editor on public.project_facts for insert
  with check (
    public.has_project_role(project_id, array['owner','editor']::public.project_role[])
    and updated_by = auth.uid()
  );
create policy facts_update_editor on public.project_facts for update
  using (public.has_project_role(project_id, array['owner','editor']::public.project_role[]))
  with check (public.has_project_role(project_id, array['owner','editor']::public.project_role[])
    and updated_by = auth.uid());

create policy revisions_read_member on public.entity_revisions for select
  using (public.is_project_member(project_id));
create policy revisions_create_editor on public.entity_revisions for insert
  with check (
    public.has_project_role(project_id, array['owner','editor']::public.project_role[])
    and actor_id = auth.uid()
  );

-- Clients cannot delete revision history or hard-delete project/fact data through RLS.
revoke all on public.projects, public.project_memberships, public.project_facts, public.entity_revisions from anon, authenticated;
grant select on public.projects, public.project_memberships, public.project_facts, public.entity_revisions to authenticated;
grant execute on function public.is_project_member(uuid), public.has_project_role(uuid, public.project_role[]) to authenticated;
revoke all on function public.is_project_member(uuid), public.has_project_role(uuid, public.project_role[]) from public, anon;
revoke all on function public.create_project_with_owner(text, text, text, text[]) from public, anon;

create function public.create_project_with_owner(
  project_name text,
  project_description text default null,
  project_framework text default null,
  project_platforms text[] default '{}'
) returns public.projects
language plpgsql security definer set search_path = '' as $$
declare created public.projects;
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '42501'; end if;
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
grant execute on function public.create_project_with_owner(text, text, text, text[]) to authenticated;
