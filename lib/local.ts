import type { z } from 'zod';
import { hojeSP, somarDias } from './calc.ts';
import { PLANO } from './plano.ts';
import type { Estado } from './tipos.ts';
import { zAcao, zDados, type Acao } from './validar.ts';

/**
 * Tudo fica no aparelho, no IndexedDB:
 *   dados           -> um JSON com o app inteiro
 *   foto:<id>       -> foto da nota, em base64
 *   copia:<quando>  -> cópia do JSON
 * Não mude os nomes "garage-99", "dados" nem o formato sem tratar os dados antigos.
 */
type Dados = Omit<Estado, 'copias'> & { app: 'garage-99' };
type Copia = { registros: number; dados: Dados };

const novo = (): Dados => ({ app: 'garage-99', carro: { versao: '', cambio: '', configurado: false }, itens: structuredClone(PLANO), leituras: [], servicos: [], postos: [], abastecimentos: [], ultimoBackup: null });

let banco: Promise<IDBDatabase> | undefined;
const abrir = () => banco ??= new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('garage-99', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('app');
  r.onsuccess = () => {
    // O iPhone pode fechar o banco com o app parado: reabre no próximo uso.
    r.result.onclose = () => { banco = undefined; };
    r.result.onversionchange = () => { r.result.close(); banco = undefined; };
    ok(r.result);
  };
  r.onerror = () => { banco = undefined; no(r.error); };
});
/** Uma transação só: ou grava tudo, ou não grava nada. */
async function tx<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore, pronto: (v: T) => void) => void): Promise<T> {
  const tentar = async () => {
    const t = (await abrir()).transaction('app', modo);
    return new Promise<T>((ok, no) => {
      let v: T, falha: unknown;
      t.oncomplete = () => ok(v);
      t.onabort = () => no(falha ?? t.error);
      const cuidar = (f: () => void) => { try { f(); } catch (e) { falha = e; t.abort(); } };
      cuidar(() => fn(t.objectStore('app'), x => { v = x; }));
      cuidadores.set(t, cuidar);
    });
  };
  try { return await tentar(); }
  catch (e) { if ((e as DOMException)?.name !== 'InvalidStateError') throw e; banco = undefined; return tentar(); }
}
const cuidadores = new WeakMap<IDBTransaction, (f: () => void) => void>();
/** Erro dentro da resposta cancela a transação e aparece para quem chamou. */
const ao = <T>(r: IDBRequest<T>, fn: (v: T) => void) => { r.onsuccess = () => { const c = cuidadores.get(r.transaction!); if (c) c(() => fn(r.result)); else fn(r.result); }; };

const COPIAS = () => IDBKeyRange.bound("copia:", "copia:\uffff");
const registros = (d: Dados) => d.servicos.length + d.abastecimentos.length;
const arrumar = (d: Dados): Dados => ({
  ...novo(), ...d,
  servicos: [...d.servicos].sort((a, b) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em)),
  abastecimentos: [...d.abastecimentos].sort((a, b) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em)),
  leituras: [...d.leituras].sort((a, b) => a.data.localeCompare(b.data) || a.criado_em.localeCompare(b.criado_em)),
  itens: [...d.itens].sort((a, b) => a.ordem - b.ordem),
});

export async function lerEstado(): Promise<Estado> {
  const { d, k } = await tx<{ d: Dados; k: string[] }>('readonly', (s, pronto) =>
    ao(s.get('dados'), d => ao(s.getAllKeys(COPIAS()), k => pronto({ d: d ?? novo(), k: k as string[] }))));
  const { app: _, ...resto } = arrumar(d);
  return { ...resto, copias: k.map(x => x.slice(6)).sort().reverse() };
}
export const lerFoto = (id: string) => tx<string | null>('readonly', (s, pronto) => ao(s.get('foto:' + id), v => pronto(v ?? null)));

const por = <T extends { id: string }>(l: T[], x: T) => l.some(y => y.id === x.id) ? l.map(y => y.id === x.id ? x : y) : [...l, x];

function aplicar(d: Dados, a: Exclude<z.output<typeof zAcao>, { acao: 'foto' | 'restaurar' | 'restaurarCopia' }>): Dados {
  const agora = new Date().toISOString();
  const criado = (l: { id: string; criado_em: string }[], id: string) => l.find(x => x.id === id)?.criado_em ?? agora;
  switch (a.acao) {
    case 'servico': return { ...d, servicos: por(d.servicos, { ...a.servico, criado_em: criado(d.servicos, a.servico.id) }) };
    case 'excluirServico': return { ...d, servicos: d.servicos.filter(x => x.id !== a.id) };
    case 'abastecer': return {
      ...d, postos: a.posto ? por(d.postos, a.posto) : d.postos,
      abastecimentos: por(d.abastecimentos, { ...a.abastecimento, criado_em: criado(d.abastecimentos, a.abastecimento.id) }),
    };
    case 'excluirAbastecimento': return { ...d, abastecimentos: d.abastecimentos.filter(x => x.id !== a.id) };
    case 'km': return { ...d, leituras: por(d.leituras, { id: a.id, data: a.data, km: a.km, criado_em: criado(d.leituras, a.id) }) };
    case 'excluirKm': return { ...d, leituras: d.leituras.filter(x => x.id !== a.id) };
    case 'item': {
      const velho = d.itens.find(x => x.id === a.item.id);
      return { ...d, itens: por(d.itens, { ...a.item, base_data: velho?.base_data ?? null, base_km: velho?.base_km ?? null }) };
    }
    case 'bases': return { ...d, itens: d.itens.map(i => { const b = a.bases.find(x => x.item_id === i.id); return b ? { ...i, base_data: b.data, base_km: b.data ? b.km : null } : i; }) };
    case 'carro': return { ...d, carro: { versao: a.versao, cambio: a.cambio, configurado: a.configurado } };
    case 'backupFeito': return { ...d, ultimoBackup: hojeSP() };
  }
}

export async function gravar(entrada: Acao): Promise<Estado> {
  const p = zAcao.safeParse(entrada);
  if (!p.success) throw new Error(`Dado inválido: ${p.error.issues[0]?.path.join(' › ') || 'formato'}`);
  const a = p.data;
  try {
    await tx<void>('readwrite', s => {
      if (a.acao === 'foto') { s.put(a.dados, 'foto:' + a.id); return; }
      ao(s.get('dados'), (v: Dados | undefined) => {
        const d = v ?? novo(), hoje = hojeSP();
        const guardar = (quando: string) => { if (d.carro.configurado) s.put({ registros: registros(d), dados: d } satisfies Copia, 'copia:' + quando); };
        const trocar = (n: z.output<typeof zDados>) => { guardar(new Date().toISOString()); s.put({ ...novo(), ...n }, 'dados'); };
        if (a.acao === 'restaurar') return trocar(a.dados);
        if (a.acao === 'restaurarCopia') return ao(s.get('copia:' + a.id), (c: Copia | undefined) => { if (!c) throw new Error('Essa cópia não existe mais.'); trocar(zDados.parse(c.dados)); });
        // Uma cópia por dia de uso, com os dados de antes da primeira mudança do dia.
        ao(s.getKey('copia:' + hoje), k => {
          if (!k) guardar(hoje);
          s.delete(IDBKeyRange.bound('copia:', 'copia:' + somarDias(hoje, -60), false, true));
          s.put(aplicar(d, a), 'dados');
        });
      });
    });
  } catch (e) {
    if ((e as DOMException)?.name === 'QuotaExceededError') throw new Error('O iPhone está sem espaço. Libere espaço e tente de novo.');
    if (e instanceof DOMException || !(e as Error)?.message) throw new Error('Não consegui salvar neste aparelho. Feche o app, abra e tente de novo.');
    throw e;
  }
  return lerEstado();
}
