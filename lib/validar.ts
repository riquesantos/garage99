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
const criado_em = z.string().refine(s => !Number.isNaN(Date.parse(s)));
const base = z.object({ item_id: itemId, data: data.nullable(), km: km.nullable() });

export const zAcao = z.discriminatedUnion('acao', [
  z.object({ acao: z.literal('servico'), servico: zServico }),
  z.object({ acao: z.literal('excluirServico'), id: z.uuid() }),
  z.object({ acao: z.literal('km'), id: z.uuid(), data, km }),
  z.object({ acao: z.literal('excluirKm'), id: z.uuid() }),
  z.object({ acao: z.literal('item'), item: zItem }),
  z.object({ acao: z.literal('bases'), bases: z.array(base).max(60) }),
  z.object({ acao: z.literal('carro'), versao: curto, cambio: curto, configurado: z.boolean() }),
  z.object({ acao: z.literal('foto'), id: z.uuid(), dados: z.string().max(4_000_000).regex(/^[A-Za-z0-9+/]+=*$/) }),
  z.object({ acao: z.literal('aparelho'), endpoint: z.url({ protocol: /^https$/ }).max(1000), chaves: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) }),
  z.object({ acao: z.literal('testarAviso') }),
  z.object({ acao: z.literal('sair') }),
  z.object({
    acao: z.literal('restaurar'),
    dados: z.object({
      app: z.literal('garage-99'),
      carro: z.object({ versao: curto, cambio: curto, configurado: z.boolean() }),
      itens: z.array(zItem).min(1).max(300),
      leituras: z.array(z.object({ id: z.uuid(), data, km, criado_em })).max(20000),
      servicos: z.array(zServico.extend({ criado_em })).max(20000),
    }),
  }),
]);
export type Acao = z.input<typeof zAcao>;
