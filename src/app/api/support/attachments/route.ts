import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { requireTenantUser } from '@/lib/supabase/api-auth';

export const dynamic = 'force-dynamic';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

function sanitizeFilename(name: string): string {
  const base = name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.{2,}/g, '.');
  return base.slice(0, 80) || 'evidencia';
}

export async function POST(request: Request) {
  const auth = await requireTenantUser();
  if ('error' in auth) return auth.error;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: 'Envía el archivo como multipart/form-data.' },
      { status: 400 }
    );
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: 'No se recibió ningún archivo adjunto.' },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json(
      { error: 'El archivo debe pesar máximo 5 MB.' },
      { status: 400 }
    );
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: 'Formato no permitido. Usa PNG, JPG, WEBP o PDF.' },
      { status: 400 }
    );
  }

  const { supabase, profile } = auth;
  const safeName = sanitizeFilename(file.name);
  const uniquePrefix = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const storagePath = `${profile.tenant_id}/${profile.id}/${uniquePrefix}-${safeName}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: uploadError } = await supabase.storage
    .from('support-attachments')
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      {
        error:
          'No se pudo subir la evidencia al bucket privado support-attachments. Verifica la migración 0003.',
      },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      attachmentPath: storagePath,
      fileName: safeName,
    },
    { status: 201 }
  );
}
