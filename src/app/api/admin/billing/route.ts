import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

const createInvoiceSchema = z.object({
  tenantId: z.string().uuid(),
  concept: z.string().trim().min(3, 'Describe el concepto de la factura.').max(250),
  amountMxn: z.coerce.number().min(0),
  discountMxn: z.coerce.number().min(0).optional().default(0),
  includeIva: z.boolean().optional().default(true),
  status: z.enum(['draft', 'pending', 'paid']).default('pending'),
  paymentMethod: z
    .enum(['transfer', 'card', 'stripe', 'mercadopago', 'manual'])
    .default('transfer'),
  rfc: z.string().trim().max(20).optional().default(''),
  cfdiUuid: z.string().trim().max(64).optional().default(''),
  notes: z.string().trim().max(500).optional().default(''),
});

const patchInvoiceSchema = z.object({
  invoiceId: z.string().uuid(),
  status: z.enum(['draft', 'pending', 'paid', 'void', 'refunded']).optional(),
  cfdiUuid: z.string().trim().max(64).optional(),
  notes: z.string().trim().max(500).optional(),
});

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;

  const [{ data: invoices, error }, { data: orgs }, { data: plans }] = await Promise.all([
    adminClient.from('billing_invoices').select('*').order('issued_at', { ascending: false }).limit(200),
    adminClient.from('organizations').select('id, name'),
    adminClient.from('plans').select('*').order('sort_order', { ascending: true }),
  ]);

  if (error) {
    return NextResponse.json(
      { error: error.message || 'No se pudieron cargar las facturas.' },
      { status: 500 }
    );
  }

  const orgMap = new Map<string, string>();
  for (const o of orgs ?? []) orgMap.set(String(o.id), String(o.name));

  return NextResponse.json({
    invoices: (invoices ?? []).map((inv) => ({
      ...inv,
      tenant_name: orgMap.get(String(inv.tenant_id)) ?? 'Organización',
    })),
    plans: plans ?? [],
  });
}

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = createInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos de factura inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const d = parsed.data;
  const subtotal = Math.max(0, d.amountMxn - d.discountMxn);
  const tax = d.includeIva ? Number((subtotal * 0.16).toFixed(2)) : 0;
  const total = Number((subtotal + tax).toFixed(2));
  const invoiceNumber = `FAC-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

  const { data: created, error } = await adminClient
    .from('billing_invoices')
    .insert({
      invoice_number: invoiceNumber,
      tenant_id: d.tenantId,
      amount_mxn: d.amountMxn,
      discount_mxn: d.discountMxn,
      tax_mxn: tax,
      total_mxn: total,
      currency: 'MXN',
      status: d.status,
      payment_method: d.paymentMethod,
      rfc: d.rfc || null,
      cfdi_uuid: d.cfdiUuid || null,
      concept: d.concept,
      paid_at: d.status === 'paid' ? new Date().toISOString() : null,
      notes: d.notes || null,
    })
    .select('*')
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message || 'No se pudo emitir la factura.' },
      { status: 400 }
    );
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'billing_invoice',
    targetId: String(created.id),
    action: 'invoice_created',
    afterData: {
      invoice_number: invoiceNumber,
      tenant_id: d.tenantId,
      total_mxn: total,
      status: d.status,
    },
  });

  return NextResponse.json({ ok: true, invoice: created }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = patchInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos.' }, { status: 400 });
  }

  const { admin, adminClient } = auth;
  const updates: Record<string, unknown> = {};
  if (parsed.data.status) {
    updates.status = parsed.data.status;
    if (parsed.data.status === 'paid') {
      updates.paid_at = new Date().toISOString();
    }
  }
  if (parsed.data.cfdiUuid !== undefined) {
    updates.cfdi_uuid = parsed.data.cfdiUuid || null;
  }
  if (parsed.data.notes !== undefined) {
    updates.notes = parsed.data.notes || null;
  }

  const { error } = await adminClient
    .from('billing_invoices')
    .update(updates)
    .eq('id', parsed.data.invoiceId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'billing_invoice',
    targetId: parsed.data.invoiceId,
    action: 'invoice_updated',
    afterData: updates,
  });

  return NextResponse.json({ ok: true });
}
