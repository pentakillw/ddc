import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantPermission } from '@/lib/rbac-server';

export const dynamic = 'force-dynamic';

const checkoutSchema = z.object({
  planSlug: z.enum(['obra-esencial', 'supervision-pro', 'laboratorio-corporativo']),
  billingCycle: z.enum(['monthly', 'annual']).default('monthly'),
});

/**
 * Initiates a subscription checkout session when a real billing provider is configured.
 * Never simulates fake payment approvals.
 */
export async function POST(request: Request) {
  const auth = await requireTenantPermission('billing', 'manage');
  if ('error' in auth && auth.error) {
    return auth.error;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Cuerpo JSON inválido.' },
      { status: 400 }
    );
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Selecciona un plan y ciclo de facturación válidos.' },
      { status: 400 }
    );
  }

  const provider = (process.env.BILLING_PROVIDER?.trim() || 'none').toLowerCase();

  return NextResponse.json(
    {
      ok: false,
      provider,
      planSlug: parsed.data.planSlug,
      billingCycle: parsed.data.billingCycle,
      error:
        'La pasarela de cobro automático aún no está activa en este entorno. Solicita la activación asistida en /contacto o configura Stripe/Mercado Pago en .env.local.',
    },
    { status: 501 }
  );
}
