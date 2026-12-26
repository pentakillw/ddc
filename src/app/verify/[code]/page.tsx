import React from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  ArrowLeft,
  Search,
  Hash,
} from 'lucide-react';
import { DdcLogo } from '@/components/ui/ddc-logo';
import { verifyCertificatePublic } from '@/lib/data/queries';
import {
  generateQrDataUrl,
  verifyCanonicalHash,
} from '@/lib/domain/crypto-cert';
import { getAppUrl } from '@/lib/supabase/config';
import { SAMPLE_VERDICT_LABELS } from '@/lib/domain/qc-calculations';
import { PublicSupportWidget } from '@/components/support/PublicSupportWidget';
import { getSupportScheduleStatusServer } from '@/lib/support-schedule';

export const dynamic = 'force-dynamic';

export default async function PublicVerifyPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const decodedCode = decodeURIComponent(code);
  const isLookupLanding = decodedCode === 'consulta';

  const { configured, record } = isLookupLanding
    ? { configured: true, record: null }
    : await verifyCertificatePublic(decodedCode);

  const hashCheck = record
    ? verifyCanonicalHash(record.canonical_payload, record.sha256_hash)
    : null;

  const isAuthentic =
    Boolean(record) &&
    Boolean(hashCheck?.valid) &&
    record?.status !== 'revoked';

  const verifyUrl = `${getAppUrl()}/verify/${encodeURIComponent(decodedCode)}`;
  const [qrDataUrl, initialSchedule] = await Promise.all([
    record && isAuthentic ? generateQrDataUrl(verifyUrl) : Promise.resolve(null),
    getSupportScheduleStatusServer(),
  ]);

  return (
    <div className="min-h-screen bg-[#f4f5f7] flex flex-col">
      {/* Dark DDC Header */}
      <header className="bg-[#121212] text-white border-b border-zinc-800">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3.5">
          <Link href="/" className="ddc-dark-focus rounded-md min-w-0">
            <span className="sm:hidden">
              <DdcLogo variant="compact" subtitle="VERIFICACIÓN SHA-256" priority />
            </span>
            <span className="hidden sm:inline-flex">
              <DdcLogo variant="horizontal" size="md" priority />
            </span>
          </Link>
          <Link
            href="/dashboard"
            className="ddc-dark-focus inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Ir al panel DDC</span>
          </Link>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 space-y-6">
        {/* Manual Code Lookup Form */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h1 className="text-xl font-extrabold text-slate-900">
            Verificador Público de Integridad de Certificados
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Consulta pública sin inicio de sesión. Escanea el código QR del certificado PDF o
            ingresa el código de verificación para validar su huella criptográfica SHA-256.
          </p>

          <form
            action={async (formData: FormData) => {
              'use server';
              const nextCode = String(formData.get('code') ?? '').trim();
              if (nextCode) {
                const { redirect } = await import('next/navigation');
                redirect(`/verify/${encodeURIComponent(nextCode)}`);
              }
            }}
            className="mt-4 flex flex-col gap-2 sm:flex-row"
          >
            <label htmlFor="verify-code-input" className="sr-only">
              Código de verificación del certificado
            </label>
            <input
              id="verify-code-input"
              name="code"
              type="text"
              required
              minLength={3}
              defaultValue={isLookupLanding ? '' : decodedCode}
              placeholder="Ej. DDC-CERT-YYYYMMDD-XXXXXXXX"
              className="min-h-[44px] flex-1 rounded-lg border border-slate-300 px-3.5 font-mono text-sm"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>Verificar</span>
            </button>
          </form>
        </section>

        {/* Verification Result */}
        {!isLookupLanding && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
            {!configured ? (
              <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                <div>
                  <p className="font-bold">Base de datos Supabase no configurada</p>
                  <p className="mt-1">
                    No es posible consultar el código <code className="font-mono">{decodedCode}</code>{' '}
                    hasta configurar <code className="font-mono">.env.local</code> y aplicar las
                    migraciones de DDC.
                  </p>
                </div>
              </div>
            ) : !record || !isAuthentic ? (
              <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-red-950">
                <ShieldAlert className="h-7 w-7 shrink-0 text-red-700" aria-hidden="true" />
                <div>
                  <h2 className="text-lg font-extrabold">CERTIFICADO NO VÁLIDO O ALTERADO</h2>
                  <p className="mt-1 text-sm">
                    El código <code className="font-mono font-bold">{decodedCode}</code> no existe
                    en el registro oficial, fue revocado o su huella SHA-256 no coincide con el
                    payload canónico original.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="h-8 w-8 shrink-0 text-emerald-700" aria-hidden="true" />
                    <div>
                      <h2 className="text-lg font-extrabold">CERTIFICADO VÁLIDO Y AUTÉNTICO</h2>
                      <p className="text-sm">
                        Coincidencia criptográfica SHA-256 verificada en tiempo real · Revisión{' '}
                        <strong>v{record.version}</strong>
                      </p>
                    </div>
                  </div>
                  {qrDataUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrDataUrl}
                      alt={`Código QR del certificado ${record.certificate_code}`}
                      className="h-24 w-24 rounded-lg border border-emerald-200 bg-white p-1 shrink-0"
                    />
                  )}
                </div>

                {record.status === 'superseded' && record.superseded_by_token && (
                  <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                    <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
                    <p>
                      Existe una enmienda/revisión más reciente de este certificado.{' '}
                      <Link
                        href={`/verify/${encodeURIComponent(record.superseded_by_token)}`}
                        className="font-bold underline"
                      >
                        Consultar revisión vigente →
                      </Link>
                    </p>
                  </div>
                )}

                <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
                  <div className="rounded-lg bg-slate-50 p-3.5 border border-slate-200">
                    <dt className="text-xs font-bold uppercase text-slate-500">Organización</dt>
                    <dd className="mt-1 font-semibold text-slate-900">{record.organization_name}</dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3.5 border border-slate-200">
                    <dt className="text-xs font-bold uppercase text-slate-500">Proyecto / Obra</dt>
                    <dd className="mt-1 font-semibold text-slate-900">
                      {record.project_name} ({record.project_location})
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3.5 border border-slate-200">
                    <dt className="text-xs font-bold uppercase text-slate-500">Folio Certificado / Muestreo</dt>
                    <dd className="mt-1 font-mono font-bold text-slate-900">
                      {record.certificate_code} · {record.sample_folio}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3.5 border border-slate-200">
                    <dt className="text-xs font-bold uppercase text-slate-500">Dictamen Técnico</dt>
                    <dd className="mt-1 font-bold text-emerald-800">
                      {SAMPLE_VERDICT_LABELS[record.verdict] ?? record.verdict}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3.5 border border-slate-200">
                    <dt className="text-xs font-bold uppercase text-slate-500">Responsable Técnico</dt>
                    <dd className="mt-1 font-semibold text-slate-900">{record.issued_by_name}</dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3.5 border border-slate-200">
                    <dt className="text-xs font-bold uppercase text-slate-500">Fecha de Emisión (UTC)</dt>
                    <dd className="mt-1 font-mono text-slate-900">{record.issued_at}</dd>
                  </div>
                </dl>

                <div className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-zinc-100">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                    <Hash className="h-4 w-4" aria-hidden="true" />
                    <span>Huella Criptográfica SHA-256 Verificada</span>
                  </div>
                  <p className="mt-2 font-mono text-xs break-all text-emerald-300">
                    {record.sha256_hash}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1">
                  <p className="font-bold text-slate-900">
                    Criterios de cálculo:{' '}
                    {String(
                      (record.canonical_payload?.criteria_source as string | undefined) ||
                        'Configurado por la organización'
                    )}
                    {(() => {
                      const snap = record.canonical_payload?.rules_snapshot as
                        | { standard_code?: string; edition_year?: number | null; region?: string }
                        | undefined;
                      if (!snap?.standard_code) return '';
                      return ` · Ref: ${snap.standard_code}${snap.edition_year ? ` (${snap.edition_year})` : ''}${snap.region ? ` · ${snap.region}` : ''}`;
                    })()}
                  </p>
                  <p className="text-slate-600">
                    DDC ejecuta cálculos paramétricos con los criterios definidos por el cliente y
                    no reemplaza ni redistribuye normas vigentes.
                  </p>
                </div>
              </>
            )}
          </section>
        )}
      </main>
      <PublicSupportWidget initialSchedule={initialSchedule} />
    </div>
  );
}
