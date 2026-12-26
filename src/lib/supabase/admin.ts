import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from './config';

export function getSupabaseSecretKey(): string {
  return (
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    ''
  );
}

/**
 * Server-only Supabase Service Role / Secret Key client.
 * Never import this module in client components.
 */
export function createSupabaseAdminClient() {
  const { url, isConfigured } = getSupabaseConfig();
  const serviceRoleKey = getSupabaseSecretKey();

  if (
    !isConfigured ||
    !serviceRoleKey ||
    serviceRoleKey.includes('YOUR_SUPABASE')
  ) {
    return null;
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
