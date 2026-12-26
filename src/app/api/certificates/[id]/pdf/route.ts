import { NextResponse } from 'next/server';
import { requireTenantUser } from '@/lib/supabase/api-auth';
import { getAppUrl } from '@/lib/supabase/config';
import { generateCertificatePdfBytes } from '@/lib/domain/crypto-cert';
import { SAMPLE_VERDICT_LABELS } from '@/lib/domain/qc-calculations';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantUser();
  if ('error' in auth) return auth.error;
  const { supabase } = auth;

  const { id } = await context.params;
  const { data: cert, error } = await supabase
    .from('certificates')
    .select('*, organizations(name), projects(name, location), samples(folio, type, project_fronts(name))')
    .eq('id', id)
    .single();

  if (error || !cert) {
    return NextResponse.json({ error: 'Certificado no encontrado' }, { status: 404 });
  }

  const orgRaw = cert.organizations as { name?: string } | Array<{ name?: string }> | null;
  const org = Array.isArray(orgRaw) ? orgRaw[0] : orgRaw;
  const projRaw = cert.projects as { name?: string; location?: string } | Array<{ name?: string; location?: string }> | null;
  const proj = Array.isArray(projRaw) ? projRaw[0] : projRaw;
  const sampleRaw = cert.samples as
    | { folio?: string; type?: string; project_fronts?: { name?: string } | Array<{ name?: string }> | null }
    | Array<{ folio?: string; type?: string; project_fronts?: { name?: string } | Array<{ name?: string }> | null }>
    | null;
  const sample = Array.isArray(sampleRaw) ? sampleRaw[0] : sampleRaw;
  const frontObj = sample?.project_fronts
    ? Array.isArray(sample.project_fronts)
      ? sample.project_fronts[0]
      : sample.project_fronts
    : null;

  const payload = (cert.canonical_payload ?? {}) as {
    results?: Array<Record<string, unknown>>;
    rules_snapshot?: {
      standard_code?: string;
      edition_year?: number | null;
      region?: string;
      unit_system?: string;
      custom_reference_label?: string | null;
      criteria_source?: string;
      legal_notice?: string;
    };
    criteria_source?: string;
    legal_notice?: string;
  };
  const resultsSummary = (payload.results ?? []).map((r) => {
    if (r.kind === 'concrete') {
      return {
        label: `${String(r.specimen_code ?? 'Cilindro')} (${String(r.age_days ?? 28)}d)`,
        value: `${String(r.result_fc_kg_cm2 ?? 0)} kg/cm2 (${String(r.result_pct_fc ?? 0)}%)`,
        status: r.pass ? 'CUMPLE' : 'NO CUMPLE',
      };
    }
    return {
      label: String(r.layer_name ?? 'Capa terracería'),
      value: `${String(r.compaction_pct ?? 0)}% GC`,
      status: r.pass ? 'CUMPLE' : 'NO CUMPLE',
    };
  });

  const snap = payload.rules_snapshot;
  const standardReference = snap?.standard_code
    ? `${snap.standard_code}${snap.edition_year ? ` (${snap.edition_year})` : ''}${snap.region ? ` · ${snap.region}` : ''}${snap.unit_system ? ` · ${snap.unit_system === 'imperial' ? 'Imperial' : 'Metrico'}` : ''}${snap.custom_reference_label ? ` · ${snap.custom_reference_label}` : ''}`
    : null;
  const criteriaSource =
    payload.criteria_source ||
    snap?.criteria_source ||
    'Configurado por la organizacion';
  const legalDisclaimer =
    payload.legal_notice ||
    snap?.legal_notice ||
    'DDC ejecuta calculos parametricos con los criterios definidos por el cliente y no reemplaza ni redistribuye normas vigentes.';

  const verifyUrl = `${getAppUrl()}/verify/${cert.verify_token}`;
  const pdfBytes = await generateCertificatePdfBytes({
    certificateCode: cert.certificate_code,
    version: Number(cert.version),
    organizationName: org?.name ?? 'DDC',
    projectName: proj?.name ?? 'Obra',
    projectLocation: proj?.location ?? 'Sin ubicación',
    frontName: frontObj?.name ?? null,
    sampleFolio: sample?.folio ?? '-',
    sampleType: sample?.type ?? 'general',
    verdictLabel: SAMPLE_VERDICT_LABELS[cert.verdict] ?? cert.verdict,
    issuedByName: cert.issued_by_name,
    issuedAtIso: cert.issued_at,
    sha256Hash: cert.sha256_hash,
    verifyUrl,
    resultsSummary,
    standardReference,
    criteriaSource,
    legalDisclaimer,
  });

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${cert.certificate_code}.pdf"`,
      'Cache-Control': 'no-store',
    },
  });
}
