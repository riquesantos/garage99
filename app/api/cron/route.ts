import { montarAviso } from '@/lib/aviso.ts';
import { hojeSP } from '@/lib/calc.ts';
import { lerDados, q } from '@/lib/db.ts';
import { enviar } from '@/lib/push.ts';
import { iguais } from '@/lib/sessao.ts';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const s = process.env.CRON_SECRET;
  if (!s || !iguais(req.headers.get('authorization') ?? '', `Bearer ${s}`)) return new Response(null, { status: 401 });
  const hoje = hojeSP();
  const av = await q<{ chave: string; enviado_em: Date }>('select * from avisos');
  const msg = montarAviso(await lerDados(), new Map(av.map(a => [a.chave, hojeSP(a.enviado_em)])), hoje);
  if (!msg) return Response.json({ enviados: 0 });
  const enviados = await enviar({ titulo: msg.titulo, texto: msg.texto, url: msg.url });
  // Só marca como avisado se chegou em algum aparelho.
  if (enviados) await q('insert into avisos select unnest($1::text[]), now() on conflict (chave) do update set enviado_em=now()', [msg.chaves]);
  return Response.json({ enviados });
}
