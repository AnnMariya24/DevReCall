-- Primary web workspace persistence. Every project record belongs to one user.
-- AAL2 is required so this table follows DevRecall's authenticator policy.
create table if not exists public.workspace_projects (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  updated_at timestamptz not null default now(),
  constraint workspace_project_payload_identity check (
    payload ? 'id' and payload->>'id' = id::text and
    payload ? 'name' and jsonb_typeof(payload->'name') = 'string'
  )
);

create index if not exists workspace_projects_owner_updated_idx
  on public.workspace_projects(owner_id, updated_at desc);

alter table public.workspace_projects enable row level security;

drop policy if exists workspace_projects_owner_all on public.workspace_projects;
create policy workspace_projects_owner_all on public.workspace_projects
  for all to authenticated
  using (owner_id = (select auth.uid()) and (select auth.jwt()->>'aal') = 'aal2')
  with check (owner_id = (select auth.uid()) and (select auth.jwt()->>'aal') = 'aal2');

revoke all on public.workspace_projects from anon, authenticated;
grant select, insert, update, delete on public.workspace_projects to authenticated;
