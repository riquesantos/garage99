import { q } from '@/lib/db.ts';
import { logado } from '@/lib/sessao.ts';
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await logado()) return new Response(null, { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  const [f] = await q<{ dados: Buffer }>('select dados from fotos where id=$1', [id]);
  if (!f) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(f.dados), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000, immutable' } });
}
