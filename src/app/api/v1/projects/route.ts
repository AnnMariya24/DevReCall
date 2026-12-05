import { NextResponse } from 'next/server';
import { createProject, listProjects, requireUser, serviceErrorResponse } from '@/lib/server/supabase';
import { bearerToken, parseCreateProject, ServiceError } from '@/lib/service-contract';

export const runtime = 'nodejs';

function pagination(request: Request) {
  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get('limit') ?? 50);
  const rawOffset = Number(url.searchParams.get('offset') ?? 0);
  if (!Number.isInteger(rawLimit) || rawLimit < 1 || rawLimit > 100 || !Number.isInteger(rawOffset) || rawOffset < 0 || rawOffset > 10000) {
    throw new ServiceError(400, 'INVALID_PAGINATION', 'Use limit 1–100 and offset 0–10000.');
  }
  return { limit: rawLimit, offset: rawOffset };
}

export async function GET(request: Request) {
  try {
    const token = bearerToken(request);
    await requireUser(request);
    const { limit, offset } = pagination(request);
    const projects = await listProjects(token, limit, offset);
    return NextResponse.json({ data: projects, page: { limit, offset } }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const token = bearerToken(request);
    await requireUser(request);
    const input = parseCreateProject(await request.json());
    const created = await createProject(token, input);
    return NextResponse.json({ data: created }, { status: 201, headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    if (error instanceof SyntaxError) return serviceErrorResponse(new ServiceError(400, 'INVALID_JSON', 'Request body must be valid JSON.'));
    return serviceErrorResponse(error);
  }
}
