import type { Metadata } from 'next';
import Link from 'next/link';
import { FileText, ShieldCheck, ArrowRight } from 'lucide-react';
import { getLegalDocumentServer } from '@/lib/legal-server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Políticas de Uso y Términos del Servicio | DDC',
  description:
    'Políticas de Uso, condiciones de acceso multi-tenant, inmutabilidad de certificados y responsabilidades de cuenta en DDC — Delegación de la Construcción.',
};

export default async function TerminosPage() {
  const doc = await getLegalDocumentServer('terms');
  const legal = {
    ...doc.baseConfig,
    termsVersion: doc.version,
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
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1.5 text-xs font-mono font-semibold uppercase tracking-wider text-amber-300">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Documento Legal · Versión {legal.termsVersion}</span>
          </div>
          <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {doc.title}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-zinc-300">
            {doc.summary ? (
              doc.summary
            ) : (
              <>
                Estas políticas regulan el acceso y uso de la plataforma SaaS{' '}
                <strong className="text-white">{legal.brandName}</strong> para la gestión de
                control de calidad en construcción, laboratorio de materiales y emisión de
                certificados con verificación criptográfica SHA-256 y QR.
              </>
            )}
          </p>
          <dl className="mt-6 grid grid-cols-1 gap-3 rounded-xl border border-white/10 bg-[#0f1115]/80 p-4 text-xs text-zinc-300 sm:grid-cols-3">
            <div>
              <dt className="font-mono uppercase tracking-wider text-zinc-400">Versión vigente</dt>
              <dd className="mt-1 font-semibold text-white">v{legal.termsVersion}</dd>
            </div>
            <div>
              <dt className="font-mono uppercase tracking-wider text-zinc-400">Última actualización</dt>
              <dd className="mt-1 font-semibold text-white">{legal.effectiveDate}</dd>
            </div>
            <div>
              <dt className="font-mono uppercase tracking-wider text-zinc-400">Jurisdicción aplicable</dt>
              <dd className="mt-1 font-semibold text-white">{legal.jurisdiction}</dd>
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
            1. Identificación del Operador y Aceptación
          </h2>
          <p>
            La plataforma es operada por <strong className="text-white">{legal.controllerName}</strong>,
            con domicilio operativo en <strong className="text-white">{legal.controllerAddress}</strong>{' '}
            y canal de contacto oficial en{' '}
            <a
              href={`mailto:${legal.contactEmail}`}
              className="ddc-dark-focus font-medium text-amber-300 underline underline-offset-4 hover:text-amber-200"
            >
              {legal.contactEmail}
            </a>
            . Al crear una cuenta, aceptar expresamente la casilla de conformidad o utilizar el
            sistema, la organización cliente y sus usuarios autorizados aceptan la versión vigente
            de estas Políticas de Uso y del{' '}
            <Link
              href="/privacidad"
              className="ddc-dark-focus font-medium text-amber-300 underline underline-offset-4 hover:text-amber-200"
            >
              Aviso de Privacidad (v{legal.privacyVersion})
            </Link>
            .
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-white">
            2. Cuentas Multi-Tenant, Roles y Seguridad
          </h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              Cada organización opera dentro de un entorno aislado (<em>tenant</em>). El administrador
              o propietario de la organización es responsable de gestionar las altas, bajas y
              permisos granulares de sus usuarios en <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">/settings/roles</code>.
            </li>
            <li>
              Las credenciales de acceso son personales e intransferibles. Los usuarios deben confirmar
              su correo electrónico y mantener la confidencialidad de sus contraseñas.
            </li>
            <li>
              Queda prohibido intentar eludir controles de aislamiento entre organizaciones, realizar
              pruebas de intrusión sin autorización escrita o automatizar extracciones no autorizadas.
            </li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-white">
            3. Integridad de Registros Técnicos y Certificados SHA-256
          </h2>
          <p>
            Los datos técnicos ingresados (inspecciones, muestreos de concreto, ensayos de
            terracerías, reportes de no conformidad RNC y dictámenes) son responsabilidad exclusiva
            de la organización emisora y de sus responsables técnicos.
          </p>
          <p>
            Una vez emitido un certificado con sello criptográfico SHA-256 y código QR, el documento
            adquiere carácter inmutable en la plataforma; cualquier corrección posterior debe
            realizarse mediante una revisión versionada y trazable, preservando el historial de
            auditoría y el estado de vigencia consultable en <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">/verify/[code]</code>.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-white">
            4. Planes Comerciales, Límites y Soporte Controlado
          </h2>
          <p>
            El acceso a funcionalidades y cuotas operativas (obras, frentes, usuarios y volumen
            mensual de certificados) se rige por el plan contratado en{' '}
            <Link
              href="/precios"
              className="ddc-dark-focus font-medium text-amber-300 underline underline-offset-4 hover:text-amber-200"
            >
              /precios
            </Link>
            . La atención de soporte técnico opera bajo el horario laboral controlado publicado en
            zona horaria <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">America/Mexico_City</code>;
            las solicitudes registradas fuera de horario quedan con folio trazable para atención
            en la siguiente apertura.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-white">
            5. Propiedad de Datos, Suspensión y Modificaciones
          </h2>
          <p>
            La organización cliente conserva la titularidad de la información técnica y documental
            que registra en la plataforma. DDC podrá suspender temporalmente una cuenta ante
            incumplimiento grave de estas políticas, uso abusivo o falta de pago conforme al ciclo
            contratado, registrando toda acción administrativa en bitácora de auditoría.
          </p>
          <p>
            Cualquier actualización sustancial a estas Políticas de Uso generará un nuevo número de
            versión y se notificará a los usuarios registrados. Este documento describe condiciones
            operativas estándar y no constituye asesoría jurídica particular.
          </p>
        </section>

        <section className="space-y-3 rounded-xl border border-amber-500/25 bg-[#141821] p-5">
          <h2 className="font-display text-xl font-bold text-white">
            6. Motor Paramétrico de Cálculo y Responsabilidad Normativa
          </h2>
          <p>
            DDC trata los códigos normativos (por ejemplo referencias regionales <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">MX</code>,{' '}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">US</code> o{' '}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">BOTH</code>) exclusivamente
            como metadatos de identificación combinados con parámetros numéricos definidos bajo la
            etiqueta <strong className="text-amber-300">Configurado por la organización</strong>.
          </p>
          <p className="font-medium text-white">
            DDC ejecuta cálculos paramétricos con los criterios definidos por el cliente y no
            reemplaza ni redistribuye normas vigentes.
          </p>
          <p>
            Cada organización y su Responsable Técnico son los únicos responsables de adquirir,
            consultar y verificar la vigencia contractual de las normas aplicables a su obra, así
            como de validar cualquier resultado marcado para revisión humana antes de emitir un
            dictamen o certificado. Editar criterios de proyecto solo aplica a ensayos futuros y
            nunca recalcula retroactivamente certificados sellados con SHA-256.
          </p>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#141821] p-5">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-amber-400 shrink-0" aria-hidden="true" />
            <p className="text-sm text-zinc-200">
              Consulta también cómo protegemos tus datos personales en el Aviso de Privacidad.
            </p>
          </div>
          <Link
            href="/privacidad"
            className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#ea580c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#c2410c]"
          >
            <span>Leer Aviso de Privacidad</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </article>
      )}
    </div>
  );
}
