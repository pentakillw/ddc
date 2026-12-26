import { getAppUrl } from '@/lib/supabase/config';
import { getLegalConfig } from '@/lib/legal';

export interface ConfirmationEmailPayload {
  to: string;
  fullName: string;
  organizationName: string;
  confirmationUrl: string;
  termsVersion: string;
  privacyVersion: string;
  acceptedAtIso: string;
}

export interface EmailDispatchResult {
  sent: boolean;
  provider: 'resend' | 'webhook' | 'supabase_default';
  detail: string;
}

export function buildWelcomeConfirmationHtml(payload: ConfirmationEmailPayload): string {
  const appUrl = getAppUrl();
  const legal = getLegalConfig();
  const termsUrl = `${appUrl}/terminos`;
  const privacyUrl = `${appUrl}/privacidad`;

  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Confirma tu cuenta en DDC — Delegación de la Construcción</title>
  </head>
  <body style="margin:0;padding:0;background-color:#0f1115;color:#e4e4e7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#18181b;border:1px solid #27272a;border-radius:14px;overflow:hidden;">
            <tr>
              <td style="padding:28px 32px;border-bottom:1px solid #27272a;background-color:#121212;">
                <img src="${escapeHtml(appUrl)}/images/ddc-logo-horizontal.png" alt="DDC — Delegación de la Construcción" width="220" style="display:block;height:auto;max-width:220px;margin:0 0 14px;" />
                <h1 style="margin:0;font-size:22px;line-height:1.3;color:#ffffff;">
                  Confirma tu correo electrónico
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px;font-size:15px;line-height:1.6;color:#d4d4d8;">
                <p style="margin:0 0 16px;">Hola <strong style="color:#ffffff;">${escapeHtml(payload.fullName)}</strong>,</p>
                <p style="margin:0 0 16px;">
                  Tu cuenta para la organización <strong style="color:#ffffff;">${escapeHtml(payload.organizationName)}</strong> fue creada en <strong>DDC</strong>. Para activar el acceso a tu espacio de trabajo, confirma tu correo electrónico con el siguiente botón:
                </p>
                <p style="margin:24px 0;">
                  <a href="${escapeHtml(payload.confirmationUrl)}" style="display:inline-block;background-color:#ea580c;color:#ffffff;text-decoration:none;font-weight:600;padding:13px 24px;border-radius:8px;font-size:15px;">
                    Confirmar correo electrónico
                  </a>
                </p>
                <p style="margin:0 0 16px;font-size:13px;color:#a1a1aa;">
                  Si el botón no funciona, copia y pega este enlace en tu navegador:<br />
                  <span style="word-break:break-all;color:#fbbf24;">${escapeHtml(payload.confirmationUrl)}</span>
                </p>
                <div style="margin-top:24px;padding:16px;background-color:#121212;border:1px solid #27272a;border-radius:10px;font-size:13px;color:#a1a1aa;">
                  <p style="margin:0 0 8px;color:#e4e4e7;font-weight:600;">Registro de consentimiento legal</p>
                  <p style="margin:0 0 6px;">Fecha de aceptación (UTC): <strong>${escapeHtml(payload.acceptedAtIso)}</strong></p>
                  <p style="margin:0 0 6px;">Políticas de Uso aceptadas: <strong>v${escapeHtml(payload.termsVersion)}</strong> · <a href="${escapeHtml(termsUrl)}" style="color:#fbbf24;">Consultar Políticas de Uso</a></p>
                  <p style="margin:0;">Aviso de Privacidad aceptado: <strong>v${escapeHtml(payload.privacyVersion)}</strong> · <a href="${escapeHtml(privacyUrl)}" style="color:#fbbf24;">Consultar Aviso de Privacidad</a></p>
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;border-top:1px solid #27272a;background-color:#121212;font-size:12px;color:#71717a;">
                <p style="margin:0 0 6px;">${escapeHtml(legal.brandName)} · ${escapeHtml(legal.controllerAddress)}</p>
                <p style="margin:0;">Contacto: ${escapeHtml(legal.contactEmail)} · Privacidad: ${escapeHtml(legal.privacyEmail)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface PasswordResetEmailPayload {
  to: string;
  resetUrl: string;
}

export function buildPasswordResetHtml(payload: PasswordResetEmailPayload): string {
  const legal = getLegalConfig();

  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Restablece tu contraseña en DDC</title>
  </head>
  <body style="margin:0;padding:0;background-color:#0f1115;color:#e4e4e7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#18181b;border:1px solid #27272a;border-radius:14px;overflow:hidden;">
            <tr>
              <td style="padding:28px 32px;border-bottom:1px solid #27272a;background-color:#121212;">
                <img src="${escapeHtml(getAppUrl())}/images/ddc-logo-horizontal.png" alt="DDC — Delegación de la Construcción" width="220" style="display:block;height:auto;max-width:220px;margin:0 0 14px;" />
                <h1 style="margin:0;font-size:22px;line-height:1.3;color:#ffffff;">
                  Restablecer contraseña
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px;font-size:15px;line-height:1.6;color:#d4d4d8;">
                <p style="margin:0 0 16px;">
                  Recibimos una solicitud para restablecer la contraseña de tu cuenta en <strong>DDC</strong>. Haz clic en el botón siguiente para elegir una nueva contraseña:
                </p>
                <p style="margin:24px 0;">
                  <a href="${escapeHtml(payload.resetUrl)}" style="display:inline-block;background-color:#ea580c;color:#ffffff;text-decoration:none;font-weight:600;padding:13px 24px;border-radius:8px;font-size:15px;">
                    Crear nueva contraseña
                  </a>
                </p>
                <p style="margin:0 0 16px;font-size:13px;color:#a1a1aa;">
                  Si el botón no funciona, copia y pega este enlace en tu navegador:<br />
                  <span style="word-break:break-all;color:#fbbf24;">${escapeHtml(payload.resetUrl)}</span>
                </p>
                <p style="margin:0;font-size:13px;color:#a1a1aa;">
                  Si no solicitaste este cambio, puedes ignorar este correo de forma segura; tu contraseña actual no se modificará.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;border-top:1px solid #27272a;background-color:#121212;font-size:12px;color:#71717a;">
                <p style="margin:0;">${escapeHtml(legal.brandName)} · Contacto: ${escapeHtml(legal.contactEmail)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendPasswordResetEmail(
  payload: PasswordResetEmailPayload
): Promise<EmailDispatchResult> {
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.EMAIL_FROM?.trim() || 'DDC <no-reply@ddc-construccion.example>';
  const html = buildPasswordResetHtml(payload);
  const subject = 'Restablece tu contraseña en DDC — Delegación de la Construcción';

  if (resendApiKey && !resendApiKey.includes('YOUR_RESEND')) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [payload.to],
          subject,
          html,
        }),
      });

      if (response.ok) {
        return {
          sent: true,
          provider: 'resend',
          detail: 'Correo de recuperación enviado mediante Resend.',
        };
      }
    } catch {
      // Fallback below
    }
  }

  const emailWebhookUrl = process.env.EMAIL_WEBHOOK_URL?.trim();
  if (emailWebhookUrl && emailWebhookUrl.startsWith('http')) {
    try {
      const response = await fetch(emailWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'password_reset',
          from: fromEmail,
          to: payload.to,
          subject,
          html,
        }),
      });

      if (response.ok) {
        return {
          sent: true,
          provider: 'webhook',
          detail: 'Correo de recuperación despachado mediante EMAIL_WEBHOOK_URL.',
        };
      }
    } catch {
      // Fallback below
    }
  }

  return {
    sent: false,
    provider: 'supabase_default',
    detail: 'Se utilizó el flujo estándar de recuperación de Supabase Auth.',
  };
}

/**
 * Dispatches welcome + confirmation email using Resend API or configured EMAIL_WEBHOOK_URL.
 * Falls back cleanly to Supabase Auth built-in SMTP when neither provider is configured.
 */
export async function sendWelcomeConfirmationEmail(
  payload: ConfirmationEmailPayload
): Promise<EmailDispatchResult> {
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.EMAIL_FROM?.trim() || 'DDC <no-reply@ddc-construccion.example>';
  const html = buildWelcomeConfirmationHtml(payload);
  const subject = 'Confirma tu cuenta en DDC — Delegación de la Construcción';

  if (resendApiKey && !resendApiKey.includes('YOUR_RESEND')) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [payload.to],
          subject,
          html,
        }),
      });

      if (response.ok) {
        return {
          sent: true,
          provider: 'resend',
          detail: 'Correo de confirmación enviado mediante Resend.',
        };
      }
    } catch {
      // Fallback below
    }
  }

  const emailWebhookUrl = process.env.EMAIL_WEBHOOK_URL?.trim();
  if (emailWebhookUrl && emailWebhookUrl.startsWith('http')) {
    try {
      const response = await fetch(emailWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'welcome_confirmation',
          from: fromEmail,
          to: payload.to,
          subject,
          html,
          metadata: {
            fullName: payload.fullName,
            organizationName: payload.organizationName,
            termsVersion: payload.termsVersion,
            privacyVersion: payload.privacyVersion,
            acceptedAtIso: payload.acceptedAtIso,
          },
        }),
      });

      if (response.ok) {
        return {
          sent: true,
          provider: 'webhook',
          detail: 'Correo de confirmación despachado mediante EMAIL_WEBHOOK_URL.',
        };
      }
    } catch {
      // Fallback below
    }
  }

  return {
    sent: false,
    provider: 'supabase_default',
    detail:
      'Se utilizó el flujo estándar de confirmación de Supabase Auth. Configura RESEND_API_KEY o EMAIL_WEBHOOK_URL para correo transaccional personalizado.',
  };
}

export interface PlatformAdminEmailPayload {
  to: string;
  recipientName?: string;
  subject: string;
  message: string;
  category?: 'general' | 'support' | 'billing' | 'founder' | 'coupon' | 'legal';
  ctaLabel?: string;
  ctaUrl?: string;
}

export function buildPlatformAdminEmailHtml(payload: PlatformAdminEmailPayload): string {
  const appUrl = getAppUrl();
  const legal = getLegalConfig();
  const greeting = payload.recipientName
    ? `Hola <strong style="color:#ffffff;">${escapeHtml(payload.recipientName)}</strong>,`
    : 'Hola,';

  const paragraphs = payload.message
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(
      (p) =>
        `<p style="margin:0 0 14px;white-space:pre-line;">${escapeHtml(p)}</p>`
    )
    .join('');

  const ctaBlock =
    payload.ctaLabel && payload.ctaUrl
      ? `<p style="margin:24px 0;"><a href="${escapeHtml(payload.ctaUrl)}" style="display:inline-block;background-color:#ea580c;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px;font-size:14px;">${escapeHtml(payload.ctaLabel)}</a></p>`
      : '';

  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(payload.subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#0f1115;color:#e4e4e7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#18181b;border:1px solid #27272a;border-radius:14px;overflow:hidden;">
            <tr>
              <td style="padding:26px 32px;border-bottom:1px solid #27272a;background-color:#121212;">
                <img src="${escapeHtml(appUrl)}/images/ddc-logo-horizontal.png" alt="DDC — Delegación de la Construcción" width="210" style="display:block;height:auto;max-width:210px;margin:0 0 12px;" />
                <h1 style="margin:0;font-size:20px;line-height:1.3;color:#ffffff;">
                  ${escapeHtml(payload.subject)}
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 32px;font-size:15px;line-height:1.6;color:#d4d4d8;">
                <p style="margin:0 0 16px;">${greeting}</p>
                ${paragraphs}
                ${ctaBlock}
              </td>
            </tr>
            <tr>
              <td style="padding:18px 32px;border-top:1px solid #27272a;background-color:#121212;font-size:12px;color:#71717a;">
                <p style="margin:0 0 4px;">${escapeHtml(legal.brandName)} · Soporte y Administración de Plataforma</p>
                <p style="margin:0;">Contacto: ${escapeHtml(legal.contactEmail)} · Privacidad: ${escapeHtml(legal.privacyEmail)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendPlatformAdminEmail(
  payload: PlatformAdminEmailPayload
): Promise<EmailDispatchResult> {
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.EMAIL_FROM?.trim() || 'DDC Soporte <no-reply@ddc-construccion.example>';
  const html = buildPlatformAdminEmailHtml(payload);

  if (resendApiKey && !resendApiKey.includes('YOUR_RESEND')) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [payload.to],
          subject: payload.subject,
          html,
        }),
      });

      if (response.ok) {
        return {
          sent: true,
          provider: 'resend',
          detail: 'Correo enviado correctamente vía Resend.',
        };
      }
      const errText = await response.text().catch(() => '');
      return {
        sent: false,
        provider: 'resend',
        detail: `Resend respondió ${response.status}: ${errText.slice(0, 180)}`,
      };
    } catch (err) {
      return {
        sent: false,
        provider: 'resend',
        detail: err instanceof Error ? err.message : 'Error de red al contactar Resend.',
      };
    }
  }

  const emailWebhookUrl = process.env.EMAIL_WEBHOOK_URL?.trim();
  if (emailWebhookUrl && emailWebhookUrl.startsWith('http')) {
    try {
      const response = await fetch(emailWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: payload.category || 'general',
          from: fromEmail,
          to: payload.to,
          subject: payload.subject,
          html,
        }),
      });

      if (response.ok) {
        return {
          sent: true,
          provider: 'webhook',
          detail: 'Correo despachado mediante EMAIL_WEBHOOK_URL.',
        };
      }
      return {
        sent: false,
        provider: 'webhook',
        detail: `Webhook respondió con estado ${response.status}.`,
      };
    } catch (err) {
      return {
        sent: false,
        provider: 'webhook',
        detail: err instanceof Error ? err.message : 'Error de red al contactar webhook.',
      };
    }
  }

  return {
    sent: false,
    provider: 'supabase_default',
    detail:
      'No hay RESEND_API_KEY ni EMAIL_WEBHOOK_URL configurado en .env.local; correo registrado en bitácora sin envío externo.',
  };
}
