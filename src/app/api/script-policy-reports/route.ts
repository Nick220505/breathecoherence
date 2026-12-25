import { NextRequest, NextResponse } from 'next/server';

import { scriptPolicyReportSchema } from '@/lib/script-policy';

/**
 * Log something that the script policy of the site would block
 * @description Public endpoint that browsers call by themselves. It only writes a line in the server log.
 * @response 204
 * @openapi
 */
export async function POST(request: NextRequest) {
  const report = scriptPolicyReportSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!report.success) return new NextResponse(null, { status: 400 });

  const {
    'blocked-uri': blocked,
    'document-uri': page,
    'effective-directive': directive,
  } = report.data['csp-report'];
  if (/^(https?:|inline|eval|data|blob)/.test(blocked))
    console.warn(`Script policy: ${directive} blocks ${blocked} on ${page}`);

  return new NextResponse(null, { status: 204 });
}
