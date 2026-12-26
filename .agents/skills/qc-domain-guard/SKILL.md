---
name: qc-domain-guard
description: Máquina de estados de Control de Calidad en Construcción (DDC) para inspecciones/muestreos, ensayos de concreto y terracerías, RNC automáticos/manuales e inmutabilidad post-emisión con revisiones trazables.
---

# QC Domain Guard (DDC)

Reglas de dominio inquebrantables para el ciclo de vida de Control de Calidad en Construcción (Concreto Hidráulico, Terracerías/Suelos, No Conformidades y Certificados).

## 1. Máquina de Estados de Muestreos / Inspecciones

Flujo lineal controlado:

```
draft → sampled → testing → pending_review → certified
```

### Transiciones Permitidas
| Estado actual | Siguiente(s) estado(s) válido(s) | Roles autorizados |
|---------------|-----------------------------------|-------------------|
| `draft` | `sampled` | `admin`, `field_tech`, `technical_manager` |
| `sampled` | `testing` | `admin`, `lab_tech`, `technical_manager` |
| `testing` | `pending_review` | `admin`, `lab_tech`, `technical_manager` |
| `pending_review` | `certified`, `testing` (devolución con observación) | `admin`, `technical_manager` |
| `certified` | **NINGUNA** (inmutable) | Solo lectura — requiere enmienda/revisión `v2+` |

### Regla de Oro de Inmutabilidad
- Una vez que un registro alcanza `certified` (o tiene un certificado emitido):
  - **Bloqueo en aplicación y en PostgreSQL (trigger)**: `UPDATE` y `DELETE` sobre resultados de ensayos (`concrete_specimens`, `soil_tests`) y cabecera de muestreo quedan rechazados.
  - Cualquier corrección posterior exige emitir una **Enmienda / Revisión** (`version = previous_version + 1`, `parent_certificate_id = previous.id`), preservando el historial completo y marcando trazabilidad hacia el certificado original.

## 2. Fórmulas Puras y Criterios de Aceptación

### Concreto Hidráulico (Compresión de Cilindros/Vigas)
- Conversión de carga: `1 kN = 101.971621 kgf` (si se captura `load_kn`, `load_kg = load_kn * 101.971621`).
- Área de cilindro estándar (diámetro `d` en cm, por defecto `15 cm`): `A = π * (d / 2)^2 ≈ 176.7146 cm²`.
- Esfuerzo real: `f_c (kg/cm²) = P (kgf) / A (cm²)`.
- Porcentaje de resistencia alcanzada: `% f'c = (f_c / target_fc) * 100`.
- Criterio de aceptación por edad:
  - 28 días: `pass = f_c >= target_fc` (`>= 100%`).
  - 14 días: referencia técnica `>= 85%` de `target_fc` (o umbral configurado en proyecto).
  - 7 días: referencia técnica `>= 70%` de `target_fc`.
- Calendario automático de rupturas desde `sampled_at`: `+7`, `+14`, `+28` días.

### Terracerías y Suelos (Compactación Proctor / Calas)
- Grado de compactación: `% GC = (field_pvs / pvsm_lab) * 100`.
- Criterio de aceptación: `pass = compaction_pct >= min_compaction_pct` (por defecto `95%` según especificación de capa/proyecto).
- Humedad: registrar `moisture_pct` comparada contra `optimal_moisture_pct` del Proctor.

## 3. Reglas de No Conformidad (RNC)
- Si un ensayo de concreto (a edad de aceptación) o una cala de terracerías obtiene `pass = false`, el sistema DEBE permitir/disparar la apertura de una **No Conformidad (RNC)** vinculada a `sample_id`.
- Estados de RNC: `open` → `in_progress` → `in_review` → `closed`.
- Para pasar a `closed` es obligatorio registrar: `root_cause` (causa raíz), `corrective_action` (plan de acción correctiva), `closed_by` y `closed_at`.
- No se debe emitir un certificado aprobatorio si existen RNC críticas abiertas sin dictamen del Responsable Técnico.

## 4. Roles RBAC Multi-Tenant
- `admin`: gestión completa de organización, proyectos, frentes, usuarios y catálogos.
- `field_tech`: captura de inspecciones/muestreos en campo, remisiones, GPS y evidencia.
- `lab_tech`: registro de curado, ruptura de cilindros, Proctor y calas de terracerías.
- `technical_manager`: revisión, aprobación/rechazo de dictámenes, gestión/cierre de RNC y emisión de certificados.
- `client_viewer`: solo lectura de su organización, descarga de certificados y verificación QR.
