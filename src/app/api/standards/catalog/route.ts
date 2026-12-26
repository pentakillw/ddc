import { NextResponse } from 'next/server';
import { requireTenantUser } from '@/lib/supabase/api-auth';

export async function GET() {
  const auth = await requireTenantUser();
  if ('error' in auth) return auth.error;

  const { supabase } = auth;
  const { data, error } = await supabase
    .from('standards_catalog')
    .select('id, code, region, category, default_unit_system, edition_year, formula_key, is_active')
    .eq('is_active', true)
    .order('category', { ascending: true })
    .order('region', { ascending: true })
    .order('code', { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: error.message, data: [] },
      { status: 500 }
    );
  }

  return NextResponse.json({ data: data ?? [] });
}
