'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FileBadge2,
  Download,
  ExternalLink,
  ShieldCheck,
  GitBranch,
  Plus,
  Lock,
  CreditCard,
} from 'lucide-react';
import { StatusBadge, verdictToTone } from '@/components/ui/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import { SAMPLE_VERDICT_LABELS } from '@/lib/domain/qc-calculations';
import type { CertificateRecord, SampleRecord } from '@/lib/domain/types';

interface CertificatesClientProps {
  initialCertificates: CertificateRecord[];
  samples: SampleRecord[];
  canIssueQrCertificates?: boolean;
  trialDaysRemaining?: number;
  isTrial?: boolean;
}

export function CertificatesClient({
  initialCertificates,
  samples,
  canIssueQrCertificates = false,
  trialDaysRemaining = 0,
  isTrial = true,
}: CertificatesClientProps) {
  const router = useRouter();
  const [certs, setCerts] = useState(initialCertificates);

  useEffect(() => {
    setCerts(initialCertificates);
  }, [initialCertificates]);

  const eligibleSamples = samples.filter(
    (s) => s.status === 'pending_review' || s.status === 'certified'
  );

  const [sampleId, setSampleId] = useState(
    eligibleSamples.find((s) => s.status === 'pending_review')?.id ?? eligibleSamples[0]?.id ?? ''
  );
  const [verdict, setVerdict] = useState<'approved' | 'approved_with_observations' | 'rejected'>(
    'approved'
  );
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  async function handleIssue(e: React.FormEvent, parentCertId?: string, overrideSampleId?: string) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    const targetSampleId = overrideSampleId ?? sampleId;
    const targetSample = samples.find((s) => s.id === targetSampleId);
    const resolvedParentCertId =
      parentCertId ??
      (targetSample?.status === 'certified'
        ? certs.find((c) => c.sample_id === targetSampleId && c.status === 'valid')?.id ??
          certs.find((c) => c.sample_id === targetSampleId)?.id ??
          null
        : null);

    try {
      const res = await fetch('/api/certificates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sample_id: targetSampleId,
          verdict,
          parent_certificate_id: resolvedParentCertId,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'No se pudo emitir el certificado.' });
      } else {
        const created: CertificateRecord = {
          ...json.data,
          project_name:
            json.data.project_name ??
            targetSample?.project_name ??
            'Obra',
        };
        setCerts((prev) => [
          created,
          ...prev.map((c) =>
            resolvedParentCertId && c.id === resolvedParentCertId
              ? { ...c, status: 'superseded' as const }
              : c
          ),
        ]);
        setFeedback({
          type: 'success',
          message: `Certificado ${created.certificate_code} (v${created.version}) sellado con SHA-256.`,
        });
        router.refresh();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Error de red al emitir certificado.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
          MÓDULO M6 · SELLADO CRIPTOGRÁFICO INMUTABLE
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
          Certificados con SHA-256 y QR ({certs.length})
        </h1>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Trial / Unpaid Subscription Lock Card */}
      {!canIssueQrCertificates && (
        <div
          role="region"
          aria-label="Activación requerida para Certificados QR"
          className="rounded-xl border border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50/70 p-5 shadow-sm"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-600/10 text-orange-700 border border-orange-600/20">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-extrabold text-slate-900">
                  Certificados SHA-256 con QR bloqueados en tu prueba gratuita de 7 días
                </h2>
                <p className="text-sm text-slate-700">
                  {isTrial && trialDaysRemaining > 0
                    ? `Te quedan ${trialDaysRemaining} ${trialDaysRemaining === 1 ? 'día' : 'días'} de prueba para explorar proyectos, inspecciones, ensayos y RNC. Para emitir certificados oficiales PDF con huella SHA-256 y verificación QR pública, activa un plan de pago.`
                    : 'Para emitir certificados oficiales PDF con huella SHA-256 y verificación QR pública, activa un plan de suscripción.'}
                </p>
              </div>
            </div>
            <Link
              href="/precios"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-700"
            >
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              <span>Activar plan y desbloquear QR</span>
            </Link>
          </div>
        </div>
      )}

      {/* Emit Form */}
      <form
        onSubmit={(e) => handleIssue(e)}
        className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 ${
          !canIssueQrCertificates ? 'opacity-65' : ''
        }`}
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-orange-600" aria-hidden="true" />
          <h2 className="text-lg font-bold text-slate-900">
            Emitir Certificado Inmutable (JSON Canónico + SHA-256 + PDF/QR)
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="cert-sample" className="block text-xs font-bold uppercase text-slate-700 mb-1">
              Muestreo Listo para Revisión o Enmienda *
            </label>
            <select
              id="cert-sample"
              required
              value={sampleId}
              onChange={(e) => setSampleId(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">
                {eligibleSamples.length > 0
                  ? 'Selecciona un muestreo'
                  : 'No hay muestreos en Pendiente de Revisión'}
              </option>
              {eligibleSamples.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.folio} — {s.element_name} ({s.status === 'certified' ? 'Revisión v2+' : 'Emisión v1'})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="cert-verdict" className="block text-xs font-bold uppercase text-slate-700 mb-1">
              Dictamen Final *
            </label>
            <select
              id="cert-verdict"
              value={verdict}
              onChange={(e) =>
                setVerdict(e.target.value as 'approved' | 'approved_with_observations' | 'rejected')
              }
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="approved">Aprobado</option>
              <option value="approved_with_observations">Con Observaciones</option>
              <option value="rejected">No Conforme (Rechazado)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <p className="text-xs text-slate-600">
              Al emitir, el payload canónico SHA-256 congela{' '}
              <code className="font-mono text-[11px]">rules_snapshot</code> y{' '}
              <code className="font-mono text-[11px]">computed_values</code> (Configurado por la organización).
              Cualquier corrección posterior generará una revisión trazable v2+.
            </p>
            <p className="text-[11px] text-slate-500">
              DDC ejecuta cálculos paramétricos con los criterios definidos por el cliente y no reemplaza ni redistribuye normas vigentes.
            </p>
          </div>
          <button
            type="submit"
            disabled={!canIssueQrCertificates || submitting || !sampleId}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {!canIssueQrCertificates ? (
              <Lock className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Plus className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {!canIssueQrCertificates
                ? 'Requiere plan activo'
                : submitting
                  ? 'Sellando SHA-256...'
                  : 'Emitir Certificado'}
            </span>
          </button>
        </div>
      </form>

      {/* Certificates List: Mobile Cards & Desktop Table */}
      {certs.length === 0 ? (
        <EmptyState
          icon={<FileBadge2 className="h-6 w-6" />}
          title="0 certificados emitidos"
          description="Cuando un muestreo complete sus ensayos y pase a Pendiente de Revisión, podrás emitir su certificado PDF con sello SHA-256 y QR público."
          ctaLabel="Revisar inspecciones"
          ctaHref="/inspections"
        />
      ) : (
        <>
          <div className="space-y-3 lg:hidden">
            {certs.map((cert) => (
              <article key={cert.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-bold text-slate-900">
                      {cert.certificate_code} (v{cert.version})
                    </p>
                    <p className="text-xs text-slate-600">
                      {cert.project_name || 'Obra'} · Emitido por {cert.issued_by_name}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <StatusBadge
                      label={SAMPLE_VERDICT_LABELS[cert.verdict] ?? cert.verdict}
                      tone={verdictToTone(cert.verdict)}
                    />
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        cert.status === 'valid'
                          ? 'text-emerald-700'
                          : cert.status === 'superseded'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }`}
                    >
                      {cert.status === 'valid'
                        ? 'Vigente'
                        : cert.status === 'superseded'
                          ? 'Reemplazado'
                          : 'Revocado'}
                    </span>
                  </div>
                </div>
                <p className="font-mono text-xs text-slate-600 break-all">
                  SHA-256: {cert.sha256_hash.slice(0, 24)}…
                </p>
                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  <a
                    href={`/api/certificates/${cert.id}/pdf`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>PDF</span>
                  </a>
                  <Link
                    href={`/verify/${cert.verify_token}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Verificar QR</span>
                  </Link>
                  {cert.status === 'valid' && (
                    <button
                      type="button"
                      disabled={!canIssueQrCertificates || submitting}
                      onClick={(e) => handleIssue(e, cert.id, cert.sample_id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Revisión v{cert.version + 1}</span>
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>

          <div className="hidden lg:block overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                <tr>
                  <th scope="col" className="px-4 py-3">Certificado / Versión</th>
                  <th scope="col" className="px-4 py-3">Huella SHA-256</th>
                  <th scope="col" className="px-4 py-3">Dictamen</th>
                  <th scope="col" className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {certs.map((cert) => (
                  <tr key={cert.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3.5">
                      <p className="font-mono font-bold text-slate-900">
                        {cert.certificate_code} <span className="text-orange-600">v{cert.version}</span>
                      </p>
                      <p className="text-xs text-slate-600">
                        {cert.project_name || 'Obra'} · {cert.issued_by_name}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-700">
                      {cert.sha256_hash.slice(0, 16)}…
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge
                          label={SAMPLE_VERDICT_LABELS[cert.verdict] ?? cert.verdict}
                          tone={verdictToTone(cert.verdict)}
                        />
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider ${
                            cert.status === 'valid'
                              ? 'text-emerald-700'
                              : cert.status === 'superseded'
                                ? 'text-amber-700'
                                : 'text-red-700'
                          }`}
                        >
                          {cert.status === 'valid'
                            ? 'Vigente'
                            : cert.status === 'superseded'
                              ? 'Reemplazado'
                              : 'Revocado'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <a
                          href={`/api/certificates/${cert.id}/pdf`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>PDF</span>
                        </a>
                        <Link
                          href={`/verify/${cert.verify_token}`}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Verificar</span>
                        </Link>
                        {cert.status === 'valid' && (
                          <button
                            type="button"
                            disabled={!canIssueQrCertificates || submitting}
                            onClick={(e) => handleIssue(e, cert.id, cert.sample_id)}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Revisión v{cert.version + 1}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
