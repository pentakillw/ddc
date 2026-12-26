export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  // Prefiere la nueva Publishable Key (sb_publishable_...) con fallback temporal a legacy ANON_KEY
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    '';

  const isConfigured =
    Boolean(url) &&
    Boolean(publishableKey) &&
    !url.includes('YOUR_PROJECT_REF') &&
    !publishableKey.includes('YOUR_PUBLISHABLE_KEY') &&
    !publishableKey.includes('YOUR_SUPABASE_ANON_KEY') &&
    url.startsWith('http');

  return {
    url,
    publishableKey,
    isConfigured,
  };
}

export function getAppUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/$/, '');
  }

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) {
    const normalized = vercelProd.startsWith('http') ? vercelProd : `https://${vercelProd}`;
    return normalized.replace(/\/$/, '');
  }

  const vercelPreview = process.env.VERCEL_URL?.trim();
  if (vercelPreview) {
    const normalized = vercelPreview.startsWith('http') ? vercelPreview : `https://${vercelPreview}`;
    return normalized.replace(/\/$/, '');
  }

  return 'http://localhost:3000';
}
