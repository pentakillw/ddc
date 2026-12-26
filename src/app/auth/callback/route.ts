import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { TERMS_VERSION, PRIVACY_VERSION } from '@/lib/legal';

export const dynamic = 'force-dynamic';

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/dashboard';
  }
  return raw;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const nextPath = sanitizeNextPath(url.searchParams.get('next'));

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(new URL('/login?error=supabase_unconfigured', url.origin));
  }

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(
        new URL(`/login?error=${encodeURIComponent('No se pudo validar el enlace de acceso.')}`, url.origin)
      );
    }

    if (data.user) {
      const meta = data.user.user_metadata ?? {};
      const { data: existingConsent } = await supabase
        .from('user_consents')
        .select('id')
        .eq('user_id', data.user.id)
        .limit(1)
        .maybeSingle();

      if (!existingConsent && data.user.email) {
        await supabase.from('user_consents').insert({
          user_id: data.user.id,
          email: data.user.email.toLowerCase(),
          terms_version:
            typeof meta.terms_version === 'string' ? meta.terms_version : TERMS_VERSION,
          privacy_version:
            typeof meta.privacy_version === 'string' ? meta.privacy_version : PRIVACY_VERSION,
          accepted_at:
            typeof meta.accepted_at === 'string'
              ? meta.accepted_at
              : new Date().toISOString(),
          ip_hash: typeof meta.ip_hash === 'string' ? meta.ip_hash : null,
          user_agent: typeof meta.user_agent === 'string' ? meta.user_agent : null,
        });
      }
    }
  }

  if (nextPath === '/reset-password') {
    return NextResponse.redirect(new URL('/reset-password', url.origin));
  }

  // Email confirmation flow: sign out temporary callback session so the user signs in explicitly on /login
  if (code) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL('/login?confirmed=1', url.origin));
  }

  return NextResponse.redirect(new URL(nextPath, url.origin));
}
