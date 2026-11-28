/** Web liveness for the host (Vercel / container). The api has its own /health/live and /health/ready. */
export const dynamic = 'force-dynamic';
export function GET() {
  return Response.json({ status: 'ok' }, { headers: { 'cache-control': 'no-store' } });
}
