import { NextResponse } from 'next/server';
import { listProjectFacts, requireUser, serviceErrorResponse } from '@/lib/server/supabase';
import { bearerToken, ServiceError } from '@/lib/service-contract';

export const runtime = 'nodejs';

export async function GET(request: Request, context: { params: Promise<{ projectId: string }> }) {
  try {
    const token = bearerToken(request);
    await requireUser(request);
    const { projectId } = await context.params;
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get('limit') ?? 100);
    const offset = Number(url.searchParams.get('offset') ?? 0);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0 || offset > 10000) {
      throw new ServiceError(400, 'INVALID_PAGINATION', 'Use limit 1–100 and offset 0–10000.');
    }
    const facts = await listProjectFacts(token, projectId, limit, offset);
    return NextResponse.json({ data: facts, page: { limit, offset } }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
