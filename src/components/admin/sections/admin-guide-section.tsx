'use client';

import React from 'react';
import {
  BookOpen,
  Briefcase,
  Clock,
  Crown,
  HeartPulse,
  Mail,
  Megaphone,
  ReceiptText,
  Scale,
  TicketPercent,
} from 'lucide-react';
import type { AdminSection } from '../admin-types';

interface AdminGuideSectionProps {
  onNavigate: (section: AdminSection) => void;
}

const GUIDE_PLAYBOOKS: Array<{
  title: string;
  section: AdminSection;
  icon: React.ComponentType<{ className?: string }>;
  steps: string[];
}> = [
  {
    title: '1. Flujo CRM Comercial (Prospecto → Cliente Activo)',
    section: 'crm_pipeline',
    icon: Briefcase,
    steps: [
      'Todos los formularios de /contacto y del Chat Público llegan automáticamente a "Prospectos y Contacto".',
      'Haz clic en "Pasar a Pipeline CRM" en cualquier prospecto para crear una Oportunidad con valor en MXN y plan objetivo.',
      'Mueve la oportunidad por las etapas (Calificado → Demo Agendada → Propuesta → Negociación) y registra cada llamada o reunión en "Actividades y Tareas".',
      'Al cerrar la venta, haz clic en "Ganar y Crear Tenant": DDC crea automáticamente la organización, su rol propietario, su suscripción activa y su expediente de Onboarding CSM.',
    ],
  },
  {
    title: '2. Éxito del Cliente (CSM), Health Score y Retención',
    section: 'csm_accounts',
    icon: HeartPulse,
    steps: [
      'El Health Score (0–100) se calcula automáticamente con uso real: obras creadas, equipo, muestreos, certificados emitidos, estado de suscripción y tickets abiertos.',
      'Revisa semanalmente las cuentas "En Riesgo (40–69)" y "Críticas (<40)" para contactarlas antes de que cancelen.',
      'Completa el Checklist de Onboarding (6 pasos), registra su NPS y programa su próxima revisión trimestral (QBR).',
      'Captura desde aquí sus Datos Fiscales SAT CFDI 4.0 (RFC, Razón Social, Régimen, C.P. y Uso CFDI) para que estén listos al activar el timbrado automático con Stripe.',
    ],
  },
  {
    title: '3. Miembros Fundadores (Acceso Ilimitado)',
    section: 'users',
    icon: Crown,
    steps: [
      'Puedes marcar como Fundador tanto a una Organización completa (en "Clientes / Tenants") como a un usuario específico (en "Usuarios y Fundadores").',
      'Los Fundadores ven su insignia en el workspace, nunca ven alertas de vencimiento/pago y pueden emitir Certificados SHA-256 + QR sin restricciones.',
    ],
  },
  {
    title: '4. Facturación, Cupones y Reembolsos',
    section: 'billing',
    icon: ReceiptText,
    steps: [
      'En "Suscripciones y Facturación" ajustas planes/estados y registras facturas con folio, IVA 16%, RFC y UUID CFDI.',
      'En "Cupones y Descuentos" creas códigos por porcentaje o monto fijo MXN y los aplicas a organizaciones con auditoría.',
      'En "Reembolsos" controlas solicitudes (Pendiente → Aprobado → Procesado); al marcar un reembolso como Procesado, la factura vinculada cambia automáticamente a "refunded".',
      'Cuando integres Stripe + un PAC de timbrado SAT (Facturapi / SW / Finkok), el webhook de Stripe consumirá directamente los datos fiscales CFDI 4.0 ya guardados en cada cliente.',
    ],
  },
  {
    title: '5. Soporte, Horarios y Correos Corporativos',
    section: 'schedule',
    icon: Clock,
    steps: [
      'Configura los días y horas de atención (CDMX) y textos SLA en "Horarios de Soporte": se reflejan al instante en el sitio público y dentro de las cuentas.',
      'Atiende tickets en "Tickets y Chats" y envía correos con plantilla oficial DDC desde "Correos y Envíos" (con bitácora completa en email_logs).',
    ],
  },
  {
    title: '6. Banners Superiores y Documentos Legales',
    section: 'banners',
    icon: Megaphone,
    steps: [
      'Publica avisos en "Banners y Avisos" eligiendo si se muestran en el sitio público, dentro del workspace o en ambos.',
      'Actualiza versión, vigencia, responsable legal y contenido del Aviso de Privacidad (/privacidad) y Políticas de Uso (/terminos) en "Políticas y Privacidad".',
    ],
  },
];

export function AdminGuideSection({ onNavigate }: AdminGuideSectionProps) {
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-amber-400">
          <BookOpen className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-zinc-900">
            Manual Operativo del Administrador DDC (CRM + CSM + Backoffice)
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-zinc-600">
            Guía paso a paso para que cualquier integrante de soporte, ventas o administración opere la plataforma completa con trazabilidad y auditoría.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {GUIDE_PLAYBOOKS.map((book) => {
          const Icon = book.icon;
          return (
            <section
              key={book.title}
              className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <Icon className="h-5 w-5 text-orange-600" />
                  <h3 className="text-sm font-bold text-zinc-900">{book.title}</h3>
                </div>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs leading-relaxed text-zinc-700">
                  {book.steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
              </div>
              <div className="mt-4 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => onNavigate(book.section)}
                  className="text-xs font-semibold text-orange-600 hover:text-orange-700"
                >
                  Ir a este módulo →
                </button>
              </div>
            </section>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
        <Scale className="h-4 w-4 shrink-0 text-amber-700" />
        <Mail className="h-4 w-4 shrink-0 text-amber-700" />
        <TicketPercent className="h-4 w-4 shrink-0 text-amber-700" />
        <span>
          <strong>Auditoría Inmutable:</strong> Cada cambio en CRM, CSM, Fundadores, Cupones, Facturación, Reembolsos, Banners y Políticas queda registrado automáticamente en <strong>Sistema y Auditoría</strong>.
        </span>
      </div>
    </div>
  );
}
