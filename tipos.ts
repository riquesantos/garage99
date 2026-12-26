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
export type Posto = { id: string; nome: string; rua: string; lat: number | null; lng: number | null };
export type Combustivel = 'comum' | 'aditivada' | 'premium';
export type Abastecimento = {
  id: string; data: string; valor: number; litros: number | null; combustivel: Combustivel;
  km: number | null; leitura: boolean; posto_id: string | null; criado_em: string;
};
export type Carro = { versao: string; cambio: string; configurado: boolean };
export type Estado = {
  carro: Carro; itens: Item[]; leituras: Leitura[]; servicos: Servico[];
  postos: Posto[]; abastecimentos: Abastecimento[]; copias: { id: string; registros: number }[]; chavePush: string;
};
