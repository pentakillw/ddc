import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getAppUrl } from '@/lib/supabase/config';
import { generateCertificatePdfBytes } from '@/lib/domain/crypto-cert';
import { SAMPLE_VERDICT_LABELS } from '@/lib/domain/qc-calculations';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase no está configurado para generar PDFs desde base de datos.' },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  const { data: cert, error } = await supabase
    .from('certificates')
    .select('*, organizations(name), projects(name, location), samples(folio, type, project_fronts(name))')
    .eq('id', id)
    .single();

  if (error || !cert) {
    return NextResponse.json({ error: 'Certificado no encontrado' }, { status: 404 });
  }

  const org = cert.organizations as { name?: string } | null;
  const proj = cert.projects as { name?: string; location?: string } | null;
  const sample = cert.samples as { folio?: string; type?: string; project_fronts?: { name?: string } | null } | null;

  const payload = (cert.canonical_payload ?? {}) as { results?: Array<Record<string, unknown>> };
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

  const verifyUrl = `${getAppUrl()}/verify/${cert.verify_token}`;
  const pdfBytes = await generateCertificatePdfBytes({
    certificateCode: cert.certificate_code,
    version: Number(cert.version),
    organizationName: org?.name ?? 'DDC',
    projectName: proj?.name ?? 'Obra',
    projectLocation: proj?.location ?? 'Sin ubicación',
    frontName: sample?.project_fronts?.name ?? null,
    sampleFolio: sample?.folio ?? '-',
    sampleType: sample?.type ?? 'general',
    verdictLabel: SAMPLE_VERDICT_LABELS[cert.verdict] ?? cert.verdict,
    issuedByName: cert.issued_by_name,
    issuedAtIso: cert.issued_at,
    sha256Hash: cert.sha256_hash,
    verifyUrl,
    resultsSummary,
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
