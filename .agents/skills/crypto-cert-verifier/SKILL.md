---
name: crypto-cert-verifier
description: Construcción de payload JSON canónico, cálculo de hash criptográfico SHA-256, generación de código QR y validación pública inmutable en /verify/[code] para certificados DDC.
---

# Crypto Certificate Verifier (DDC)

Especificación técnica para el sellado criptográfico, emisión de PDF y verificación pública sin inicio de sesión de certificados de control de calidad en DDC.

## 1. Payload Canónico Determinista
Antes de calcular el hash SHA-256, el servidor construye un objeto JSON canónico con claves ordenadas lexicográficamente de forma recursiva (sin espacios innecesarios):

```ts
interface CanonicalCertificatePayload {
  certificate_code: string;
  version: number;
  parent_certificate_id: string | null;
  organization_id: string;
  organization_name: string;
  project_id: string;
  project_name: string;
  front_name: string | null;
  sample_id: string;
  folio: string;
  sample_type: 'concrete' | 'soil' | 'general';
  sampled_at: string; // ISO-8601 UTC
  verdict: 'approved' | 'approved_with_observations' | 'rejected';
  results: Array<Record<string, unknown>>; // ordenado por id ascendente
  issued_by_name: string;
  issued_at: string; // ISO-8601 UTC
}
```

### Reglas de Serialización
1. Ordenar recursivamente todas las llaves de objetos en orden ASCII/lexicográfico (`Object.keys(obj).sort()`).
2. Normalizar números a precisión determinista (ej. 2 decimales fijos en mediciones físicas).
3. Serializar con `JSON.stringify` compacto (sin indentación).
4. Calcular `sha256_hash = crypto.createHash('sha256').update(canonicalJson, 'utf8').digest('hex')` (64 caracteres hexadecimales en minúscula).

## 2. Token Público y Código QR
- Cada certificado genera un `verify_token` único y no predecible (ej. `DDC-CERT-<YYYYMMDD>-<RANDOM_HEX_8>`).
- La URL pública embebida en el QR apunta a:
  `${NEXT_PUBLIC_APP_URL}/verify/${verify_token}`
- El PDF generado con `pdf-lib` incluye obligatoriamente:
  - Encabezado DDC (Delegación de Construcción) y datos de la organización/obra.
  - Folio, versión (`v1`, `v2`, ...), dictamen, tabla de resultados de ensayos y responsable técnico.
  - En el pie de página: **hash SHA-256 corto** (primeros 16 chars) + hash completo, fecha de emisión UTC y **código QR PNG** escaneable.

## 3. Verificación Pública en `/verify/[code]`
- Ruta accesible sin autenticación (`public`), que consulta el certificado exclusivamente mediante una función RPC `SECURITY DEFINER` de solo lectura (`verify_certificate_by_token(p_token text)`) que expone únicamente los campos públicos del dictamen (nunca expone tablas privadas ni `user_id` internos).
- Al consultar `/verify/[code]`:
  1. Se recupera el registro del certificado y su `canonical_payload` almacenado.
  2. El servidor recalcula en vivo el SHA-256 sobre `canonical_payload`.
  3. Se compara en tiempo constante (`crypto.timingSafeEqual`) contra `sha256_hash`.
  4. Si coincide y el certificado no está revocado: mostrar estado **"CERTIFICADO VÁLIDO Y AUTÉNTICO"**, versión, obra, folio, dictamen, responsable técnico, fecha de emisión y huella SHA-256 verificada.
  5. Si existe una versión más reciente (`superseded_by`), mostrar advertencia clara con enlace a la revisión vigente.
  6. Si el código no existe o el hash no coincide: mostrar estado **"CERTIFICADO NO VÁLIDO O ALTERADO"** sin filtrar datos internos.
