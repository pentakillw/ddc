import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from '@/lib/supabase/config';

export type BannerVariant = 'info' | 'warning' | 'success' | 'critical' | 'promo';
export type BannerPlacement = 'all' | 'public' | 'workspace';

export interface ActiveSiteBanner {
  id: string;
  title: string;
  message: string;
  variant: BannerVariant;
  placement: BannerPlacement;
  cta_label: string | null;
  cta_href: string | null;
  dismissible: boolean;
  priority: number;
}

/**
 * Fetches currently active announcement banners for a given placement ('public' or 'workspace').
 * Gracefully returns [] if Supabase is not configured or migration 0005 is not yet applied.
 */
export async function getActiveSiteBanners(
  scope: 'public' | 'workspace'
): Promise<ActiveSiteBanner[]> {
  const cfg = getSupabaseConfig();
  if (!cfg.isConfigured) return [];

  try {
    const client = createClient(cfg.url, cfg.publishableKey, {
      auth: { persistSession: false },
    });

    const { data, error } = await client
      .from('site_banners')
      .select('id, title, message, variant, placement, cta_label, cta_href, dismissible, priority')
      .eq('is_active', true)
      .in('placement', ['all', scope])
      .order('priority', { ascending: true })
      .order('created_at', { ascending: false })
      .limit(3);

    if (error || !Array.isArray(data)) return [];

    return data.map((row) => ({
      id: String(row.id),
      title: String(row.title),
      message: String(row.message),
      variant: (row.variant as BannerVariant) || 'info',
      placement: (row.placement as BannerPlacement) || 'all',
      cta_label: typeof row.cta_label === 'string' && row.cta_label.trim() ? row.cta_label : null,
      cta_href: typeof row.cta_href === 'string' && row.cta_href.trim() ? row.cta_href : null,
      dismissible: Boolean(row.dismissible),
      priority: Number(row.priority ?? 10),
    }));
  } catch {
    return [];
  }
}
