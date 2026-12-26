import type { Abastecimento, Estado, Item, Leitura, Posto, Servico } from './tipos.ts';
import { PASTILHA_MIN_MM } from './plano.ts';

/* ---------- datas (sempre texto AAAA-MM-DD, sem fuso) ---------- */
export const hojeSP = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const paraUTC = (s: string) => { const [a, m, d] = s.split('-').map(Number); return Date.UTC(a, m - 1, d); };
const deUTC = (n: number) => new Date(n).toISOString().slice(0, 10);
export const somarDias = (s: string, n: number) => deUTC(paraUTC(s) + n * 864e5);
export const diasEntre = (a: string, b: string) => Math.round((paraUTC(b) - paraUTC(a)) / 864e5);
/** 31/01 + 1 mês = 28/02 (ou 29). */
export function somarMeses(s: string, n: number) {
  const [a, m, d] = s.split('-').map(Number);
  const ultimo = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate();
  return deUTC(Date.UTC(a, m - 1 + n, Math.min(d, ultimo)));
}

/* ---------- quilometragem ---------- */
type Ponto = Pick<Leitura, 'data' | 'km' | 'criado_em'>;
export type ComKm = Pick<Estado, 'leituras' | 'servicos'> & { abastecimentos?: Abastecimento[] };
export function pontosKm(e: ComKm): Ponto[] {
  const p: Ponto[] = [...e.leituras];
  for (const s of [...e.servicos, ...(e.abastecimentos ?? [])]) if (s.leitura && s.km != null) p.push({ data: s.data, km: s.km, criado_em: s.criado_em });
  return p.sort((a, b) => a.data.localeCompare(b.data) || a.criado_em.localeCompare(b.criado_em));
}
export type Km = { ultimo: number | null; data: string | null; atual: number | null; estimado: boolean; porDia: number | null };
/** O km atual vem da leitura de data mais recente, nunca do registro mais novo. */
export function kmAtual(pontos: Ponto[], hoje: string): Km {
  const u = pontos.at(-1);
  if (!u) return { ultimo: null, data: null, atual: null, estimado: false, porDia: null };
  const ref = pontos.find(p => diasEntre(p.data, u.data) <= 365 && p.km < u.km);
  const dias = ref ? diasEntre(ref.data, u.data) : 0;
  let porDia = ref && dias >= 7 ? (u.km - ref.km) / dias : null;
  if (porDia != null && porDia > 500) porDia = null;
  const passados = Math.max(0, diasEntre(u.data, hoje));
  const extra = porDia ? Math.round(porDia * passados) : 0;
  return { ultimo: u.km, data: u.data, atual: u.km + extra, estimado: extra > 0, porDia };
}
/** Devolve a leitura que contradiz o km informado, se houver. */
export function conflitoKm(pontos: Ponto[], data: string, km: number) {
  return pontos.findLast(p => p.data <= data && p.km > km) ?? pontos.find(p => p.data > data && p.km < km) ?? null;
}

/* ---------- situação de cada item ---------- */
export type Situacao = 'vencido' | 'proximo' | 'sem_historico' | 'em_dia';
export type Status = {
  item: Item; situacao: Situacao;
  ultima: { data: string; km: number | null } | null;
  proxData: string | null; proxKm: number | null;
  faltaKm: number | null; faltaDias: number | null; mm: number | null; mmBaixo: boolean;
};
export function statusItem(item: Item, servicos: Servico[], kmHoje: number | null, hoje: string): Status {
  const eventos: { data: string; km: number | null; criado: string }[] = [];
  if (item.base_data) eventos.push({ data: item.base_data, km: item.base_km, criado: '' });
  const medidas: { data: string; criado: string; mm: number | null; trocou: boolean }[] = [];
  for (const s of servicos) for (const i of s.itens) {
    if (i.item_id !== item.id) continue;
    // Só verificar uma peça de troca não reinicia o prazo dela.
    if (i.acao === 'trocou' || item.acao === 'verificar') eventos.push({ data: s.data, km: s.km, criado: s.criado_em });
    if (i.mm != null || i.acao === 'trocou') medidas.push({ data: s.data, criado: s.criado_em, mm: i.mm, trocou: i.acao === 'trocou' });
  }
  const ordem = (a: { data: string; criado: string }, b: { data: string; criado: string }) =>
    a.data.localeCompare(b.data) || a.criado.localeCompare(b.criado);
  const u = eventos.sort(ordem).at(-1) ?? null;
  const mm = medidas.sort(ordem).at(-1)?.mm ?? null;
  const mmBaixo = item.id === 'pastilhas' && mm != null && mm <= PASTILHA_MIN_MM;

  const proxData = u && item.meses ? somarMeses(u.data, item.meses) : null;
  const proxKm = u && u.km != null && item.km ? u.km + item.km : null;
  const faltaDias = proxData ? diasEntre(hoje, proxData) : null;
  const faltaKm = proxKm != null && kmHoje != null ? proxKm - kmHoje : null;

  let situacao: Situacao = 'em_dia';
  if (mmBaixo || (faltaKm != null && faltaKm <= 0) || (faltaDias != null && faltaDias < 0)) situacao = 'vencido';
  else if (faltaKm == null && faltaDias == null) situacao = 'sem_historico';
  else if ((faltaKm != null && faltaKm <= 1000) || (faltaDias != null && faltaDias <= 30)) situacao = 'proximo';
  return { item, situacao, ultima: u && { data: u.data, km: u.km }, proxData, proxKm, faltaKm, faltaDias, mm, mmBaixo };
}
const PESO: Record<Situacao, number> = { vencido: 0, proximo: 1, sem_historico: 2, em_dia: 3 };
/** Dias aproximados até vencer, para comparar km com tempo. */
const urgencia = (s: Status, porDia: number | null) =>
  Math.min(s.faltaDias ?? Infinity, s.faltaKm != null ? s.faltaKm / (porDia || 33) : Infinity, s.mmBaixo ? -9999 : Infinity);
export function statusTodos(e: ComKm & Pick<Estado, 'itens'>, hoje: string) {
  const km = kmAtual(pontosKm(e), hoje);
  const lista = e.itens.filter(i => i.ativo).map(i => statusItem(i, e.servicos, km.atual, hoje));
  lista.sort((a, b) => {
    const ca = a.item.critico && a.situacao !== 'em_dia' ? 0 : 1, cb = b.item.critico && b.situacao !== 'em_dia' ? 0 : 1;
    if (ca !== cb) return ca - cb;
    if (PESO[a.situacao] !== PESO[b.situacao]) return PESO[a.situacao] - PESO[b.situacao];
    const ua = urgencia(a, km.porDia), ub = urgencia(b, km.porDia);
    return ua === ub ? a.item.ordem - b.item.ordem : ua - ub;
  });
  return { km, lista };
}

/* ---------- gastos ---------- */
export type Periodo = 'dia' | 'semana' | 'mes' | 'ano';
export type Faixa = { de: string; ate: string };
export function faixa(p: Periodo, ref: string): Faixa {
  if (p === 'dia') return { de: ref, ate: ref };
  if (p === 'semana') {
    const de = somarDias(ref, -((new Date(paraUTC(ref)).getUTCDay() + 6) % 7));
    return { de, ate: somarDias(de, 6) };
  }
  if (p === 'mes') { const de = ref.slice(0, 7) + '-01'; return { de, ate: somarDias(somarMeses(de, 1), -1) }; }
  return { de: ref.slice(0, 4) + '-01-01', ate: ref.slice(0, 4) + '-12-31' };
}
export function mover(p: Periodo, ref: string, n: number) {
  if (p === 'dia') return somarDias(ref, n);
  if (p === 'semana') return somarDias(ref, 7 * n);
  return somarMeses(faixa(p, ref).de, p === 'mes' ? n : 12 * n);
}
export const faixaAnterior = (f: Faixa): Faixa => {
  const ate = somarDias(f.de, -1); return { de: somarDias(ate, -diasEntre(f.de, f.ate)), ate };
};
export const naFaixa = <T extends { data: string }>(s: T[], f: Faixa) => s.filter(x => x.data >= f.de && x.data <= f.ate);
export const total = (s: { valor: number }[]) => s.reduce((t, x) => t + x.valor, 0);
/** Serviço com itens de categorias diferentes tem um valor só, então vai para "Vários itens". */
export function categoriaDe(s: Servico) {
  const c = new Set(s.itens.map(i => i.categoria));
  return c.size === 1 ? [...c][0] : c.size ? 'Vários itens' : 'Outros';
}
export function agrupar<T extends { valor: number }>(s: T[], chave: (x: T) => string) {
  const m = new Map<string, number>();
  for (const x of s) if (x.valor) m.set(chave(x), (m.get(chave(x)) ?? 0) + x.valor);
  return [...m].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor);
}
export function ultimosMeses(s: { data: string; valor: number }[], hoje: string, n = 12) {
  const base = faixa('mes', hoje).de;
  return Array.from({ length: n }, (_, i) => {
    const mes = somarMeses(base, i - n + 1);
    return { mes, valor: total(naFaixa(s, faixa('mes', mes))) };
  });
}
/** Centavos por km. Só com pelo menos 500 km e 30 dias entre a primeira e a última leitura. */
export function custoPorKm(e: ComKm) {
  const p = pontosKm(e);
  if (p.length < 2) return null;
  const a = p[0], b = p.at(-1)!;
  const km = b.km - a.km;
  if (km < 500 || diasEntre(a.data, b.data) < 30) return null;
  return { valor: total(naFaixa([...e.servicos, ...(e.abastecimentos ?? [])], { de: a.data, ate: b.data })) / km, km, desde: a.data };
}

/* ---------- gasolina e postos ---------- */
/** Distância em metros. */
export function distancia(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(x));
}
export type Ranking = { posto: Posto | null; vezes: number; valor: number; porLitro: number | null; ultima: string };
/** Postos do que mais recebeu dinheiro ao que menos recebeu. */
export function rankingPostos(abs: Abastecimento[], postos: Posto[]): Ranking[] {
  const m = new Map<string | null, Abastecimento[]>();
  for (const a of abs) m.set(a.posto_id, [...(m.get(a.posto_id) ?? []), a]);
  return [...m].map(([id, l]) => {
    const com = l.filter(a => a.litros);
    return {
      posto: postos.find(p => p.id === id) ?? null, vezes: l.length, valor: total(l),
      porLitro: com.length ? total(com) / com.reduce((t, a) => t + a.litros!, 0) : null,
      ultima: l.reduce((u, a) => a.data > u ? a.data : u, ''),
    };
  }).sort((a, b) => Number(!a.posto) - Number(!b.posto) || b.valor - a.valor || b.vezes - a.vezes);
}
