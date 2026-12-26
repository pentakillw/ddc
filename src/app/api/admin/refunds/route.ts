import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

const createRefundSchema = z.object({
  tenantId: z.string().uuid(),
  invoiceId: z.string().uuid().optional().nullable(),
  amountMxn: z.coerce.number().positive('El monto del reembolso debe ser mayor a 0.'),
  reason: z.string().trim().min(3, 'Indica el motivo del reembolso.').max(500),
  providerReference: z.string().trim().max(120).optional().default(''),
  adminNotes: z.string().trim().max(500).optional().default(''),
});

const patchRefundSchema = z.object({
  refundId: z.string().uuid(),
  status: z.enum(['pending', 'approved', 'processed', 'rejected']),
  providerReference: z.string().trim().max(120).optional(),
  adminNotes: z.string().trim().max(500).optional(),
});

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;

  const [{ data: refunds, error }, { data: orgs }, { data: invoices }] = await Promise.all([
    adminClient.from('refunds').select('*').order('created_at', { ascending: false }).limit(200),
    adminClient.from('organizations').select('id, name'),
    adminClient.from('billing_invoices').select('id, invoice_number'),
  ]);

  if (error) {
    return NextResponse.json(
      { error: error.message || 'No se pudieron cargar los reembolsos.' },
      { status: 500 }
    );
  }

  const orgMap = new Map<string, string>();
  for (const o of orgs ?? []) orgMap.set(String(o.id), String(o.name));

  const invMap = new Map<string, string>();
  for (const i of invoices ?? []) invMap.set(String(i.id), String(i.invoice_number));

  return NextResponse.json({
    refunds: (refunds ?? []).map((r) => ({
      ...r,
      tenant_name: orgMap.get(String(r.tenant_id)) ?? 'Organización',
      invoice_number: r.invoice_id ? invMap.get(String(r.invoice_id)) ?? null : null,
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = createRefundSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos de reembolso inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const d = parsed.data;
  const refundCode = `RMB-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

  const { data: created, error } = await adminClient
    .from('refunds')
    .insert({
      refund_code: refundCode,
      tenant_id: d.tenantId,
      invoice_id: d.invoiceId || null,
      amount_mxn: d.amountMxn,
      currency: 'MXN',
      reason: d.reason,
      status: 'pending',
      provider_reference: d.providerReference || null,
      admin_notes: d.adminNotes || null,
      requested_by_email: admin.email,
    })
    .select('*')
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message || 'No se pudo registrar el reembolso.' },
      { status: 400 }
    );
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'refund',
    targetId: String(created.id),
    action: 'refund_created',
    reason: d.reason,
    afterData: {
      refund_code: refundCode,
      tenant_id: d.tenantId,
      amount_mxn: d.amountMxn,
    },
  });

  return NextResponse.json({ ok: true, refund: created }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = patchRefundSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos.' }, { status: 400 });
  }

  const { admin, adminClient } = auth;
  const { data: existing } = await adminClient
    .from('refunds')
    .select('id, status, invoice_id, refund_code')
    .eq('id', parsed.data.refundId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Reembolso no encontrado.' }, { status: 404 });
  }

  const updates: Record<string, unknown> = {
    status: parsed.data.status,
  };
  if (parsed.data.providerReference !== undefined) {
    updates.provider_reference = parsed.data.providerReference || null;
  }
  if (parsed.data.adminNotes !== undefined) {
    updates.admin_notes = parsed.data.adminNotes || null;
  }
  if (parsed.data.status === 'processed') {
    updates.processed_by_email = admin.email;
    updates.processed_at = new Date().toISOString();
  }

  const { error } = await adminClient
    .from('refunds')
    .update(updates)
    .eq('id', parsed.data.refundId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // If refund is marked processed and linked to an invoice, update invoice status to refunded
  if (parsed.data.status === 'processed' && existing.invoice_id) {
    await adminClient
      .from('billing_invoices')
      .update({ status: 'refunded' })
      .eq('id', existing.invoice_id);
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'refund',
    targetId: parsed.data.refundId,
    action: `refund_${parsed.data.status}`,
    reason: parsed.data.adminNotes || null,
    beforeData: { status: existing.status },
    afterData: updates,
  });

  return NextResponse.json({ ok: true });
}
