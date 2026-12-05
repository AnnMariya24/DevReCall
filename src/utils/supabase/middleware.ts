import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Supabase middleware configuration is missing.');
  return { url, key };
}

export async function updateSession(request: NextRequest) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return NextResponse.next({ request });
  }
  const { url, key } = config();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  // getUser validates the access token with Supabase Auth and refreshes the
  // session when needed; getSession alone does not validate the user.
  const { data: { user } } = await supabase.auth.getUser();
  const pathname = request.nextUrl.pathname;
  const publicPath = pathname === '/login' || pathname === '/auth/callback';
  const setupPath = pathname === '/mfa/setup';
  const verifyPath = pathname === '/mfa/verify';

  const redirect = (target: string) => {
    const url = request.nextUrl.clone();
    url.pathname = target;
    url.search = '';
    const redirected = NextResponse.redirect(url);
    for (const cookie of response.cookies.getAll()) redirected.cookies.set(cookie);
    return redirected;
  };

  if (!user) {
    if (publicPath) return response;
    return redirect('/login');
  }

  const [factorsResult, assuranceResult] = await Promise.all([
    supabase.auth.mfa.listFactors(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  if (factorsResult.error || assuranceResult.error || !factorsResult.data || !assuranceResult.data) {
    return new NextResponse('Authentication verification is temporarily unavailable. Please try again.', { status: 503 });
  }
  const hasVerifiedTotp = factorsResult.data.totp.some((factor) => factor.status === 'verified');
  const isAal2 = assuranceResult.data.currentLevel === 'aal2';

  if (!hasVerifiedTotp) {
    if (setupPath) return response;
    return redirect('/mfa/setup');
  }

  if (!isAal2) {
    if (verifyPath) return response;
    return redirect('/mfa/verify');
  }

  if (publicPath || setupPath || verifyPath) return redirect('/');
  return response;
}
