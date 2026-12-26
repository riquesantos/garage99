import 'server-only';
import pg from 'pg';
import { PLANO } from './plano.ts';
import type { Carro, Estado } from './tipos.ts';

pg.types.setTypeParser(1082, v => v); // date continua como texto AAAA-MM-DD

const SCHEMA = `
create table if not exists config (chave text primary key, valor jsonb not null);
create table if not exists itens (
  id text primary key, nome text not null, acao text not null, categoria text not null,
  km int, meses int, ativo boolean not null default true, critico boolean not null default false,
  ordem int not null default 0, base_data date, base_km int);
create table if not exists leituras (
  id uuid primary key, data date not null, km int not null, criado_em timestamptz not null default now());
create table if not exists servicos (
  id uuid primary key, data date not null, km int, leitura boolean not null default false, tipo text not null,
  valor int not null default 0, pecas int, mao int,
  oficina text not null default '', peca text not null default '', obs text not null default '',
  foto uuid, criado_em timestamptz not null default now());
create table if not exists servico_itens (
  servico_id uuid not null references servicos(id) on delete cascade, pos int not null,
  item_id text references itens(id) on delete set null,
  nome text not null, categoria text not null, acao text not null, mm real, primary key (servico_id, pos));
create table if not exists fotos (id uuid primary key, dados bytea not null, criado_em timestamptz not null default now());
create table if not exists aparelhos (endpoint text primary key, chaves jsonb not null);
create table if not exists postos (id text primary key, nome text not null, rua text not null default '', lat double precision, lng double precision);
create table if not exists abastecimentos (
  id uuid primary key, data date not null, valor int not null, litros real, combustivel text not null,
  km int, leitura boolean not null default false, posto_id text references postos(id) on delete set null, criado_em timestamptz not null default now());
create table if not exists copias (id text primary key, criado_em timestamptz not null default now(), registros int not null, dados jsonb not null);
create table if not exists avisos (chave text primary key, enviado_em timestamptz not null default now());
`;

const g = globalThis as unknown as { pool?: pg.Pool; pronto?: Promise<void> };
function pool() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error('Banco não configurado: falta DATABASE_URL');
  if (!g.pool) {
    g.pool = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 15_000 });
    g.pool.on('error', e => console.error('banco', e.message)); // o Neon derruba conexões ociosas
  }
  return g.pool;
}
export type Cx = Pick<pg.PoolClient, 'query'>;

async function direto<T>(fn: (c: Cx) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  let erro: Error | undefined;
  try {
    await c.query('begin');
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    erro = e as Error;
    await c.query('rollback').catch(() => {});
    throw e;
  } finally { c.release(erro && !('code' in erro) ? erro : undefined); }
}
/** Cria as tabelas e o plano inicial na primeira vez que o app abre. */
function preparar() {
  g.pronto ??= direto(async c => {
    await c.query('select pg_advisory_xact_lock(1999)');
    await c.query(SCHEMA);
    const { rowCount } = await c.query(`insert into config values ('plano', '1') on conflict do nothing`);
    if (rowCount) for (const i of PLANO) await inserirItem(c, i);
  }).catch(e => { g.pronto = undefined; throw e; });
  return g.pronto;
}
export async function transacao<T>(fn: (c: Cx) => Promise<T>) { await preparar(); return direto(fn); }
export async function q<T extends pg.QueryResultRow>(sql: string, p: unknown[] = []) {
  await preparar();
  return (await pool().query<T>(sql, p)).rows;
}
export const inserirItem = (c: Cx, i: Estado['itens'][number]) => c.query(
  `insert into itens (id,nome,acao,categoria,km,meses,ativo,critico,ordem,base_data,base_km)
   values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
   on conflict (id) do update set nome=$2, acao=$3, categoria=$4, km=$5, meses=$6, ativo=$7`,
  [i.id, i.nome, i.acao, i.categoria, i.km, i.meses, i.ativo, i.critico, i.ordem, i.base_data, i.base_km]);

export async function lerConfig<T>(chave: string): Promise<T | null> {
  return (await q<{ valor: T }>('select valor from config where chave=$1', [chave]))[0]?.valor ?? null;
}
/** Grava só se ainda não existir e devolve o valor que ficou. */
export async function configFixa<T>(chave: string, criar: () => T): Promise<T> {
  const atual = await lerConfig<T>(chave);
  if (atual) return atual;
  await q('insert into config values ($1,$2) on conflict do nothing', [chave, JSON.stringify(criar())]);
  return (await lerConfig<T>(chave))!;
}
export async function lerDados(): Promise<Omit<Estado, 'chavePush'>> {
  const [carro, itens, leituras, servicos, postos, abastecimentos, copias] = await Promise.all([
    lerConfig<Carro>('carro'),
    q('select * from itens order by ordem, nome'),
    q('select * from leituras order by data, criado_em'),
    q(`select s.*, coalesce((select json_agg(json_build_object('item_id',i.item_id,'nome',i.nome,'categoria',i.categoria,'acao',i.acao,'mm',i.mm) order by i.pos)
       from servico_itens i where i.servico_id=s.id), '[]') as itens from servicos s order by s.data desc, s.criado_em desc`),
    q('select * from postos order by nome'),
    q('select * from abastecimentos order by data desc, criado_em desc'),
    q('select id, registros from copias order by criado_em desc'),
  ]);
  return JSON.parse(JSON.stringify({ carro: carro ?? { versao: '', cambio: '', configurado: false }, itens, leituras, servicos, postos, abastecimentos, copias }));
}

/** Guarda uma cópia de tudo antes de mexer: uma por dia, e outra antes de cada restauração. */
export async function guardarCopia(id: string) {
  if ((await q('select 1 from copias where id=$1', [id])).length) return;
  const { copias: _, ...d } = await lerDados();
  const registros = d.servicos.length + d.abastecimentos.length;
  if (!registros && !d.leituras.length) return;
  await q('insert into copias (id,registros,dados) values ($1,$2,$3) on conflict do nothing', [id, registros, JSON.stringify({ app: 'garage-99', ...d })]);
  await q(`delete from copias where criado_em < now() - interval '90 days'`);
}
