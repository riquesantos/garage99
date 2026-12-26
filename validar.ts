import { z } from 'zod';

const data = z.iso.date().refine(d => d >= '1999-01-01' && d < '2100-01-01');
const km = z.number().int().min(0).max(2_000_000);
const dinheiro = z.number().int().min(0).max(1_000_000_000);
const curto = z.string().trim().max(200), longo = z.string().trim().max(2000);
const itemId = z.string().min(1).max(60);

export const zItem = z.object({
  id: itemId, nome: z.string().trim().min(1).max(80), acao: z.enum(['trocar', 'verificar', 'fazer']), categoria: z.string().trim().min(1).max(40),
  km: km.min(1).nullable(), meses: z.number().int().min(1).max(600).nullable(), ativo: z.boolean(), critico: z.boolean(), ordem: z.number().int(),
  base_data: data.nullable(), base_km: km.nullable(),
});
export const zServico = z.object({
  id: z.uuid(), data, km: km.nullable(), leitura: z.boolean(), tipo: z.enum(['preventiva', 'corretiva', 'melhoria']),
  valor: dinheiro, pecas: dinheiro.nullable(), mao: dinheiro.nullable(), oficina: curto, peca: curto, obs: longo, foto: z.uuid().nullable(),
  itens: z.array(z.object({
    item_id: itemId.nullable(), nome: z.string().trim().min(1).max(80), categoria: z.string().min(1).max(40),
    acao: z.enum(['trocou', 'verificou']), mm: z.number().min(0).max(50).nullable(),
  })).min(1).max(40),
});
export const zPosto = z.object({
  id: z.string().min(1).max(80), nome: z.string().trim().min(1).max(100), rua: z.string().trim().max(200),
  lat: z.number().min(-90).max(90).nullable(), lng: z.number().min(-180).max(180).nullable(),
});
export const zAbast = z.object({
  id: z.uuid(), data, valor: dinheiro.min(1), litros: z.number().positive().max(500).nullable(),
  combustivel: z.enum(['comum', 'aditivada', 'premium']), km: km.nullable(), leitura: z.boolean(), posto_id: z.string().max(80).nullable(),
});
/** Só os serviços oficiais de notificação da Apple, Google, Mozilla e Microsoft. */
const zPush = z.url({ protocol: /^https$/, hostname: /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/ }).max(1000);
const criado_em = z.string().refine(s => !Number.isNaN(Date.parse(s)));
const base = z.object({ item_id: itemId, data: data.nullable(), km: km.nullable() });

export const zDados = z.object({
  app: z.literal('garage-99'),
  carro: z.object({ versao: curto, cambio: curto, configurado: z.boolean() }),
  itens: z.array(zItem).min(1).max(300),
  leituras: z.array(z.object({ id: z.uuid(), data, km, criado_em })).max(20000),
  servicos: z.array(zServico.extend({ criado_em })).max(20000),
  postos: z.array(zPosto).max(5000).default([]),
  abastecimentos: z.array(zAbast.extend({ criado_em })).max(20000).default([]),
});

export const zAcao = z.discriminatedUnion('acao', [
  z.object({ acao: z.literal('servico'), servico: zServico }),
  z.object({ acao: z.literal('excluirServico'), id: z.uuid() }),
  z.object({ acao: z.literal('km'), id: z.uuid(), data, km }),
  z.object({ acao: z.literal('excluirKm'), id: z.uuid() }),
  z.object({ acao: z.literal('item'), item: zItem }),
  z.object({ acao: z.literal('bases'), bases: z.array(base).max(60) }),
  z.object({ acao: z.literal('carro'), versao: curto, cambio: curto, configurado: z.boolean() }),
  z.object({ acao: z.literal('foto'), id: z.uuid(), dados: z.string().max(4_000_000).regex(/^[A-Za-z0-9+/]+=*$/) }),
  z.object({ acao: z.literal('aparelho'), endpoint: zPush, chaves: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) }),
  z.object({ acao: z.literal('testarAviso') }),
  z.object({ acao: z.literal('abastecer'), abastecimento: zAbast, posto: zPosto.nullable() }),
  z.object({ acao: z.literal('excluirAbastecimento'), id: z.uuid() }),
  z.object({ acao: z.literal('restaurarCopia'), id: z.string().max(40) }),
  z.object({ acao: z.literal('restaurar'), dados: zDados }),
]);

export type Acao = z.input<typeof zAcao>;
