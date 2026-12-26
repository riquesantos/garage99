import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from './calc.ts';
import { PLANO } from './plano.ts';
import type { Servico, Leitura } from './tipos.ts';

const item = (id: string) => ({ ...PLANO.find(i => i.id === id)! });
let n = 0;
const serv = (data: string, km: number | null, itens: [string, 'trocou' | 'verificou', number?][], valor = 0, x: Partial<Servico> = {}): Servico => ({
  id: String(++n), data, km, leitura: true, tipo: 'preventiva', valor, pecas: null, mao: null, oficina: '', peca: '', obs: '', foto: null,
  criado_em: `2026-01-01T00:00:${String(n % 60).padStart(2, '0')}Z`,
  itens: itens.map(([id, acao, mm]) => ({ item_id: id, nome: id, categoria: item(id).categoria, acao, mm: mm ?? null })), ...x,
});
const leit = (data: string, km: number): Leitura => ({ id: String(++n), data, km, criado_em: '2026-01-01T00:00:00Z' });
const HOJE = '2026-12-26';

test('vence por km antes do tempo', () => {
  const s = [serv('2026-11-01', 200000, [['oleo', 'trocou']])];
  assert.equal(c.statusItem(item('oleo'), s, 204000, HOJE).situacao, 'em_dia');
  assert.equal(c.statusItem(item('oleo'), s, 205000, HOJE).situacao, 'proximo');
  assert.equal(c.statusItem(item('oleo'), s, 206000, HOJE).situacao, 'vencido');
});
test('vence por tempo antes do km', () => {
  const com = (d: string) => c.statusItem(item('oleo'), [serv(d, 200000, [['oleo', 'trocou']])], 200100, HOJE);
  assert.equal(com('2026-06-25').situacao, 'vencido');
  assert.equal(com('2026-06-26').faltaDias, 0);
  assert.equal(com('2026-06-26').situacao, 'proximo');
  assert.equal(com('2026-07-27').situacao, 'em_dia');
});
test('sem histórico nunca aparece em dia', () => {
  for (const i of PLANO) assert.equal(c.statusItem(i, [], 200000, HOJE).situacao, 'sem_historico');
  const { lista } = c.statusTodos({ itens: PLANO, servicos: [], leituras: [leit(HOJE, 200000)] }, HOJE);
  assert.equal(lista[0].item.id, 'correia');
});
test('só verificar não reinicia o prazo de troca', () => {
  const s = [serv('2026-01-10', 200000, [['oleo', 'trocou']]), serv('2026-12-01', 205500, [['oleo', 'verificou']])];
  assert.equal(c.statusItem(item('oleo'), s, 205600, HOJE).ultima?.data, '2026-01-10');
  const p = [serv('2026-12-01', 205500, [['pastilhas', 'verificou', 6]])];
  assert.equal(c.statusItem(item('pastilhas'), p, 205600, HOJE).situacao, 'em_dia');
});
test('pastilha com 3 mm alerta, e trocar limpa a medida', () => {
  const p = [serv('2026-12-01', 205500, [['pastilhas', 'verificou', 3]])];
  assert.equal(c.statusItem(item('pastilhas'), p, 205600, HOJE).situacao, 'vencido');
  p.push(serv('2026-12-10', 205700, [['pastilhas', 'trocou']]));
  assert.equal(c.statusItem(item('pastilhas'), p, 205800, HOJE).situacao, 'em_dia');
});
test('serviço com vários itens conta o valor uma vez', () => {
  const s = [serv('2026-12-10', 1000, [['oleo', 'trocou'], ['pastilhas', 'trocou'], ['velas', 'trocou']], 50000), serv('2026-12-11', 1000, [['oleo', 'trocou'], ['velas', 'trocou']], 10000)];
  assert.equal(c.total(s), 60000);
  const g = c.agrupar(s, c.categoriaDe);
  assert.deepEqual(g, [{ nome: 'Vários itens', valor: 50000 }, { nome: 'Motor', valor: 10000 }]);
});
test('registro retroativo não baixa o km nem substitui troca recente', () => {
  const s = [serv('2026-12-01', 205000, [['oleo', 'trocou']]), serv('2026-03-01', 198000, [['oleo', 'trocou']])];
  const p = c.pontosKm({ leituras: [], servicos: s });
  assert.equal(c.kmAtual(p, '2026-12-01').ultimo, 205000);
  assert.equal(c.statusItem(item('oleo'), s, 205000, HOJE).ultima?.data, '2026-12-01');
  assert.equal(c.conflitoKm(p, '2026-06-01', 200000), null);
  assert.equal(c.conflitoKm(p, '2026-12-20', 204000)?.km, 205000);
  assert.equal(c.conflitoKm(p, '2026-06-01', 207000)?.km, 205000);
});
test('estima km pela média e ignora km não conferido', () => {
  const p = c.pontosKm({ leituras: [leit('2026-11-26', 200000), leit('2026-12-16', 200600)], servicos: [serv('2026-12-20', 200600, [['oleo', 'trocou']], 0, { leitura: false })] });
  const k = c.kmAtual(p, HOJE);
  assert.deepEqual([k.ultimo, k.atual, k.estimado], [200600, 200900, true]);
});
test('totais por dia, semana, mês e ano', () => {
  const s = [['2026-12-26', 1], ['2026-12-21', 10], ['2026-12-20', 100], ['2026-12-01', 1000], ['2026-11-30', 10000], ['2025-12-31', 100000]]
    .map(([d, v]) => serv(d as string, null, [], v as number));
  const t = (p: c.Periodo) => c.total(c.naFaixa(s, c.faixa(p, HOJE)));
  assert.deepEqual([t('dia'), t('semana'), t('mes'), t('ano')], [1, 11, 1111, 11111]);
  assert.deepEqual(c.faixa('semana', '2026-12-27'), { de: '2026-12-21', ate: '2026-12-27' });
  assert.equal(c.ultimosMeses(s, HOJE)[10].valor, 10000);
  assert.equal(c.mover('mes', '2026-03-31', -1), '2026-02-01');
  assert.deepEqual(c.faixaAnterior({ de: '2026-12-10', ate: '2026-12-12' }), { de: '2026-12-07', ate: '2026-12-09' });
});
test('datas: fim de mês, bissexto e fuso de São Paulo', () => {
  assert.equal(c.somarMeses('2027-08-31', 6), '2028-02-29');
  assert.equal(c.hojeSP(new Date('2026-12-27T02:00:00Z')), '2026-12-26');
});
test('custo por km só com dados suficientes', () => {
  assert.equal(c.custoPorKm({ servicos: [], leituras: [leit('2026-12-01', 1000), leit('2026-12-20', 3000)] }), null);
  assert.equal(c.custoPorKm({ servicos: [serv('2026-11-15', null, [], 100000)], leituras: [leit('2026-11-01', 1000), leit('2026-12-20', 3000)] })?.valor, 50);
});

const ab = (data: string, valor: number, posto_id: string | null, litros: number | null = null, km: number | null = null) =>
  ({ id: String(++n), data, valor, litros, combustivel: 'comum' as const, km, leitura: km != null, posto_id, criado_em: '2026-01-01T00:00:00Z' });
test('principais postos: soma, preço por litro e sem posto por último', () => {
  const p = [{ id: 'a', nome: 'A', rua: '', lat: null, lng: null }, { id: 'b', nome: 'B', rua: '', lat: null, lng: null }];
  const r = c.rankingPostos([ab('2026-12-01', 10000, 'a', 20), ab('2026-12-05', 5000, 'a'), ab('2026-12-02', 12000, 'b', 20), ab('2026-12-03', 90000, null)], p);
  assert.deepEqual(r.map(x => [x.posto?.id ?? null, x.vezes, x.valor, x.porLitro, x.ultima]), [['a', 2, 15000, 500, '2026-12-05'], ['b', 1, 12000, 600, '2026-12-02'], [null, 1, 90000, null, '2026-12-03']]);
});
test('km informado no posto atualiza o km do carro', () => {
  const p = c.pontosKm({ leituras: [leit('2026-12-01', 1000)], servicos: [], abastecimentos: [ab('2026-12-26', 100, null, null, 1500), ab('2026-12-26', 100, null)] });
  assert.equal(c.kmAtual(p, HOJE).atual, 1500);
});
test('distância entre dois pontos', () => {
  assert.ok(Math.abs(c.distancia({ lat: -23.5321964, lng: -46.7936745 }, { lat: -23.5322509, lng: -46.7939963 }) - 33) < 2);
});
