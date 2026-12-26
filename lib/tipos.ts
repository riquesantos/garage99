export type AcaoItem = 'trocar' | 'verificar' | 'fazer';
export type AcaoFeita = 'trocou' | 'verificou';
export type TipoServico = 'preventiva' | 'corretiva' | 'melhoria';

export type Item = {
  id: string; nome: string; acao: AcaoItem; categoria: string;
  km: number | null; meses: number | null;
  ativo: boolean; critico: boolean; ordem: number;
  base_data: string | null; base_km: number | null;
};
export type Leitura = { id: string; data: string; km: number; criado_em: string };
export type ItemServico = { item_id: string | null; nome: string; categoria: string; acao: AcaoFeita; mm: number | null };
/** Valores em centavos. `leitura` diz se o km foi conferido no painel. */
export type Servico = {
  id: string; data: string; km: number | null; leitura: boolean; tipo: TipoServico;
  valor: number; pecas: number | null; mao: number | null;
  oficina: string; peca: string; obs: string; foto: string | null;
  criado_em: string; itens: ItemServico[];
};
export type Carro = { versao: string; cambio: string; configurado: boolean };
export type Estado = {
  carro: Carro; itens: Item[]; leituras: Leitura[]; servicos: Servico[]; chavePush: string;
};
