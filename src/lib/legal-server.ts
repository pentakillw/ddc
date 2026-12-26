import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from '@/lib/supabase/config';
import { getLegalConfig, type LegalEntityConfig } from '@/lib/legal';

export interface ResolvedLegalDocument {
  docType: 'terms' | 'privacy';
  title: string;
  version: string;
  effectiveDate: string;
  controllerName: string;
  controllerAddress: string;
  contactEmail: string;
  privacyEmail: string;
  summary: string | null;
  bodyMarkdown: string;
  isCustomized: boolean;
  baseConfig: LegalEntityConfig;
}

/**
 * Loads the published legal document (terms or privacy) from `legal_documents`
 * and merges it with environment defaults from `getLegalConfig()`.
 */
export async function getLegalDocumentServer(
  docType: 'terms' | 'privacy'
): Promise<ResolvedLegalDocument> {
  const base = getLegalConfig();
  const fallback: ResolvedLegalDocument = {
    docType,
    title:
      docType === 'privacy'
        ? 'Aviso de Privacidad'
        : 'Políticas de Uso y Condiciones del Servicio',
    version: docType === 'privacy' ? base.privacyVersion : base.termsVersion,
    effectiveDate: base.effectiveDate,
    controllerName: base.controllerName,
    controllerAddress: base.controllerAddress,
    contactEmail: base.contactEmail,
    privacyEmail: base.privacyEmail,
    summary: null,
    bodyMarkdown: '',
    isCustomized: false,
    baseConfig: base,
  };

  const cfg = getSupabaseConfig();
  if (!cfg.isConfigured) return fallback;

  try {
    const client = createClient(cfg.url, cfg.publishableKey, {
      auth: { persistSession: false },
    });

    const { data, error } = await client
      .from('legal_documents')
      .select(
        'title, version, effective_date, controller_name, controller_address, contact_email, privacy_email, summary, body_markdown, is_published'
      )
      .eq('doc_type', docType)
      .eq('is_published', true)
      .maybeSingle();

    if (error || !data) return fallback;

    const bodyMarkdown =
      typeof data.body_markdown === 'string' ? data.body_markdown.trim() : '';

    return {
      docType,
      title: (typeof data.title === 'string' && data.title.trim()) || fallback.title,
      version: (typeof data.version === 'string' && data.version.trim()) || fallback.version,
      effectiveDate:
        (typeof data.effective_date === 'string' && data.effective_date.trim()) ||
        fallback.effectiveDate,
      controllerName:
        (typeof data.controller_name === 'string' && data.controller_name.trim()) ||
        fallback.controllerName,
      controllerAddress:
        (typeof data.controller_address === 'string' && data.controller_address.trim()) ||
        fallback.controllerAddress,
      contactEmail:
        (typeof data.contact_email === 'string' && data.contact_email.trim()) ||
        fallback.contactEmail,
      privacyEmail:
        (typeof data.privacy_email === 'string' && data.privacy_email.trim()) ||
        fallback.privacyEmail,
      summary:
        typeof data.summary === 'string' && data.summary.trim() ? data.summary.trim() : null,
      bodyMarkdown,
      isCustomized: bodyMarkdown.length > 0,
      baseConfig: base,
    };
  } catch {
    return fallback;
  }
}
