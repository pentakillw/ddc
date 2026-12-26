import { createSupabaseServerClient } from '@/lib/supabase/server';
import { DEFAULT_PLANS, type PlanDefinition } from '@/lib/pricing';

export async function getActivePlansServer(): Promise<PlanDefinition[]> {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return DEFAULT_PLANS;

    const { data, error } = await supabase
      .from('plans')
      .select(
        'id, slug, name, tagline, monthly_price_mxn, annual_price_mxn, currency, max_projects, max_fronts, max_users, max_certificates_month, support_tier, features, sort_order'
      )
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error || !data || data.length === 0) {
      return DEFAULT_PLANS;
    }

    return data.map((row) => ({
      id: row.id as string,
      slug: row.slug as string,
      name: row.name as string,
      tagline: row.tagline as string,
      monthlyPriceMxn: Number(row.monthly_price_mxn),
      annualPriceMxn: Number(row.annual_price_mxn),
      currency: 'MXN',
      maxProjects: row.max_projects === null ? null : Number(row.max_projects),
      maxFronts: row.max_fronts === null ? null : Number(row.max_fronts),
      maxUsers: row.max_users === null ? null : Number(row.max_users),
      maxCertificatesMonth:
        row.max_certificates_month === null
          ? null
          : Number(row.max_certificates_month),
      supportTier: String(row.support_tier ?? 'Horario laboral CDMX'),
      features: Array.isArray(row.features)
        ? row.features.map((item) => String(item))
        : [],
      highlighted: row.slug === 'supervision-pro',
      sortOrder: Number(row.sort_order ?? 1),
    }));
  } catch {
    return DEFAULT_PLANS;
  }
}
