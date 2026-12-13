/** Platform Standard v1 (Terra): GET /health answers 200, in every SITE_MODE. /healthz is kept for older probes. */
export const dynamic = 'force-dynamic';
export function GET() {
  return Response.json({ status: 'ok' }, { headers: { 'cache-control': 'no-store' } });
}
