'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Crown,
  HeartPulse,
  ReceiptText,
  Save,
  Search,
} from 'lucide-react';
import type { CsmAccountRecord, FeedbackSetter } from '../admin-types';

interface CsmSuccessSectionProps {
  accounts: CsmAccountRecord[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setFeedback: FeedbackSetter;
  onRefresh: () => Promise<void>;
}

const LIFECYCLE_LABELS: Record<CsmAccountRecord['lifecycle_stage'], string> = {
  onboarding: 'Onboarding',
  adoption: 'Adopción',
  mature: 'Maduro',
  at_risk: 'En Riesgo',
  expansion: 'Expansión',
  churned: 'Cancelado',
};

export function CsmSuccessSection({
  accounts,
  busy,
  setBusy,
  setFeedback,
  onRefresh,
}: CsmSuccessSectionProps) {
  const [search, setSearch] = useState('');
  const [bandFilter, setBandFilter] = useState<'all' | 'healthy' | 'at_risk' | 'critical'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(accounts[0]?.tenant_id ?? null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((a) => {
      if (bandFilter !== 'all' && a.health_band !== bandFilter) return false;
      if (!q) return true;
      return (
        a.tenant_name.toLowerCase().includes(q) ||
        a.plan_name.toLowerCase().includes(q) ||
        (a.fiscal_rfc ?? '').toLowerCase().includes(q)
      );
    });
  }, [accounts, search, bandFilter]);

  const selected =
    filtered.find((a) => a.tenant_id === selectedId) ?? filtered[0] ?? null;

  // Editable CSM + CFDI 4.0 form for selected account
  const [lifecycleStage, setLifecycleStage] =
    useState<CsmAccountRecord['lifecycle_stage']>('onboarding');
  const [npsScore, setNpsScore] = useState('');
  const [kickoffCompleted, setKickoffCompleted] = useState(false);
  const [trainingCompleted, setTrainingCompleted] = useState(false);
  const [nextQbrAt, setNextQbrAt] = useState('');
  const [successNotes, setSuccessNotes] = useState('');
  const [riskReason, setRiskReason] = useState('');
  const [fiscalRfc, setFiscalRfc] = useState('');
  const [fiscalRazon, setFiscalRazon] = useState('');
  const [fiscalRegimen, setFiscalRegimen] = useState('');
  const [fiscalCp, setFiscalCp] = useState('');
  const [fiscalUsoCfdi, setFiscalUsoCfdi] = useState('G03');

  React.useEffect(() => {
    if (!selected) return;
    setLifecycleStage(selected.lifecycle_stage);
    setNpsScore(selected.nps_score !== null ? String(selected.nps_score) : '');
    setKickoffCompleted(selected.kickoff_completed);
    setTrainingCompleted(selected.training_completed);
    setNextQbrAt(selected.next_qbr_at ?? '');
    setSuccessNotes(selected.success_notes ?? '');
    setRiskReason(selected.risk_reason ?? '');
    setFiscalRfc(selected.fiscal_rfc ?? '');
    setFiscalRazon(selected.fiscal_razon_social ?? '');
    setFiscalRegimen(selected.fiscal_regimen ?? '');
    setFiscalCp(selected.fiscal_cp ?? '');
    setFiscalUsoCfdi(selected.fiscal_uso_cfdi ?? 'G03');
  }, [selected]);

  const healthyCount = accounts.filter((a) => a.health_band === 'healthy').length;
  const atRiskCount = accounts.filter((a) => a.health_band === 'at_risk').length;
  const criticalCount = accounts.filter((a) => a.health_band === 'critical').length;
  const avgOnboarding =
    accounts.length > 0
      ? Math.round(accounts.reduce((s, a) => s + a.onboarding_pct, 0) / accounts.length)
      : 0;

  async function handleSaveCsm(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/csm/accounts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: selected.tenant_id,
          lifecycleStage,
          npsScore: npsScore !== '' ? Number(npsScore) : null,
          kickoffCompleted,
          trainingCompleted,
          nextQbrAt: nextQbrAt || null,
          successNotes,
          riskReason,
          fiscalRfc,
          fiscalRazonSocial: fiscalRazon,
          fiscalRegimen,
          fiscalCp,
          fiscalUsoCfdi,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo guardar perfil CSM.' });
        return;
      }
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `Perfil CSM y datos fiscales de "${selected.tenant_name}" guardados.`,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* CSM Health Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <p className="text-xs font-bold uppercase text-emerald-800">Saludables (≥70)</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-900">{healthyCount}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-xs font-bold uppercase text-amber-800">En Riesgo (40–69)</p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-900">{atRiskCount}</p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
          <p className="text-xs font-bold uppercase text-red-800">Críticos (&lt;40)</p>
          <p className="mt-1 font-display text-2xl font-bold text-red-900">{criticalCount}</p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <p className="text-xs font-bold uppercase text-zinc-500">Onboarding Promedio</p>
          <p className="mt-1 font-display text-2xl font-bold text-zinc-900">{avgOnboarding}%</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cuenta por nombre, plan o RFC..."
            className="min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white pl-9 pr-3 text-sm text-zinc-900"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'Todas'],
              ['healthy', 'Saludables'],
              ['at_risk', 'En Riesgo'],
              ['critical', 'Críticas'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setBandFilter(key)}
              className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold ${
                bandFilter === key
                  ? 'bg-zinc-900 text-white'
                  : 'border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
          No hay cuentas cliente registradas que coincidan con este filtro.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Accounts Health List */}
          <div className="space-y-2.5 lg:col-span-5">
            {filtered.map((acc) => {
              const active = selected?.tenant_id === acc.tenant_id;
              const badgeColor =
                acc.health_band === 'healthy'
                  ? 'bg-emerald-100 text-emerald-800'
                  : acc.health_band === 'at_risk'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-red-100 text-red-800';
              return (
                <button
                  key={acc.tenant_id}
                  type="button"
                  onClick={() => setSelectedId(acc.tenant_id)}
                  className={`w-full rounded-xl border p-4 text-left transition-all ${
                    active
                      ? 'border-orange-500 bg-orange-50/40 shadow-sm'
                      : 'border-zinc-200 bg-white hover:border-zinc-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate font-bold text-zinc-900">{acc.tenant_name}</p>
                        {acc.is_founder ? (
                          <Crown className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                        ) : null}
                      </div>
                      <p className="text-xs text-zinc-500">
                        {acc.plan_name} · {LIFECYCLE_LABELS[acc.lifecycle_stage]}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${badgeColor}`}>
                      {acc.health_score}/100
                    </span>
                  </div>

                  {/* Onboarding progress bar */}
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] text-zinc-500">
                      <span>Onboarding DDC</span>
                      <span className="font-mono font-semibold">{acc.onboarding_pct}%</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
                      <div
                        className="h-full rounded-full bg-orange-600"
                        style={{ width: `${acc.onboarding_pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] text-zinc-500">
                    <span>{acc.projects_count} obras</span>
                    <span>{acc.samples_count} muestreos</span>
                    <span>{acc.certs_count} certs</span>
                    <span>{acc.open_tickets_count} tickets</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: 360° Customer Success & Fiscal Detail */}
          <div className="lg:col-span-7">
            {selected ? (
              <form
                onSubmit={handleSaveCsm}
                className="space-y-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <HeartPulse className="h-5 w-5 text-orange-600" />
                      <h2 className="text-lg font-bold text-zinc-900">{selected.tenant_name}</h2>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Vista 360° CSM · {selected.plan_name} · Salud automática:{' '}
                      <strong>{selected.auto_health_score}/100</strong>
                    </p>
                  </div>
                  <span className="rounded-full bg-zinc-900 px-3 py-1 font-mono text-xs font-bold text-amber-400">
                    Health {selected.health_score}/100
                  </span>
                </div>

                {/* Auto-detected Onboarding Checklist */}
                <div className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-600">
                    Checklist de Onboarding DDC ({selected.onboarding_pct}%)
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                    {[
                      { done: selected.onboarding_steps.accountReady, label: 'Organización creada' },
                      { done: selected.onboarding_steps.hasProject, label: 'Primera obra registrada' },
                      { done: selected.onboarding_steps.hasTeam, label: 'Equipo (2+ usuarios)' },
                      { done: selected.onboarding_steps.hasSample, label: 'Primer muestreo / ensayo' },
                      { done: selected.onboarding_steps.hasCertificate, label: 'Primer Certificado SHA-256' },
                      { done: kickoffCompleted, label: 'Llamada Kickoff CSM' },
                    ].map((st) => (
                      <div key={st.label} className="flex items-center gap-2">
                        {st.done ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Circle className="h-4 w-4 text-zinc-400" />
                        )}
                        <span className={st.done ? 'font-medium text-zinc-900' : 'text-zinc-500'}>
                          {st.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* CSM Controls */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="csm-stage" className="block text-xs font-semibold text-zinc-700">
                      Etapa del Cliente
                    </label>
                    <select
                      id="csm-stage"
                      value={lifecycleStage}
                      onChange={(e) =>
                        setLifecycleStage(e.target.value as CsmAccountRecord['lifecycle_stage'])
                      }
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
                    >
                      {Object.entries(LIFECYCLE_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="csm-nps" className="block text-xs font-semibold text-zinc-700">
                      NPS / Satisfacción (0-10)
                    </label>
                    <input
                      id="csm-nps"
                      type="number"
                      min="0"
                      max="10"
                      value={npsScore}
                      onChange={(e) => setNpsScore(e.target.value)}
                      placeholder="Ej. 9"
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="csm-qbr" className="block text-xs font-semibold text-zinc-700">
                      Próxima revisión (QBR)
                    </label>
                    <input
                      id="csm-qbr"
                      type="date"
                      value={nextQbrAt}
                      onChange={(e) => setNextQbrAt(e.target.value)}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-xs text-zinc-900"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 text-xs font-semibold text-zinc-800">
                    <input
                      type="checkbox"
                      checked={kickoffCompleted}
                      onChange={(e) => setKickoffCompleted(e.target.checked)}
                      className="h-4 w-4 rounded border-zinc-300 text-orange-600"
                    />
                    Llamada de bienvenida (Kickoff) completada
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-zinc-800">
                    <input
                      type="checkbox"
                      checked={trainingCompleted}
                      onChange={(e) => setTrainingCompleted(e.target.checked)}
                      className="h-4 w-4 rounded border-zinc-300 text-orange-600"
                    />
                    Capacitación técnica impartida
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="csm-notes" className="block text-xs font-semibold text-zinc-700">
                      Notas de Éxito / Seguimiento
                    </label>
                    <textarea
                      id="csm-notes"
                      rows={3}
                      value={successNotes}
                      onChange={(e) => setSuccessNotes(e.target.value)}
                      placeholder="Objetivos del cliente, obras próximas, acuerdos..."
                      className="mt-1 w-full rounded-lg border border-zinc-300 p-2.5 text-xs text-zinc-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="csm-risk" className="block text-xs font-semibold text-zinc-700">
                      Motivo de riesgo / alerta churn (si aplica)
                    </label>
                    <textarea
                      id="csm-risk"
                      rows={3}
                      value={riskReason}
                      onChange={(e) => setRiskReason(e.target.value)}
                      placeholder="Baja adopción, pendiente pago, soporte bloqueado..."
                      className="mt-1 w-full rounded-lg border border-zinc-300 p-2.5 text-xs text-zinc-900"
                    />
                  </div>
                </div>

                {/* SAT CFDI 4.0 Fiscal Metadata (Ready for future Stripe + PAC Timbrado) */}
                <div className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                  <div className="flex items-center gap-2">
                    <ReceiptText className="h-4 w-4 text-emerald-600" />
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                      Datos Fiscales SAT CFDI 4.0 (Listos para Timbrado con Stripe)
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={fiscalRfc}
                      onChange={(e) => setFiscalRfc(e.target.value.toUpperCase())}
                      placeholder="RFC (ej. XAXX010101000)"
                      className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-3 font-mono text-xs text-zinc-900"
                    />
                    <input
                      type="text"
                      value={fiscalRazon}
                      onChange={(e) => setFiscalRazon(e.target.value)}
                      placeholder="Razón Social (sin régimen societario)"
                      className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-3 text-xs text-zinc-900"
                    />
                    <input
                      type="text"
                      value={fiscalRegimen}
                      onChange={(e) => setFiscalRegimen(e.target.value)}
                      placeholder="Régimen Fiscal (ej. 601 General de Ley)"
                      className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-3 text-xs text-zinc-900"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={fiscalCp}
                        onChange={(e) => setFiscalCp(e.target.value)}
                        placeholder="C.P. Fiscal"
                        className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-3 font-mono text-xs text-zinc-900"
                      />
                      <input
                        type="text"
                        value={fiscalUsoCfdi}
                        onChange={(e) => setFiscalUsoCfdi(e.target.value.toUpperCase())}
                        placeholder="Uso CFDI (G03)"
                        className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-3 font-mono text-xs text-zinc-900"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  <span>Guardar Expediente CSM y Datos Fiscales</span>
                </button>
              </form>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
