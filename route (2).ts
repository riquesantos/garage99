import { lerEstado } from '@/lib/estado.ts';
export const dynamic = 'force-dynamic';
export async function GET() {
  return Response.json(await lerEstado(), { headers: { 'Cache-Control': 'no-store' } });
}
