import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, Lock, Mail, ArrowRight } from 'lucide-react';
import { getLegalDocumentServer } from '@/lib/legal-server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Aviso de Privacidad (LFPDPPP) | DDC',
  description:
    'Aviso de Privacidad Integral alineado con la LFPDPPP en México para usuarios y organizaciones de DDC — Delegación de la Construcción.',
};

export default async function PrivacidadPage() {
  const doc = await getLegalDocumentServer('privacy');
  const legal = {
    ...doc.baseConfig,
    privacyVersion: doc.version,
    effectiveDate: doc.effectiveDate,
    controllerName: doc.controllerName,
    controllerAddress: doc.controllerAddress,
    contactEmail: doc.contactEmail,
    privacyEmail: doc.privacyEmail,
  };

  return (
    <div className="bg-[#0f1115] text-zinc-100">
      <section className="border-b border-white/10 bg-[#12151c] py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-mono font-semibold uppercase tracking-wider text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Aviso de Privacidad Integral · Versión {legal.privacyVersion}</span>
          </div>
          <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {doc.title}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-zinc-300">
            {doc.summary ? (
              doc.summary
            ) : (
              <>
                En cumplimiento con los principios de licitud, consentimiento, información, calidad,
                finalidad, lealtad, proporcionalidad y responsabilidad previstos en la Ley Federal de
                Protección de Datos Personales en Posesión de los Particulares (LFPDPPP) en México,
                se pone a disposición el presente Aviso de Privacidad para la plataforma{' '}
                <strong className="text-white">{legal.brandName}</strong>.
              </>
            )}
          </p>
          <dl className="mt-6 grid grid-cols-1 gap-3 rounded-xl border border-white/10 bg-[#0f1115]/80 p-4 text-xs text-zinc-300 sm:grid-cols-3">
            <div>
              <dt className="font-mono uppercase tracking-wider text-zinc-400">Versión vigente</dt>
              <dd className="mt-1 font-semibold text-white">v{legal.privacyVersion}</dd>
            </div>
            <div>
              <dt className="font-mono uppercase tracking-wider text-zinc-400">Fecha de emisión</dt>
              <dd className="mt-1 font-semibold text-white">{legal.effectiveDate}</dd>
            </div>
            <div>
              <dt className="font-mono uppercase tracking-wider text-zinc-400">Contacto de privacidad</dt>
              <dd className="mt-1 font-semibold text-amber-300 break-all">{legal.privacyEmail}</dd>
            </div>
          </dl>
        </div>
      </section>

      {doc.isCustomized ? (
        <article className="mx-auto max-w-4xl space-y-6 px-4 py-14 text-sm leading-relaxed text-zinc-300 sm:px-6 lg:px-8">
          {doc.bodyMarkdown.split(/\n{2,}/).map((block, idx) => {
            const trimmed = block.trim();
            if (trimmed.startsWith('## ')) {
              return (
                <h2 key={idx} className="pt-4 font-display text-xl font-bold text-white">
                  {trimmed.replace(/^##\s+/, '')}
                </h2>
              );
            }
            return (
              <p key={idx} className="whitespace-pre-line">
                {trimmed}
              </p>
            );
          })}
        </article>
      ) : (
      <article className="mx-auto max-w-4xl space-y-10 px-4 py-14 text-sm leading-relaxed text-zinc-300 sm:px-6 lg:px-8">
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-white">
            1. Identidad y Domicilio del Responsable
          </h2>
          <p>
            El responsable del tratamiento de sus datos personales es{' '}
            <strong className="text-white">{legal.controllerName}</strong>, con domicilio en{' '}
            <strong className="text-white">{legal.controllerAddress}</strong> y correo de atención
            en materia de privacidad{' '}
            <a
              href={`mailto:${legal.privacyEmail}`}
              className="ddc-dark-focus font-medium text-amber-300 underline underline-offset-4 hover:text-amber-200"
            >
              {legal.privacyEmail}
            </a>
            .
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-white">
            2. Datos Personales Recabados
          </h2>
          <p>
            Para la operación de cuentas, control de calidad en obra y atención comercial o de
            soporte, podemos recabar únicamente los datos estrictamente necesarios:
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong className="text-white">Datos de identificación y contacto:</strong> nombre
              completo, correo electrónico laboral, teléfono (opcional) y nombre de la organización,
              obra o laboratorio.
            </li>
            <li>
              <strong className="text-white">Datos de cuenta y seguridad:</strong> identificadores
              de sesión, rol dentro de su organización, versión aceptada de políticas legales,
              marca temporal de aceptación, agente de navegador y huella hash de IP (sin exponerla
              en interfaces públicas).
            </li>
            <li>
              <strong className="text-white">Datos operativos y de soporte:</strong> registros
              técnicos de inspecciones, ensayos, certificados emitidos y tickets de soporte con
              evidencia adjunta proporcionada voluntariamente por el usuario.
            </li>
          </ul>
          <p className="text-xs text-zinc-400">
            DDC no solicita ni requiere datos personales sensibles (salud, origen étnico, creencias
            religiosas o afiliación sindical) para la operación de la plataforma.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-white">
            3. Finalidades del Tratamiento
          </h2>
          <p>
            <strong className="text-white">Finalidades primarias (necesarias para el servicio):</strong>
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Crear, autenticar y administrar cuentas multi-tenant y permisos RBAC.</li>
            <li>Enviar correos de confirmación de cuenta, alertas de seguridad y avisos operativos.</li>
            <li>Generar, almacenar y verificar certificados técnicos con sello SHA-256 y QR.</li>
            <li>Atender solicitudes de soporte técnico y consultas comerciales realizadas en la plataforma.</li>
            <li>Cumplir con obligaciones legales y mantener bitácoras de auditoría e integridad.</li>
          </ul>
          <p className="pt-2">
            <strong className="text-white">Finalidades secundarias:</strong> DDC no vende ni
            comercializa bases de datos personales a terceros con fines publicitarios.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-white">
            4. Derechos ARCO y Revocación del Consentimiento
          </h2>
          <p>
            Conforme a la LFPDPPP, usted tiene derecho a ejercer en cualquier momento sus derechos
            de <strong className="text-white">Acceso, Rectificación, Cancelación y Oposición (ARCO)</strong>,
            así como revocar el consentimiento otorgado para el tratamiento de sus datos personales.
          </p>
          <p>
            Para ejercer estos derechos, envíe una solicitud al correo{' '}
            <a
              href={`mailto:${legal.privacyEmail}`}
              className="ddc-dark-focus font-medium text-amber-300 underline underline-offset-4 hover:text-amber-200"
            >
              {legal.privacyEmail}
            </a>{' '}
            indicando su nombre completo, correo registrado en la plataforma, la descripción clara
            del derecho que desea ejercer y los documentos que acrediten su identidad.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-white">
            5. Medidas de Seguridad, Transferencias y Cambios
          </h2>
          <div className="rounded-xl border border-white/10 bg-[#141821] p-4 space-y-2">
            <div className="flex items-center gap-2 text-white font-semibold">
              <Lock className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>Controles técnicos de resguardo</span>
            </div>
            <p className="text-zinc-300">
              Implementamos aislamiento lógico multi-tenant mediante Row Level Security (RLS) en
              PostgreSQL/Supabase, autenticación por sesiones firmadas, almacenamiento privado para
              adjuntos de soporte y bitácoras inmutables de auditoría.
            </p>
          </div>
          <p>
            Solo realizamos transferencias tecnológicas estrictamente necesarias para operar la
            infraestructura contratada (por ejemplo, hospedaje de base de datos, envío de correo
            transaccional o pasarela de pago cuando la organización contrate un plan), bajo
            estándares de confidencialidad y seguridad.
          </p>
          <p>
            Cualquier modificación a este Aviso de Privacidad se publicará en esta misma ruta{' '}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">/privacidad</code>{' '}
            actualizando su número de versión y fecha de vigencia.
          </p>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#141821] p-5">
          <div className="flex items-center gap-3">
            <Mail className="h-5 w-5 text-amber-400 shrink-0" aria-hidden="true" />
            <p className="text-sm text-zinc-200">
              ¿Tienes dudas sobre el tratamiento de datos o deseas ejercer derechos ARCO?
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/terminos"
              className="ddc-dark-focus inline-flex min-h-[44px] items-center rounded-lg border border-white/15 bg-white/5 px-4 text-sm font-semibold text-zinc-100 hover:bg-white/10"
            >
              Ver Políticas de Uso
            </Link>
            <Link
              href="/contacto"
              className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#ea580c] px-4 text-sm font-semibold text-white hover:bg-[#c2410c]"
            >
              <span>Contactar</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </article>
      )}
    </div>
  );
}
