import { NextResponse } from 'next/server';
import { requireUser, serviceErrorResponse } from '@/lib/server/supabase';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    return NextResponse.json({ id: user.id, email: user.email ?? null }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    return serviceErrorResponse(error);
  }
}
