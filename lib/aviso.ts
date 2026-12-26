import type { Estado } from './tipos.ts';
import { diasEntre, statusTodos } from './calc.ts';

/** Decide o que avisar hoje. `enviados`: chave -> data do último envio. */
export function montarAviso(e: Pick<Estado, 'itens' | 'servicos' | 'leituras' | 'abastecimentos'>, enviados: Map<string, string>, hoje: string) {
  const { km, lista } = statusTodos(e, hoje);
  const passou = (chave: string, dias: number) => { const u = enviados.get(chave); return !u || diasEntre(u, hoje) >= dias; };
  const itens = lista.filter(s => (s.situacao === 'vencido' || s.situacao === 'proximo') && passou(`${s.item.id}:${s.situacao}`, 7));
  const pedirKm = km.data != null && diasEntre(km.data, hoje) >= 15 && passou('km', 15);
  if (!itens.length && !pedirKm) return null;
  const nomes = (x: typeof itens) => x.slice(0, 3).map(s => s.item.nome).join(', ') + (x.length > 3 ? ` e mais ${x.length - 3}` : '');
  const venc = itens.filter(s => s.situacao === 'vencido'), prox = itens.filter(s => s.situacao === 'proximo');
  const partes = [venc.length && `Vencido: ${nomes(venc)}.`, prox.length && `Chegando: ${nomes(prox)}.`, pedirKm && 'Quanto está marcando o painel? Atualize o km.'];
  return {
    titulo: itens.length ? 'Manutenção do Civic' : 'Atualize o km do Civic',
    texto: partes.filter(Boolean).join(' '),
    url: itens.length ? '/' : '/?tela=km',
    chaves: [...itens.map(s => `${s.item.id}:${s.situacao}`), ...(pedirKm ? ['km'] : [])],
  };
}
