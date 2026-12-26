import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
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
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') as EmailOtpType | null;
  const nextPath = sanitizeNextPath(url.searchParams.get('next'));

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(new URL('/login?error=supabase_unconfigured', url.origin));
  }

  if (!tokenHash || !type) {
    return NextResponse.redirect(
      new URL(
        `/login?error=${encodeURIComponent('Enlace de confirmación incompleto o expirado.')}`,
        url.origin
      )
    );
  }

  const { data, error } = await supabase.auth.verifyOtp({
    type,
    token_hash: tokenHash,
  });

  if (error) {
    return NextResponse.redirect(
      new URL(
        `/login?error=${encodeURIComponent('El enlace de confirmación ha expirado o ya fue utilizado.')}`,
        url.origin
      )
    );
  }

  if (data.user && data.user.email) {
    const meta = data.user.user_metadata ?? {};
    const { data: existingConsent } = await supabase
      .from('user_consents')
      .select('id')
      .eq('user_id', data.user.id)
      .limit(1)
      .maybeSingle();

    if (!existingConsent) {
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

  if (type === 'recovery') {
    return NextResponse.redirect(
      new URL(nextPath === '/dashboard' ? '/reset-password' : nextPath, url.origin)
    );
  }

  await supabase.auth.signOut();
  return NextResponse.redirect(new URL('/login?confirmed=1', url.origin));
}
