import type { z } from 'zod';
import { inserirItem, transacao, q, type Cx } from '@/lib/db.ts';
import { lerEstado } from '@/lib/estado.ts';
import { enviar } from '@/lib/push.ts';
import { logado, sair } from '@/lib/sessao.ts';
import { zAcao, zServico } from '@/lib/validar.ts';

const erro = (m: string, status = 400) => Response.json({ erro: m }, { status });

async function gravarServico(c: Cx, s: z.output<typeof zServico>, criado?: string) {
  // O id vem do aparelho: se o envio se repetir, atualiza em vez de duplicar.
  await c.query(
    `insert into servicos (id,data,km,leitura,tipo,valor,pecas,mao,oficina,peca,obs,foto,criado_em)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,coalesce($13::timestamptz,now()))
     on conflict (id) do update set data=$2,km=$3,leitura=$4,tipo=$5,valor=$6,pecas=$7,mao=$8,oficina=$9,peca=$10,obs=$11,foto=$12`,
    [s.id, s.data, s.km, s.leitura, s.tipo, s.valor, s.pecas, s.mao, s.oficina, s.peca, s.obs, s.foto, criado ?? null]);
  await c.query('delete from servico_itens where servico_id=$1', [s.id]);
  for (const [n, i] of s.itens.entries())
    await c.query('insert into servico_itens values ($1,$2,(select id from itens where id=$3),$4,$5,$6,$7)', [s.id, n, i.item_id, i.nome, i.categoria, i.acao, i.mm]);
}
const limparFotos = (c: Cx) =>
  c.query(`delete from fotos f where criado_em < now() - interval '1 day' and not exists (select 1 from servicos s where s.foto=f.id)`);

export async function POST(req: Request) {
  if (!req.headers.get('content-type')?.includes('json')) return erro('Pedido inválido.', 415);
  try {
    if (!await logado()) return erro('Sua sessão acabou. Entre de novo.', 401);
    const p = zAcao.safeParse(await req.json().catch(() => null));
    if (!p.success) return erro(`Dado inválido: ${p.error.issues[0]?.path.join(' › ') || 'formato'}`);
    const a = p.data;
    switch (a.acao) {
      case 'servico':
        await transacao(async c => {
          await gravarServico(c, a.servico);
          await c.query('delete from avisos where chave = any($1)', [a.servico.itens.flatMap(i => [`${i.item_id}:vencido`, `${i.item_id}:proximo`])]);
          await limparFotos(c);
        });
        break;
      case 'excluirServico': await q('delete from servicos where id=$1', [a.id]); break;
      case 'km': await q('insert into leituras (id,data,km) values ($1,$2,$3) on conflict (id) do update set data=$2, km=$3', [a.id, a.data, a.km]); break;
      case 'excluirKm': await q('delete from leituras where id=$1', [a.id]); break;
      case 'item': await transacao(c => inserirItem(c, a.item)); break;
      case 'bases':
        await transacao(async c => { for (const b of a.bases) await c.query('update itens set base_data=$2, base_km=$3 where id=$1', [b.item_id, b.data, b.data ? b.km : null]); });
        break;
      case 'carro': {
        const { versao, cambio, configurado } = a;
        await q(`insert into config values ('carro',$1) on conflict (chave) do update set valor=$1`, [JSON.stringify({ versao, cambio, configurado })]);
        break;
      }
      case 'foto': await q(`insert into fotos (id,dados) values ($1,decode($2,'base64')) on conflict do nothing`, [a.id, a.dados]); return Response.json({ ok: true });
      case 'aparelho': await q('insert into aparelhos values ($1,$2) on conflict (endpoint) do update set chaves=$2', [a.endpoint, JSON.stringify(a.chaves)]); break;
      case 'testarAviso': {
        const n = await enviar({ titulo: 'Garage 99', texto: 'Os lembretes estão funcionando.', url: '/' });
        return n ? Response.json({ ok: true }) : erro('O aviso não chegou. Ative os lembretes de novo neste aparelho.', 502);
      }
      case 'sair': await sair(); return Response.json({ ok: true });
      case 'restaurar':
        await transacao(async c => {
          const d = a.dados;
          await c.query('truncate servico_itens, servicos, leituras, itens, fotos, avisos');
          for (const i of d.itens) await inserirItem(c, i);
          for (const l of d.leituras) await c.query('insert into leituras values ($1,$2,$3,$4)', [l.id, l.data, l.km, l.criado_em]);
          for (const s of d.servicos) await gravarServico(c, s, s.criado_em);
          await c.query(`insert into config values ('carro',$1) on conflict (chave) do update set valor=$1`, [JSON.stringify(d.carro)]);
        });
        break;
    }
    return Response.json(await lerEstado());
  } catch (e) {
    console.error('acao', e);
    return erro('Não consegui salvar agora. Tente de novo.', 500);
  }
}
