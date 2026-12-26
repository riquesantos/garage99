import type { Abastecimento, Estado, Servico } from './tipos.ts';
import { categoriaDe, type Status } from './calc.ts';
export const reais = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const reaisCurto = (c: number) => c >= 100000 ? `${(c / 100000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : String(Math.round(c / 100));
export const kmTxt = (n: number) => n.toLocaleString('pt-BR') + '\u00a0km';
export const dataBR = (s: string) => s.split('-').reverse().join('/');
export const mesLongo = (s: string) => {
  const t = new Date(s.slice(0, 7) + '-15T12:00:00Z').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return t[0].toUpperCase() + t.slice(1);
};
export const mesCurto = (s: string) =>
  new Date(s.slice(0, 7) + '-15T12:00:00Z').toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', '');
export const nomeServico = (s: Servico) => s.itens.map(i => i.nome).join(', ') || 'Serviço';
export const TIPOS = { preventiva: 'Preventiva', corretiva: 'Corretiva', melhoria: 'Melhoria' } as const;
export const COMBUSTIVEIS = { comum: 'Gasolina comum', aditivada: 'Gasolina aditivada', premium: 'Gasolina premium' } as const;
export const litrosTxt = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' L';

/** Manutenção e gasolina numa lista só, para histórico e relatórios. */
export type Lancamento = { id: string; data: string; km: number | null; valor: number; nome: string; tipo: string; categoria: string; local: string; obs: string; criado_em: string; servico?: Servico; ab?: Abastecimento };
export function lancamentos(e: Pick<Estado, 'servicos' | 'abastecimentos' | 'postos'>): Lancamento[] {
  return [
    ...e.servicos.map(s => ({ id: s.id, data: s.data, km: s.km, valor: s.valor, nome: nomeServico(s), tipo: TIPOS[s.tipo], categoria: categoriaDe(s), local: s.oficina, obs: [s.peca, s.obs].filter(Boolean).join(' - '), criado_em: s.criado_em, servico: s })),
    ...e.abastecimentos.map(a => ({ id: a.id, data: a.data, km: a.km, valor: a.valor, nome: COMBUSTIVEIS[a.combustivel], tipo: 'Gasolina', categoria: 'Gasolina', local: e.postos.find(p => p.id === a.posto_id)?.nome ?? '', obs: a.litros ? litrosTxt(a.litros) : '', criado_em: a.criado_em, ab: a })),
  ].sort((a, b) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em));
}
export const SITUACOES = { vencido: 'Vencido', proximo: 'Próximo', sem_historico: 'Sem histórico', em_dia: 'Em dia' } as const;

export function tempo(d: number) {
  const n = Math.abs(d);
  if (n < 60) return n === 1 ? '1 dia' : `${n} dias`;
  const m = Math.round(n / 30.4);
  if (m < 24) return `${m} meses`;
  const a = Math.floor(m / 12);
  return `${a} anos`;
}
/** "Faltam 800 km ou 12 dias" */
export function prazo(s: Status): string {
  if (s.mmBaixo) return `Pastilha com ${s.mm!.toLocaleString('pt-BR')} mm. Hora de trocar.`;
  if (s.situacao === 'sem_historico') return 'Sem histórico, verificar';
  const passou: string[] = [], falta: string[] = [];
  if (s.faltaKm != null) (s.faltaKm <= 0 ? passou : falta).push(kmTxt(Math.abs(s.faltaKm)));
  if (s.faltaDias != null) (s.faltaDias < 0 ? passou : falta).push(tempo(s.faltaDias));
  if (passou.length) return s.faltaKm === 0 && passou.length === 1 ? 'Vence agora' : `Passou ${passou.join(' e ')}`;
  if (s.faltaDias === 0) return 'Vence hoje';
  return `Faltam ${falta.join(' ou ')}`.replace('Faltam 1 dia', 'Falta 1 dia');
}
