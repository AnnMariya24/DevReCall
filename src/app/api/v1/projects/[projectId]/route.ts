import { NextResponse } from 'next/server';
import { getProject, requireUser, serviceErrorResponse } from '@/lib/server/supabase';
import { bearerToken } from '@/lib/service-contract';

export const runtime = 'nodejs';

export async function GET(request: Request, context: { params: Promise<{ projectId: string }> }) {
  try {
    const token = bearerToken(request);
    await requireUser(request);
    const { projectId } = await context.params;
    const project = await getProject(token, projectId);
    return NextResponse.json({ data: project }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
