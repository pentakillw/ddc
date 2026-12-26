import crypto from 'node:crypto';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Billing webhook endpoint stub (Stripe / Mercado Pago).
 * Production safety rule: NEVER simulates or confirms fake payments.
 * Validates provider configuration and signature header before processing.
 */
export async function POST(request: Request) {
  const provider = (process.env.BILLING_PROVIDER?.trim() || 'none').toLowerCase();

  if (provider === 'none') {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Pasarela de facturación no configurada. Define BILLING_PROVIDER (stripe | mercadopago) y su secreto de webhook en el entorno del servidor.',
      },
      { status: 501 }
    );
  }

  const rawBody = await request.text();

  if (provider === 'stripe') {
    const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    const sigHeader = request.headers.get('stripe-signature');

    if (!secret || secret.includes('YOUR_STRIPE')) {
      return NextResponse.json(
        { ok: false, error: 'STRIPE_WEBHOOK_SECRET no está configurado.' },
        { status: 501 }
      );
    }

    if (!sigHeader) {
      return NextResponse.json(
        { ok: false, error: 'Falta encabezado stripe-signature.' },
        { status: 400 }
      );
    }

    // Minimal HMAC-SHA256 verification scaffold for Stripe v1 signature
    const parts = Object.fromEntries(
      sigHeader.split(',').map((pair) => {
        const [k, v] = pair.split('=');
        return [k?.trim(), v?.trim()];
      })
    );

    if (!parts.t || !parts.v1) {
      return NextResponse.json(
        { ok: false, error: 'Formato de firma Stripe inválido.' },
        { status: 400 }
      );
    }

    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${parts.t}.${rawBody}`)
      .digest('hex');

    const valid =
      expected.length === parts.v1.length &&
      crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1));

    if (!valid) {
      return NextResponse.json(
        { ok: false, error: 'Firma Stripe inválida.' },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        provider: 'stripe',
        error:
          'Firma verificada, pero el procesamiento automático de eventos Stripe requiere habilitar el mapeo de Price IDs en producción.',
      },
      { status: 501 }
    );
  }

  if (provider === 'mercadopago') {
    const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim();
    const xSignature = request.headers.get('x-signature');

    if (!secret || secret.includes('YOUR_MERCADOPAGO')) {
      return NextResponse.json(
        { ok: false, error: 'MERCADOPAGO_WEBHOOK_SECRET no está configurado.' },
        { status: 501 }
      );
    }

    if (!xSignature) {
      return NextResponse.json(
        { ok: false, error: 'Falta encabezado x-signature de Mercado Pago.' },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        provider: 'mercadopago',
        error:
          'Webhook Mercado Pago recibido; completa el mapeo de preapproval_plan_id en producción para activar cobros automáticos.',
      },
      { status: 501 }
    );
  }

  return NextResponse.json(
    { ok: false, error: `Proveedor de facturación no soportado: ${provider}` },
    { status: 400 }
  );
}
