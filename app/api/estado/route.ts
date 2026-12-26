import { lerEstado } from '@/lib/estado.ts';
import { logado } from '@/lib/sessao.ts';
export const dynamic = 'force-dynamic';
export async function GET() {
  if (!await logado()) return Response.json({ erro: 'Entre de novo.' }, { status: 401 });
  return Response.json(await lerEstado(), { headers: { 'Cache-Control': 'no-store' } });
}
