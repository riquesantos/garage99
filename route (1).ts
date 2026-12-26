import type { z } from 'zod';
import { hojeSP } from '@/lib/calc.ts';
import { guardarCopia, inserirItem, transacao, q, type Cx } from '@/lib/db.ts';
import { lerEstado } from '@/lib/estado.ts';
import { enviar } from '@/lib/push.ts';
import { zAbast, zAcao, zDados, zPosto, zServico } from '@/lib/validar.ts';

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
const gravarPosto = (c: Cx, p: z.output<typeof zPosto>) => c.query(
  'insert into postos (id,nome,rua,lat,lng) values ($1,$2,$3,$4,$5) on conflict (id) do update set nome=$2, rua=$3', [p.id, p.nome, p.rua, p.lat, p.lng]);
const gravarAbast = (c: Cx, a: z.output<typeof zAbast>, criado?: string) => c.query(
  `insert into abastecimentos (id,data,valor,litros,combustivel,km,leitura,posto_id,criado_em)
   values ($1,$2,$3,$4,$5,$6,$7,(select id from postos where id=$8),coalesce($9::timestamptz,now()))
   on conflict (id) do update set data=$2,valor=$3,litros=$4,combustivel=$5,km=$6,leitura=$7,posto_id=excluded.posto_id`,
  [a.id, a.data, a.valor, a.litros, a.combustivel, a.km, a.leitura, a.posto_id, criado ?? null]);

async function restaurar(d: z.output<typeof zDados>) {
  await guardarCopia(new Date().toISOString());
  await transacao(async c => {
    // As fotos ficam: a cópia diária não leva fotos, só aponta para elas.
    await c.query('truncate servico_itens, servicos, leituras, itens, avisos, abastecimentos, postos');
    for (const i of d.itens) await inserirItem(c, i);
    for (const l of d.leituras) await c.query('insert into leituras values ($1,$2,$3,$4)', [l.id, l.data, l.km, l.criado_em]);
    for (const s of d.servicos) await gravarServico(c, s, s.criado_em);
    for (const p of d.postos) await gravarPosto(c, p);
    for (const a of d.abastecimentos) await gravarAbast(c, a, a.criado_em);
    await c.query(`insert into config values ('carro',$1) on conflict (chave) do update set valor=$1`, [JSON.stringify(d.carro)]);
  });
}
const limparFotos = (c: Cx) =>
  c.query(`delete from fotos f where criado_em < now() - interval '90 days' and not exists (select 1 from servicos s where s.foto=f.id)`);

export async function POST(req: Request) {
  if (!req.headers.get('content-type')?.includes('json')) return erro('Pedido inválido.', 415);
  try {
    const p = zAcao.safeParse(await req.json().catch(() => null));
    if (!p.success) return erro(`Dado inválido: ${p.error.issues[0]?.path.join(' › ') || 'formato'}`);
    const a = p.data;
    if (!['foto', 'aparelho', 'testarAviso'].includes(a.acao)) await guardarCopia(hojeSP());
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
      case 'abastecer':
        await transacao(async c => { if (a.posto) await gravarPosto(c, a.posto); await gravarAbast(c, a.abastecimento); });
        break;
      case 'excluirAbastecimento': await q('delete from abastecimentos where id=$1', [a.id]); break;
      case 'restaurarCopia': {
        const [k] = await q<{ dados: unknown }>('select dados from copias where id=$1', [a.id]);
        if (!k) return erro('Essa cópia não existe mais.', 404);
        await restaurar(zDados.parse(k.dados));
        break;
      }
      case 'restaurar': await restaurar(a.dados); break;
    }
    return Response.json(await lerEstado());
  } catch (e) {
    console.error('acao', e);
    return erro('Não consegui salvar agora. Tente de novo.', 500);
  }
}
