import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantPermission } from '@/lib/rbac-server';
import { requireTenantUser } from '@/lib/supabase/api-auth';
import type { EvidenceEntityType, LocationSource } from '@/lib/domain/types';
import type { RbacModule } from '@/lib/rbac';

const EVIDENCE_BUCKET = 'ddc-evidence';
const MAX_FILE_BYTES = 15 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const entityTypeSchema = z.enum(['inspection', 'test', 'rnc']);
const locationSourceSchema = z.enum(['gps', 'manual_pin', 'project_default']);

function entityTypeToRbacModule(entityType: EvidenceEntityType): RbacModule {
  if (entityType === 'inspection') return 'inspections';
  if (entityType === 'test') return 'tests';
  return 'rnc';
}

function extensionForMime(mime: string): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

function parseOptionalNumber(val: FormDataEntryValue | null): number | null {
  if (typeof val !== 'string' || !val.trim()) return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export async function GET(request: Request) {
  const auth = await requireTenantUser();
  if ('error' in auth) return auth.error;

  const { supabase, profile } = auth;
  const { searchParams } = new URL(request.url);
  const entityTypeRaw = searchParams.get('entity_type');
  const entityId = searchParams.get('entity_id');
  const projectId = searchParams.get('project_id');

  let query = supabase
    .from('evidence_attachments')
    .select(
      'id, tenant_id, project_id, entity_type, entity_id, original_path, stamped_path, sha256_hex, lat, lng, accuracy_m, captured_at, location_source, file_name, mime_type, file_size_bytes, created_by, created_at'
    )
    .eq('tenant_id', profile.tenant_id)
    .order('captured_at', { ascending: false })
    .limit(50);

  if (entityTypeRaw) {
    const parsedType = entityTypeSchema.safeParse(entityTypeRaw);
    if (!parsedType.success) {
      return NextResponse.json({ error: 'Tipo de entidad inválido.' }, { status: 400 });
    }
    query = query.eq('entity_type', parsedType.data);
  }

  if (entityId) {
    query = query.eq('entity_id', entityId);
  }
  if (projectId) {
    query = query.eq('project_id', projectId);
  }

  const { data, error } = await query;
  if (error) {
    // Graceful empty list if migration 0008 has not been applied yet
    if (/relation .*evidence_attachments.* does not exist/i.test(error.message)) {
      return NextResponse.json({ data: [] });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const rows = data ?? [];
  const enriched = await Promise.all(
    rows.map(async (row) => {
      const [stampedSigned, originalSigned] = await Promise.all([
        supabase.storage.from(EVIDENCE_BUCKET).createSignedUrl(row.stamped_path, 3600),
        supabase.storage.from(EVIDENCE_BUCKET).createSignedUrl(row.original_path, 3600),
      ]);
      return {
        ...row,
        lat: row.lat !== null ? Number(row.lat) : null,
        lng: row.lng !== null ? Number(row.lng) : null,
        accuracy_m: row.accuracy_m !== null ? Number(row.accuracy_m) : null,
        stamped_url: stampedSigned.data?.signedUrl ?? null,
        original_url: originalSigned.data?.signedUrl ?? null,
      };
    })
  );

  return NextResponse.json({ data: enriched });
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: 'Se requiere multipart/form-data para subir evidencia fotográfica.' },
      { status: 400 }
    );
  }

  const entityTypeParsed = entityTypeSchema.safeParse(formData.get('entity_type'));
  if (!entityTypeParsed.success) {
    return NextResponse.json(
      { error: 'entity_type inválido. Valores permitidos: inspection, test, rnc.' },
      { status: 400 }
    );
  }
  const entityType: EvidenceEntityType = entityTypeParsed.data;

  // Enforce strict RBAC permission matching entity_type
  const auth = await requireTenantPermission(entityTypeToRbacModule(entityType), 'create');
  if ('error' in auth) return auth.error;

  const { supabase, profile } = auth;

  const projectId = String(formData.get('project_id') ?? '').trim();
  const entityId = String(formData.get('entity_id') ?? '').trim();
  const uuidCheck = z.string().uuid();
  if (!uuidCheck.safeParse(projectId).success || !uuidCheck.safeParse(entityId).success) {
    return NextResponse.json(
      { error: 'project_id y entity_id deben ser UUID válidos.' },
      { status: 400 }
    );
  }

  const originalFile = formData.get('original_file');
  const stampedFile = formData.get('stamped_file');

  if (!(originalFile instanceof File) || !(stampedFile instanceof File)) {
    return NextResponse.json(
      { error: 'Se requieren los archivos original_file y stamped_file.' },
      { status: 400 }
    );
  }

  if (originalFile.size === 0 || originalFile.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: 'El archivo original debe ser mayor a 0 bytes y menor a 15 MB.' },
      { status: 400 }
    );
  }

  if (stampedFile.size === 0 || stampedFile.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: 'La imagen sellada excede el tamaño máximo permitido (15 MB).' },
      { status: 400 }
    );
  }

  const originalMime = originalFile.type || 'image/jpeg';
  if (!ALLOWED_MIME_TYPES.has(originalMime)) {
    return NextResponse.json(
      { error: 'Formato de imagen no soportado. Usa JPG, PNG o WEBP.' },
      { status: 400 }
    );
  }

  const lat = parseOptionalNumber(formData.get('lat'));
  const lng = parseOptionalNumber(formData.get('lng'));
  const accuracyM = parseOptionalNumber(formData.get('accuracy_m'));

  if (lat !== null && (lat < -90 || lat > 90)) {
    return NextResponse.json({ error: 'Latitud fuera de rango (-90 a 90).' }, { status: 400 });
  }
  if (lng !== null && (lng < -180 || lng > 180)) {
    return NextResponse.json({ error: 'Longitud fuera de rango (-180 a 180).' }, { status: 400 });
  }

  const locationSourceParsed = locationSourceSchema.safeParse(
    formData.get('location_source') ?? 'project_default'
  );
  const locationSource: LocationSource = locationSourceParsed.success
    ? locationSourceParsed.data
    : 'project_default';

  const capturedAtRaw = String(formData.get('captured_at') ?? '').trim();
  const capturedAtDate = capturedAtRaw ? new Date(capturedAtRaw) : new Date();
  const capturedAtIso = Number.isNaN(capturedAtDate.getTime())
    ? new Date().toISOString()
    : capturedAtDate.toISOString();

  // Compute authoritative SHA-256 on server from unaltered original bytes
  const originalBuffer = Buffer.from(await originalFile.arrayBuffer());
  const stampedBuffer = Buffer.from(await stampedFile.arrayBuffer());
  const serverSha256Hex = crypto.createHash('sha256').update(originalBuffer).digest('hex');

  const clientSha256Raw = String(formData.get('client_sha256_hex') ?? '')
    .trim()
    .toLowerCase();
  if (clientSha256Raw && clientSha256Raw !== serverSha256Hex) {
    return NextResponse.json(
      {
        error:
          'Discrepancia de integridad SHA-256 entre cliente y servidor. Reintenta la carga de la fotografía.',
      },
      { status: 422 }
    );
  }

  const evidenceId = crypto.randomUUID();
  const ext = extensionForMime(originalMime);
  const baseDir = `${profile.tenant_id}/${projectId}/${entityType}/${entityId}`;
  const originalPath = `${baseDir}/${evidenceId}-original.${ext}`;
  const stampedPath = `${baseDir}/${evidenceId}-stamped.jpg`;

  // Upload unaltered original and derived stamped image to private bucket
  const [origUpload, stampedUpload] = await Promise.all([
    supabase.storage.from(EVIDENCE_BUCKET).upload(originalPath, originalBuffer, {
      contentType: originalMime,
      upsert: false,
    }),
    supabase.storage.from(EVIDENCE_BUCKET).upload(stampedPath, stampedBuffer, {
      contentType: 'image/jpeg',
      upsert: false,
    }),
  ]);

  if (origUpload.error || stampedUpload.error) {
    // Cleanup partial upload if one succeeded
    if (!origUpload.error) {
      await supabase.storage.from(EVIDENCE_BUCKET).remove([originalPath]);
    }
    if (!stampedUpload.error) {
      await supabase.storage.from(EVIDENCE_BUCKET).remove([stampedPath]);
    }
    return NextResponse.json(
      {
        error:
          origUpload.error?.message ||
          stampedUpload.error?.message ||
          'No se pudieron almacenar las fotografías en el bucket privado ddc-evidence.',
      },
      { status: 500 }
    );
  }

  const { data: inserted, error: insertError } = await supabase
    .from('evidence_attachments')
    .insert({
      id: evidenceId,
      tenant_id: profile.tenant_id,
      project_id: projectId,
      entity_type: entityType,
      entity_id: entityId,
      original_path: originalPath,
      stamped_path: stampedPath,
      sha256_hex: serverSha256Hex,
      lat,
      lng,
      accuracy_m: accuracyM,
      captured_at: capturedAtIso,
      location_source: locationSource,
      file_name: originalFile.name?.slice(0, 180) || null,
      mime_type: originalMime,
      file_size_bytes: originalBuffer.byteLength,
      created_by: profile.id,
    })
    .select()
    .single();

  if (insertError || !inserted) {
    await supabase.storage.from(EVIDENCE_BUCKET).remove([originalPath, stampedPath]);
    return NextResponse.json(
      { error: insertError?.message ?? 'Error al registrar metadatos de evidencia.' },
      { status: 400 }
    );
  }

  await supabase.from('audit_logs').insert({
    tenant_id: profile.tenant_id,
    actor_id: profile.id,
    entity_type: 'evidence_attachment',
    entity_id: inserted.id,
    action: `uploaded:${entityType}`,
    after_data: {
      entity_type: entityType,
      entity_id: entityId,
      sha256_hex: serverSha256Hex,
      lat,
      lng,
      accuracy_m: accuracyM,
      location_source: locationSource,
    },
  });

  const [stampedSigned, originalSigned] = await Promise.all([
    supabase.storage.from(EVIDENCE_BUCKET).createSignedUrl(stampedPath, 3600),
    supabase.storage.from(EVIDENCE_BUCKET).createSignedUrl(originalPath, 3600),
  ]);

  return NextResponse.json(
    {
      data: {
        ...inserted,
        lat: inserted.lat !== null ? Number(inserted.lat) : null,
        lng: inserted.lng !== null ? Number(inserted.lng) : null,
        accuracy_m: inserted.accuracy_m !== null ? Number(inserted.accuracy_m) : null,
        stamped_url: stampedSigned.data?.signedUrl ?? null,
        original_url: originalSigned.data?.signedUrl ?? null,
      },
    },
    { status: 201 }
  );
}
