import { NextResponse } from 'next/server';
import { bearerToken, ServiceError, type CreateProjectInput } from '@/lib/service-contract';

type SupabaseUser = { id: string; email?: string };

function config() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new ServiceError(503, 'SERVICE_NOT_CONFIGURED', 'The DevRecall service is not configured.');
  return { url: url.replace(/\/$/, ''), key };
}

async function supabaseFetch(path: string, token: string, init: RequestInit = {}) {
  const { url, key } = config();
  let response: Response;
  try {
    response = await fetch(`${url}${path}`, {
      ...init,
      headers: {
        apikey: key,
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        ...(init.headers ?? {}),
      },
      cache: 'no-store',
    });
  } catch {
    throw new ServiceError(502, 'UPSTREAM_UNAVAILABLE', 'The data service could not be reached.');
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new ServiceError(response.status, response.status === 401 ? 'UNAUTHENTICATED' : 'FORBIDDEN', response.status === 401 ? 'Sign in to continue.' : 'You do not have access to this project.');
    }
    if (response.status === 404) throw new ServiceError(404, 'NOT_FOUND', 'The requested record was not found.');
    if (response.status === 409 || response.status === 412) throw new ServiceError(409, 'REVISION_CONFLICT', 'The project changed. Reload it and retry.');
    // Do not forward provider messages: they may include rejected user input.
    throw new ServiceError(response.status >= 500 ? 502 : 400, 'DATA_REQUEST_FAILED', 'The data service rejected the request.');
  }
  return response;
}

export async function requireUser(request: Request): Promise<SupabaseUser> {
  const token = bearerToken(request);
  const response = await supabaseFetch('/auth/v1/user', token, { headers: {} });
  const user = (await response.json()) as SupabaseUser;
  if (!user?.id) throw new ServiceError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  return user;
}

export async function listProjects(token: string, limit: number, offset: number) {
  const query = new URLSearchParams({ select: 'id,name,description,framework,platforms,created_by,revision,created_at,updated_at', order: 'updated_at.desc', limit: String(limit), offset: String(offset) });
  const response = await supabaseFetch(`/rest/v1/projects?${query}`, token);
  return response.json();
}

export async function createProject(token: string, input: CreateProjectInput) {
  const response = await supabaseFetch('/rest/v1/rpc/create_project_with_owner', token, {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ project_name: input.name, project_description: input.description, project_framework: input.framework, project_platforms: input.platforms }),
  });
  return response.json();
}

export async function getProject(token: string, id: string) {
  const query = new URLSearchParams({ select: 'id,name,description,framework,platforms,created_by,revision,created_at,updated_at', id: `eq.${id}`, limit: '1' });
  const response = await supabaseFetch(`/rest/v1/projects?${query}`, token);
  const rows = (await response.json()) as unknown[];
  if (!rows.length) throw new ServiceError(404, 'NOT_FOUND', 'The requested project was not found.');
  return rows[0];
}

export async function listProjectFacts(token: string, projectId: string, limit: number, offset: number) {
  const query = new URLSearchParams({ select: 'id,project_id,key,value,value_type,source_kind,source_tool,source_tool_version,source_file,state,observed_at,updated_by,revision,created_at,updated_at', project_id: `eq.${projectId}`, state: 'eq.current', order: 'key.asc', limit: String(limit), offset: String(offset) });
  const response = await supabaseFetch(`/rest/v1/project_facts?${query}`, token);
  return response.json();
}

export function serviceErrorResponse(error: unknown) {
  const known = error instanceof ServiceError ? error : new ServiceError(500, 'INTERNAL_ERROR', 'The request could not be completed.');
  return NextResponse.json({ error: { code: known.code, message: known.message } }, { status: known.status });
}
