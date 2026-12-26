'use client';

import React, { useState } from 'react';
import {
  CreditCard,
  Plus,
  ReceiptText,
  RotateCcw,
  Tag,
  TicketPercent,
} from 'lucide-react';
import type {
  AdminCoupon,
  AdminCouponRedemption,
  AdminInvoice,
  AdminRefund,
  AdminSubscription,
  AdminTenant,
  FeedbackSetter,
} from '../admin-types';

function formatMxn(v: number) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
  }).format(Number(v || 0));
}

/* ============================================================================
 * 1. BILLING & SUBSCRIPTIONS SECTION
 * ========================================================================== */
interface BillingSectionProps {
  tenants: AdminTenant[];
  subscriptions: AdminSubscription[];
  invoices: AdminInvoice[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setFeedback: FeedbackSetter;
  onRefresh: () => Promise<void>;
}

export function BillingSection({
  tenants,
  subscriptions,
  invoices,
  busy,
  setBusy,
  setFeedback,
  onRefresh,
}: BillingSectionProps) {
  const [subReasons, setSubReasons] = useState<Record<string, string>>({});

  // New invoice state
  const [invTenantId, setInvTenantId] = useState('');
  const [invConcept, setInvConcept] = useState('Suscripción mensual DDC');
  const [invAmount, setInvAmount] = useState('2900');
  const [invDiscount, setInvDiscount] = useState('0');
  const [invRfc, setInvRfc] = useState('');
  const [invCfdi, setInvCfdi] = useState('');
  const [invStatus, setInvStatus] = useState<'pending' | 'paid' | 'draft'>('pending');
  const [invMethod, setInvMethod] = useState<'transfer' | 'card' | 'stripe' | 'mercadopago' | 'manual'>('transfer');

  async function handleUpdateSub(
    sub: AdminSubscription,
    nextStatus: AdminSubscription['status']
  ) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/subscriptions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscriptionId: sub.id,
          status: nextStatus,
          reason: subReasons[sub.id]?.trim() || `Cambio manual a ${nextStatus} desde /admin`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al actualizar suscripción.' });
        return;
      }
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Suscripción actualizada y auditada.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!invTenantId) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/billing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: invTenantId,
          concept: invConcept,
          amountMxn: Number(invAmount),
          discountMxn: Number(invDiscount || 0),
          includeIva: true,
          status: invStatus,
          paymentMethod: invMethod,
          rfc: invRfc,
          cfdiUuid: invCfdi,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo emitir la factura.' });
        return;
      }
      setInvRfc('');
      setInvCfdi('');
      await onRefresh();
      setFeedback({ type: 'ok', text: `Factura ${data.invoice?.invoice_number ?? ''} registrada.` });
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateInvoiceStatus(
    invoiceId: string,
    status: AdminInvoice['status']
  ) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/billing', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceId, status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al actualizar factura.' });
        return;
      }
      await onRefresh();
      setFeedback({ type: 'ok', text: `Estado de factura actualizado a ${status}.` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Subscriptions */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-orange-600" aria-hidden="true" />
          <h2 className="text-base font-bold text-zinc-900">
            Suscripciones Activas ({subscriptions.length})
          </h2>
        </div>

        {subscriptions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
            No hay suscripciones registradas todavía (0).
          </div>
        ) : (
          <>
            <div className="space-y-3 lg:hidden">
              {subscriptions.map((sub) => (
                <article
                  key={`m-sub-${sub.id}`}
                  className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-zinc-900">{sub.tenant_name}</h3>
                      <p className="text-xs text-zinc-500">
                        {sub.plan_name} · {sub.billing_cycle}
                      </p>
                    </div>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                      {sub.status}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500">
                    Vence: {new Date(sub.current_period_end).toLocaleDateString('es-MX')}
                  </p>
                  <input
                    type="text"
                    placeholder="Motivo del cambio (auditoría)"
                    value={subReasons[sub.id] ?? ''}
                    onChange={(e) =>
                      setSubReasons((p) => ({ ...p, [sub.id]: e.target.value }))
                    }
                    className="min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-xs text-zinc-900"
                  />
                  <select
                    aria-label={`Estado suscripción ${sub.tenant_name}`}
                    value={sub.status}
                    disabled={busy}
                    onChange={(e) =>
                      handleUpdateSub(sub, e.target.value as AdminSubscription['status'])
                    }
                    className="min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
                  >
                    <option value="trialing">trialing</option>
                    <option value="active">active</option>
                    <option value="past_due">past_due</option>
                    <option value="paused">paused</option>
                    <option value="canceled">canceled</option>
                  </select>
                </article>
              ))}
            </div>

            <div className="hidden overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm lg:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-bold uppercase text-zinc-500">
                    <th scope="col" className="px-5 py-3.5">Organización</th>
                    <th scope="col" className="px-5 py-3.5">Plan / Ciclo</th>
                    <th scope="col" className="px-5 py-3.5">Vencimiento</th>
                    <th scope="col" className="px-5 py-3.5">Motivo</th>
                    <th scope="col" className="px-5 py-3.5">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {subscriptions.map((sub) => (
                    <tr key={`d-sub-${sub.id}`} className="hover:bg-zinc-50/70">
                      <td className="px-5 py-3.5 font-semibold text-zinc-900">{sub.tenant_name}</td>
                      <td className="px-5 py-3.5 text-zinc-700">
                        {sub.plan_name} · <span className="font-mono text-xs">{sub.billing_cycle}</span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-zinc-600">
                        {new Date(sub.current_period_end).toLocaleDateString('es-MX')}
                      </td>
                      <td className="px-5 py-3.5">
                        <input
                          type="text"
                          placeholder="Motivo de cambio"
                          value={subReasons[sub.id] ?? ''}
                          onChange={(e) =>
                            setSubReasons((p) => ({ ...p, [sub.id]: e.target.value }))
                          }
                          className="min-h-[38px] w-full rounded-lg border border-zinc-300 px-2.5 text-xs text-zinc-900"
                        />
                      </td>
                      <td className="px-5 py-3.5">
                        <select
                          value={sub.status}
                          disabled={busy}
                          onChange={(e) =>
                            handleUpdateSub(sub, e.target.value as AdminSubscription['status'])
                          }
                          className="min-h-[38px] rounded-lg border border-zinc-300 bg-white px-2.5 text-xs font-semibold text-zinc-900"
                        >
                          <option value="trialing">trialing</option>
                          <option value="active">active</option>
                          <option value="past_due">past_due</option>
                          <option value="paused">paused</option>
                          <option value="canceled">canceled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Invoices / Facturación */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ReceiptText className="h-5 w-5 text-emerald-600" aria-hidden="true" />
          <h2 className="text-base font-bold text-zinc-900">
            Facturación y CFDI ({invoices.length})
          </h2>
        </div>

        <form
          onSubmit={handleCreateInvoice}
          className="grid grid-cols-1 gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label htmlFor="inv-tenant" className="block text-xs font-semibold text-zinc-700">
              Cliente / Tenant
            </label>
            <select
              id="inv-tenant"
              required
              value={invTenantId}
              onChange={(e) => setInvTenantId(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
            >
              <option value="">Selecciona organización...</option>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="inv-concept" className="block text-xs font-semibold text-zinc-700">
              Concepto
            </label>
            <input
              id="inv-concept"
              type="text"
              required
              value={invConcept}
              onChange={(e) => setInvConcept(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="inv-amount" className="block text-xs font-semibold text-zinc-700">
              Subtotal MXN (+16% IVA)
            </label>
            <input
              id="inv-amount"
              type="number"
              min="0"
              step="0.01"
              required
              value={invAmount}
              onChange={(e) => setInvAmount(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="inv-discount" className="block text-xs font-semibold text-zinc-700">
              Descuento MXN
            </label>
            <input
              id="inv-discount"
              type="number"
              min="0"
              step="0.01"
              value={invDiscount}
              onChange={(e) => setInvDiscount(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="inv-rfc" className="block text-xs font-semibold text-zinc-700">
              RFC del cliente (opcional)
            </label>
            <input
              id="inv-rfc"
              type="text"
              value={invRfc}
              onChange={(e) => setInvRfc(e.target.value.toUpperCase())}
              placeholder="XAXX010101000"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 font-mono text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="inv-cfdi" className="block text-xs font-semibold text-zinc-700">
              Folio Fiscal CFDI UUID (opcional)
            </label>
            <input
              id="inv-cfdi"
              type="text"
              value={invCfdi}
              onChange={(e) => setInvCfdi(e.target.value)}
              placeholder="UUID timbrado SAT"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 font-mono text-xs text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="inv-method" className="block text-xs font-semibold text-zinc-700">
              Método y estado inicial
            </label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <select
                id="inv-method"
                value={invMethod}
                onChange={(e) =>
                  setInvMethod(e.target.value as 'transfer' | 'card' | 'stripe' | 'mercadopago' | 'manual')
                }
                className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-2 text-xs text-zinc-900"
              >
                <option value="transfer">Transferencia</option>
                <option value="card">Tarjeta</option>
                <option value="stripe">Stripe</option>
                <option value="mercadopago">Mercado Pago</option>
                <option value="manual">Manual</option>
              </select>
              <select
                aria-label="Estado factura"
                value={invStatus}
                onChange={(e) => setInvStatus(e.target.value as 'pending' | 'paid' | 'draft')}
                className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-2 text-xs text-zinc-900"
              >
                <option value="pending">Pendiente</option>
                <option value="paid">Pagada</option>
                <option value="draft">Borrador</option>
              </select>
            </div>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              <span>Registrar factura</span>
            </button>
          </div>
        </form>

        {invoices.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
            No hay facturas registradas todavía (0).
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
            <div className="divide-y divide-zinc-200 lg:hidden">
              {invoices.map((inv) => (
                <article key={`m-inv-${inv.id}`} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-bold text-orange-700">{inv.invoice_number}</p>
                      <p className="font-semibold text-zinc-900">{inv.tenant_name}</p>
                      <p className="text-xs text-zinc-500">{inv.concept}</p>
                    </div>
                    <p className="font-mono text-sm font-bold text-zinc-900">
                      {formatMxn(inv.total_mxn)}
                    </p>
                  </div>
                  <select
                    aria-label={`Estado factura ${inv.invoice_number}`}
                    value={inv.status}
                    disabled={busy}
                    onChange={(e) =>
                      handleUpdateInvoiceStatus(inv.id, e.target.value as AdminInvoice['status'])
                    }
                    className="min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-900"
                  >
                    <option value="draft">draft</option>
                    <option value="pending">pending</option>
                    <option value="paid">paid</option>
                    <option value="void">void</option>
                    <option value="refunded">refunded</option>
                  </select>
                </article>
              ))}
            </div>

            <table className="hidden w-full border-collapse text-left text-sm lg:table">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-bold uppercase text-zinc-500">
                  <th scope="col" className="px-5 py-3.5">Folio / Fecha</th>
                  <th scope="col" className="px-5 py-3.5">Cliente / Concepto</th>
                  <th scope="col" className="px-5 py-3.5">RFC / CFDI</th>
                  <th scope="col" className="px-5 py-3.5">Total MXN</th>
                  <th scope="col" className="px-5 py-3.5">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {invoices.map((inv) => (
                  <tr key={`d-inv-${inv.id}`} className="hover:bg-zinc-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-xs font-bold text-orange-700">{inv.invoice_number}</p>
                      <p className="text-xs text-zinc-500">
                        {new Date(inv.issued_at).toLocaleDateString('es-MX')}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-zinc-900">{inv.tenant_name}</p>
                      <p className="text-xs text-zinc-500">{inv.concept}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-zinc-600">
                      <p>{inv.rfc || '—'}</p>
                      {inv.cfdi_uuid ? <p className="truncate max-w-[160px] text-zinc-400">{inv.cfdi_uuid}</p> : null}
                    </td>
                    <td className="px-5 py-3.5 font-mono font-bold text-zinc-900">
                      {formatMxn(inv.total_mxn)}
                    </td>
                    <td className="px-5 py-3.5">
                      <select
                        value={inv.status}
                        disabled={busy}
                        onChange={(e) =>
                          handleUpdateInvoiceStatus(inv.id, e.target.value as AdminInvoice['status'])
                        }
                        className="min-h-[38px] rounded-lg border border-zinc-300 bg-white px-2.5 text-xs font-semibold text-zinc-900"
                      >
                        <option value="draft">draft</option>
                        <option value="pending">pending</option>
                        <option value="paid">paid</option>
                        <option value="void">void</option>
                        <option value="refunded">refunded</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

/* ============================================================================
 * 2. COUPONS SECTION
 * ========================================================================== */
interface CouponsSectionProps {
  coupons: AdminCoupon[];
  redemptions: AdminCouponRedemption[];
  tenants: AdminTenant[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setFeedback: FeedbackSetter;
  onRefresh: () => Promise<void>;
}

export function CouponsSection({
  coupons,
  redemptions,
  tenants,
  busy,
  setBusy,
  setFeedback,
  onRefresh,
}: CouponsSectionProps) {
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed_mxn'>('percent');
  const [discountValue, setDiscountValue] = useState('25');
  const [maxRedemptions, setMaxRedemptions] = useState('50');
  const [validUntil, setValidUntil] = useState('');

  // Apply coupon form
  const [applyCouponId, setApplyCouponId] = useState('');
  const [applyTenantId, setApplyTenantId] = useState('');
  const [applyNotes, setApplyNotes] = useState('');

  async function handleCreateCoupon(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          code: code.trim().toUpperCase(),
          description: description.trim(),
          discountType,
          discountValue: Number(discountValue),
          maxRedemptions: maxRedemptions ? Number(maxRedemptions) : null,
          validUntil: validUntil || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo crear el cupón.' });
        return;
      }
      setCode('');
      setDescription('');
      await onRefresh();
      setFeedback({ type: 'ok', text: `Cupón ${data.coupon?.code ?? ''} creado correctamente.` });
    } finally {
      setBusy(false);
    }
  }

  async function handleRedeemCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!applyCouponId || !applyTenantId) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'redeem',
          couponId: applyCouponId,
          tenantId: applyTenantId,
          notes: applyNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo aplicar el cupón.' });
        return;
      }
      setApplyNotes('');
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Cupón aplicado a la organización correctamente.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleCoupon(c: AdminCoupon) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/coupons', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ couponId: c.id, isActive: !c.is_active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo actualizar el estado del cupón.' });
        return;
      }
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `Cupón ${c.code} ${!c.is_active ? 'activado' : 'desactivado'}.`,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Create Coupon */}
        <form
          onSubmit={handleCreateCoupon}
          className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <TicketPercent className="h-5 w-5 text-orange-600" />
            <h2 className="text-base font-bold text-zinc-900">Crear Nuevo Cupón</h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="cp-code" className="block text-xs font-semibold text-zinc-700">
                Código del cupón
              </label>
              <input
                id="cp-code"
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="DDC-LANZAMIENTO25"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 font-mono text-sm text-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="cp-type" className="block text-xs font-semibold text-zinc-700">
                Tipo de descuento
              </label>
              <select
                id="cp-type"
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed_mxn')}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
              >
                <option value="percent">Porcentaje (%)</option>
                <option value="fixed_mxn">Monto fijo (MXN)</option>
              </select>
            </div>
            <div>
              <label htmlFor="cp-val" className="block text-xs font-semibold text-zinc-700">
                Valor ({discountType === 'percent' ? '%' : 'MXN'})
              </label>
              <input
                id="cp-val"
                type="number"
                min="1"
                max={discountType === 'percent' ? '100' : undefined}
                required
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="cp-max" className="block text-xs font-semibold text-zinc-700">
                Límite de usos (vacío = ilimitado)
              </label>
              <input
                id="cp-max"
                type="number"
                min="1"
                value={maxRedemptions}
                onChange={(e) => setMaxRedemptions(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="cp-exp" className="block text-xs font-semibold text-zinc-700">
                Válido hasta (opcional)
              </label>
              <input
                id="cp-exp"
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="cp-desc" className="block text-xs font-semibold text-zinc-700">
                Descripción interna
              </label>
              <input
                id="cp-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descuento especial clientes piloto"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            <span>Crear cupón</span>
          </button>
        </form>

        {/* Apply Coupon to Tenant */}
        <form
          onSubmit={handleRedeemCoupon}
          className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <Tag className="h-5 w-5 text-emerald-600" />
            <h2 className="text-base font-bold text-zinc-900">Otorgar Cupón a un Cliente</h2>
          </div>
          <div className="space-y-3">
            <div>
              <label htmlFor="ap-cp" className="block text-xs font-semibold text-zinc-700">
                Cupón activo
              </label>
              <select
                id="ap-cp"
                required
                value={applyCouponId}
                onChange={(e) => setApplyCouponId(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
              >
                <option value="">Selecciona cupón...</option>
                {coupons
                  .filter((c) => c.is_active)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} ({c.discount_type === 'percent' ? `${c.discount_value}%` : formatMxn(c.discount_value)})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label htmlFor="ap-ten" className="block text-xs font-semibold text-zinc-700">
                Organización beneficiaria
              </label>
              <select
                id="ap-ten"
                required
                value={applyTenantId}
                onChange={(e) => setApplyTenantId(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
              >
                <option value="">Selecciona organización...</option>
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ap-notes" className="block text-xs font-semibold text-zinc-700">
                Nota de soporte
              </label>
              <input
                id="ap-notes"
                type="text"
                value={applyNotes}
                onChange={(e) => setApplyNotes(e.target.value)}
                placeholder="Motivo de cortesía o convenio comercial"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
          >
            <span>Aplicar cupón</span>
          </button>
        </form>
      </div>

      {/* Coupons List */}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-3 text-xs font-bold uppercase text-zinc-500">
          Catálogo de Cupones ({coupons.length})
        </div>
        {coupons.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">No hay cupones creados todavía (0).</p>
        ) : (
          <div className="divide-y divide-zinc-200">
            {coupons.map((c) => (
              <div
                key={c.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-zinc-900 px-2.5 py-0.5 font-mono text-xs font-bold text-amber-400">
                      {c.code}
                    </span>
                    <span className="text-sm font-bold text-zinc-900">
                      {c.discount_type === 'percent'
                        ? `${c.discount_value}% OFF`
                        : `${formatMxn(c.discount_value)} OFF`}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        c.is_active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-zinc-200 text-zinc-600'
                      }`}
                    >
                      {c.is_active ? 'Activo' : 'Inactivo'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    {c.description || 'Sin descripción'} · Usos: {c.times_redeemed}
                    {c.max_redemptions ? ` / ${c.max_redemptions}` : ' / ilimitados'}
                    {c.valid_until
                      ? ` · Expira: ${new Date(c.valid_until).toLocaleDateString('es-MX')}`
                      : ''}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggleCoupon(c)}
                  className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
                >
                  {c.is_active ? 'Desactivar' : 'Activar'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Redemptions */}
      {redemptions.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
          <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-3 text-xs font-bold uppercase text-zinc-500">
            Cupones Otorgados Recientemente ({redemptions.length})
          </div>
          <div className="divide-y divide-zinc-200">
            {redemptions.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                <div>
                  <span className="font-mono font-bold text-orange-700">{r.coupon_code}</span>{' '}
                  <span className="font-semibold text-zinc-900">→ {r.tenant_name}</span>
                  {r.notes ? <span className="text-zinc-500"> · {r.notes}</span> : null}
                </div>
                <span className="text-zinc-500">
                  por {r.applied_by_email} · {new Date(r.redeemed_at).toLocaleDateString('es-MX')}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ============================================================================
 * 3. REFUNDS SECTION
 * ========================================================================== */
interface RefundsSectionProps {
  refunds: AdminRefund[];
  tenants: AdminTenant[];
  invoices: AdminInvoice[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setFeedback: FeedbackSetter;
  onRefresh: () => Promise<void>;
}

export function RefundsSection({
  refunds,
  tenants,
  invoices,
  busy,
  setBusy,
  setFeedback,
  onRefresh,
}: RefundsSectionProps) {
  const [tenantId, setTenantId] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [amountMxn, setAmountMxn] = useState('');
  const [reason, setReason] = useState('');
  const [providerRef, setProviderRef] = useState('');

  async function handleCreateRefund(e: React.FormEvent) {
    e.preventDefault();
    if (!tenantId || !amountMxn || !reason.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/refunds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          invoiceId: invoiceId || null,
          amountMxn: Number(amountMxn),
          reason: reason.trim(),
          providerReference: providerRef.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo registrar el reembolso.' });
        return;
      }
      setAmountMxn('');
      setReason('');
      setProviderRef('');
      await onRefresh();
      setFeedback({ type: 'ok', text: `Reembolso ${data.refund?.refund_code ?? ''} registrado.` });
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateRefund(
    refundId: string,
    status: AdminRefund['status']
  ) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/refunds', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refundId, status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al actualizar reembolso.' });
        return;
      }
      await onRefresh();
      setFeedback({ type: 'ok', text: `Reembolso actualizado a estado "${status}".` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreateRefund}
        className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
      >
        <div className="flex items-center gap-2">
          <RotateCcw className="h-5 w-5 text-orange-600" />
          <h2 className="text-base font-bold text-zinc-900">Registrar Solicitud de Reembolso</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="ref-tenant" className="block text-xs font-semibold text-zinc-700">
              Organización
            </label>
            <select
              id="ref-tenant"
              required
              value={tenantId}
              onChange={(e) => {
                setTenantId(e.target.value);
                setInvoiceId('');
              }}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
            >
              <option value="">Selecciona cliente...</option>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ref-inv" className="block text-xs font-semibold text-zinc-700">
              Factura vinculada (opcional)
            </label>
            <select
              id="ref-inv"
              value={invoiceId}
              onChange={(e) => setInvoiceId(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
            >
              <option value="">Sin factura específica</option>
              {invoices
                .filter((i) => !tenantId || i.tenant_id === tenantId)
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.invoice_number} ({formatMxn(i.total_mxn)})
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label htmlFor="ref-amt" className="block text-xs font-semibold text-zinc-700">
              Monto a reembolsar (MXN)
            </label>
            <input
              id="ref-amt"
              type="number"
              min="1"
              step="0.01"
              required
              value={amountMxn}
              onChange={(e) => setAmountMxn(e.target.value)}
              placeholder="2900.00"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="ref-prov" className="block text-xs font-semibold text-zinc-700">
              Referencia bancaria / Stripe
            </label>
            <input
              id="ref-prov"
              type="text"
              value={providerRef}
              onChange={(e) => setProviderRef(e.target.value)}
              placeholder="re_... o SPEI"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 font-mono text-xs text-zinc-900"
            />
          </div>
        </div>
        <div>
          <label htmlFor="ref-reason" className="block text-xs font-semibold text-zinc-700">
            Motivo del reembolso
          </label>
          <input
            id="ref-reason"
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Cobro duplicado, cancelación dentro de garantía, ajuste comercial..."
            className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          <span>Registrar reembolso</span>
        </button>
      </form>

      {refunds.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
          No hay reembolsos registrados todavía (0).
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
          <div className="divide-y divide-zinc-200">
            {refunds.map((r) => (
              <div
                key={r.id}
                className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-orange-700">
                      {r.refund_code}
                    </span>
                    <span className="font-bold text-zinc-900">{r.tenant_name}</span>
                    <span className="font-mono text-sm font-bold text-zinc-900">
                      {formatMxn(r.amount_mxn)}
                    </span>
                    {r.invoice_number ? (
                      <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-[11px] text-zinc-600">
                        {r.invoice_number}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-zinc-600">{r.reason}</p>
                  <p className="text-[11px] text-zinc-400">
                    Creado {new Date(r.created_at).toLocaleString('es-MX')}
                    {r.provider_reference ? ` · Ref: ${r.provider_reference}` : ''}
                    {r.processed_by_email ? ` · Procesado por ${r.processed_by_email}` : ''}
                  </p>
                </div>
                <select
                  aria-label={`Estado reembolso ${r.refund_code}`}
                  value={r.status}
                  disabled={busy}
                  onChange={(e) =>
                    handleUpdateRefund(r.id, e.target.value as AdminRefund['status'])
                  }
                  className="min-h-[42px] rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-900"
                >
                  <option value="pending">Pendiente</option>
                  <option value="approved">Aprobado</option>
                  <option value="processed">Procesado (Reembolsado)</option>
                  <option value="rejected">Rechazado</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
