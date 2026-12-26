import { NextResponse } from 'next/server';
import { getSupportScheduleStatusServer } from '@/lib/support-schedule';

export const dynamic = 'force-dynamic';

export async function GET() {
  const status = await getSupportScheduleStatusServer();
  return NextResponse.json(status, {
    headers: {
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
