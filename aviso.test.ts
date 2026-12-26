import test from 'node:test';
import assert from 'node:assert/strict';
import { montarAviso } from './aviso.ts';
import { PLANO } from './plano.ts';

const itens = PLANO.map(i => i.id === 'oleo' ? { ...i, base_data: '2026-01-01', base_km: 1000 } : i);
const e = { abastecimentos: [], itens, servicos: [], leituras: [{ id: '1', data: '2026-12-20', km: 9000, criado_em: '' }] };
test('avisa vencido uma vez por semana', () => {
  assert.match(montarAviso(e, new Map(), '2026-12-26')!.texto, /Vencido: Óleo/);
  assert.equal(montarAviso(e, new Map([['oleo:vencido', '2026-12-20']]), '2026-12-26'), null);
  assert.ok(montarAviso(e, new Map([['oleo:vencido', '2026-12-19']]), '2026-12-26'));
});
test('pede o km a cada 15 dias e abre na tela certa', () => {
  const a = montarAviso({ ...e, itens: PLANO }, new Map(), '2027-01-04')!;
  assert.deepEqual([a.url, a.chaves], ['/?tela=km', ['km']]);
  assert.equal(montarAviso({ ...e, itens: PLANO }, new Map([['km', '2027-01-04']]), '2027-01-18'), null);
});
