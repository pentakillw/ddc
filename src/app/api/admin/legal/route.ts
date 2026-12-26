import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';
import { getLegalDocumentServer } from '@/lib/legal-server';

export const dynamic = 'force-dynamic';

const upsertLegalSchema = z.object({
  docType: z.enum(['terms', 'privacy']),
  title: z.string().trim().min(3).max(160),
  version: z.string().trim().min(1).max(30),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (YYYY-MM-DD).'),
  controllerName: z.string().trim().max(200).optional().default(''),
  controllerAddress: z.string().trim().max(300).optional().default(''),
  contactEmail: z.string().trim().max(160).optional().default(''),
  privacyEmail: z.string().trim().max(160).optional().default(''),
  summary: z.string().trim().max(600).optional().default(''),
  bodyMarkdown: z.string().max(40000).optional().default(''),
  isPublished: z.boolean().optional().default(true),
});

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const [terms, privacy] = await Promise.all([
    getLegalDocumentServer('terms'),
    getLegalDocumentServer('privacy'),
  ]);

  return NextResponse.json({ documents: { terms, privacy } });
}

export async function PUT(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = upsertLegalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos del documento legal inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const d = parsed.data;

  const { error } = await adminClient.from('legal_documents').upsert(
    {
      doc_type: d.docType,
      title: d.title,
      version: d.version,
      effective_date: d.effectiveDate,
      controller_name: d.controllerName || null,
      controller_address: d.controllerAddress || null,
      contact_email: d.contactEmail || null,
      privacy_email: d.privacyEmail || null,
      summary: d.summary || null,
      body_markdown: d.bodyMarkdown,
      is_published: d.isPublished,
      updated_by_email: admin.email,
    },
    { onConflict: 'doc_type' }
  );

  if (error) {
    return NextResponse.json(
      { error: error.message || 'No se pudo guardar el documento legal.' },
      { status: 400 }
    );
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'legal_document',
    targetId: d.docType,
    action: 'legal_document_updated',
    reason: `Versión ${d.version}`,
    afterData: {
      version: d.version,
      effective_date: d.effectiveDate,
      is_published: d.isPublished,
      has_custom_body: d.bodyMarkdown.trim().length > 0,
    },
  });

  return NextResponse.json({ ok: true });
}
