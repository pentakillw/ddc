import type { UserRole } from '@/lib/domain/types';

export const RBAC_MODULES = [
  { key: 'inspections', label: 'Inspecciones y Muestreos' },
  { key: 'tests', label: 'Ensayos de Laboratorio' },
  { key: 'rnc', label: 'No Conformidades (RNC)' },
  { key: 'certificates', label: 'Certificados SHA-256 / QR' },
  { key: 'projects', label: 'Proyectos y Frentes' },
  { key: 'support', label: 'Soporte de Cuenta' },
  { key: 'roles', label: 'Roles y Permisos' },
  { key: 'billing', label: 'Plan y Facturación' },
] as const;

export const RBAC_ACTIONS = [
  { key: 'read', label: 'Leer' },
  { key: 'create', label: 'Crear' },
  { key: 'update', label: 'Editar' },
  { key: 'approve', label: 'Aprobar' },
  { key: 'issue', label: 'Emitir' },
  { key: 'manage', label: 'Administrar' },
] as const;

export type RbacModule = (typeof RBAC_MODULES)[number]['key'];
export type RbacAction = (typeof RBAC_ACTIONS)[number]['key'];
export type PermissionKey = `${RbacModule}:${RbacAction}`;

export interface DynamicRoleRecord {
  id: string;
  tenant_id: string;
  slug: string;
  name: string;
  description: string | null;
  is_system: boolean;
  is_owner: boolean;
  permissions: PermissionKey[];
  member_count: number;
  created_at: string;
}

export interface TenantMemberRecord {
  id: string;
  tenant_id: string;
  user_id: string;
  full_name: string;
  legacy_role: UserRole;
  role_id: string;
  role_name: string;
  is_owner: boolean;
  is_active: boolean;
  created_at: string;
}

export function slugifyRoleName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 44);
}

/**
 * Fallback permission set derived from legacy profiles.role when dynamic
 * tenant_members rows have not been provisioned yet.
 */
export function getLegacyRolePermissions(role: UserRole): PermissionKey[] {
  if (role === 'admin') {
    const all: PermissionKey[] = [];
    for (const mod of RBAC_MODULES) {
      for (const act of RBAC_ACTIONS) {
        all.push(`${mod.key}:${act.key}`);
      }
    }
    return all;
  }

  if (role === 'technical_manager') {
    return [
      'inspections:read',
      'inspections:create',
      'inspections:update',
      'inspections:approve',
      'tests:read',
      'tests:create',
      'tests:update',
      'tests:approve',
      'rnc:read',
      'rnc:create',
      'rnc:update',
      'rnc:approve',
      'certificates:read',
      'certificates:create',
      'certificates:update',
      'certificates:approve',
      'certificates:issue',
      'projects:read',
      'projects:create',
      'projects:update',
      'support:read',
      'support:create',
      'support:update',
      'roles:read',
      'billing:read',
    ];
  }

  if (role === 'lab_tech') {
    return [
      'inspections:read',
      'inspections:create',
      'inspections:update',
      'tests:read',
      'tests:create',
      'tests:update',
      'rnc:read',
      'rnc:create',
      'rnc:update',
      'certificates:read',
      'projects:read',
      'support:read',
      'support:create',
    ];
  }

  if (role === 'field_tech') {
    return [
      'inspections:read',
      'inspections:create',
      'inspections:update',
      'tests:read',
      'tests:create',
      'rnc:read',
      'rnc:create',
      'certificates:read',
      'projects:read',
      'support:read',
      'support:create',
    ];
  }

  return [
    'inspections:read',
    'tests:read',
    'rnc:read',
    'certificates:read',
    'projects:read',
    'support:read',
    'support:create',
  ];
}

export function hasPermissionInSet(
  permissions: Iterable<string>,
  module: RbacModule,
  action: RbacAction
): boolean {
  const set = permissions instanceof Set ? permissions : new Set(permissions);
  return set.has(`${module}:${action}`) || set.has(`${module}:manage`);
}
