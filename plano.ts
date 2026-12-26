import type { Item } from './tipos.ts';

type Linha = [id: string, nome: string, acao: Item['acao'], categoria: string, km: number | null, meses: number | null];

/** Intervalos de referência para Civic 1999 em uso urbano. Tudo é editável no app. */
const linhas: Linha[] = [
  ['correia', 'Correia dentada, tensor e bomba d\'água', 'trocar', 'Motor', 100000, 60],
  ['oleo', 'Óleo e filtro', 'trocar', 'Motor', 6000, 6],
  ['pastilhas', 'Pastilhas de freio', 'verificar', 'Freios', 10000, 6],
  ['fluido-freio', 'Fluido de freio', 'trocar', 'Freios', 48000, 24],
  ['arrefecimento', 'Fluido de arrefecimento', 'trocar', 'Motor', 48000, 24],
  ['cambio', 'Óleo do câmbio', 'trocar', 'Câmbio', 48000, 24],
  ['filtro-ar', 'Filtro de ar', 'trocar', 'Motor', 24000, 12],
  ['filtro-combustivel', 'Filtro de combustível', 'trocar', 'Motor', 20000, 24],
  ['velas', 'Velas', 'trocar', 'Motor', 48000, 24],
  ['cabos-vela', 'Cabos de vela, tampa e rotor', 'verificar', 'Motor', 48000, 24],
  ['correias-aux', 'Correias auxiliares', 'verificar', 'Motor', 24000, 12],
  ['valvulas', 'Folga de válvulas', 'verificar', 'Motor', 48000, 24],
  ['discos', 'Discos de freio', 'verificar', 'Freios', 20000, 12],
  ['freio-traseiro', 'Freio traseiro', 'verificar', 'Freios', 20000, 12],
  ['pneus', 'Pneus', 'verificar', 'Pneus', 10000, 6],
  ['rodizio', 'Rodízio de pneus', 'fazer', 'Pneus', 10000, 12],
  ['alinhamento', 'Alinhamento e balanceamento', 'fazer', 'Pneus', 10000, 12],
  ['suspensao', 'Suspensão, buchas e coifas', 'verificar', 'Suspensão', 10000, 12],
  ['mangueiras', 'Mangueiras e vazamentos', 'verificar', 'Motor', 10000, 12],
  ['bateria', 'Bateria', 'verificar', 'Elétrica', null, 12],
  ['palhetas', 'Palhetas', 'trocar', 'Outros', null, 12],
  ['ar', 'Ar-condicionado', 'verificar', 'Outros', null, 12],
];

export const PLANO: Item[] = linhas.map(([id, nome, acao, categoria, km, meses], i) => ({
  id, nome, acao, categoria, km, meses, ativo: true, critico: id === 'correia', ordem: i, base_data: null, base_km: null,
}));

export const CATEGORIAS = ['Motor', 'Freios', 'Pneus', 'Suspensão', 'Elétrica', 'Câmbio', 'Outros'];
export const PASTILHA_MIN_MM = 3;
