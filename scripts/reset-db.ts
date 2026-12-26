/**
 * DDC — Optional Development Database Reset Script
 * NEVER executed automatically.
 * Usage: pnpm db:reset -- --confirm
 */

import { createClient } from '@supabase/supabase-js';

async function main() {
  if (!process.argv.includes('--confirm')) {
    console.error('Aborted: pass --confirm to clean development tables.');
    process.exit(1);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  // Prefiere la nueva Secret Key (sb_secret_...) con fallback temporal a legacy SERVICE_ROLE_KEY
  const secretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !secretKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY.');
    process.exit(1);
  }

  const supabase = createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Delete in dependency-safe order (audit_logs & certificates require trigger bypass in SQL if populated)
  const tables = [
    'non_conformities',
    'soil_tests',
    'concrete_specimens',
    'samples',
    'project_fronts',
    'projects',
  ] as const;

  for (const table of tables) {
    const { error } = await supabase
      .from(table)
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');

    if (error) {
      console.error(`Failed cleaning ${table}:`, error.message);
      process.exit(1);
    }
    console.log(`Cleaned table: ${table}`);
  }

  console.log('Development tables cleaned cleanly.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
