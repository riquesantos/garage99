import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { configFixa, transacao } from './db.ts';

const NOME = 'garage99';
const ANO = 365 * 86400;
const sha = (s: string) => createHash('sha256').update(s).digest();
const segredo = () => configFixa('segredo', () => randomBytes(32).toString('hex'));
export const iguais = (a: string, b: string) => timingSafeEqual(sha(a), sha(b));

/** Trocar a senha na Vercel derruba as sessões antigas. */
const assinar = async (exp: string) =>
  createHmac('sha256', await segredo()).update(`${exp}.${sha(process.env.APP_PASSWORD ?? '').toString('hex')}`).digest('hex');

export async function logado() {
  if (!process.env.APP_PASSWORD) return false;
  const [exp, ass] = ((await cookies()).get(NOME)?.value ?? '').split('.');
  return !!ass && Number(exp) > Date.now() && iguais(ass, await assinar(exp));
}
export async function entrar(senha: string): Promise<'ok' | 'errada' | 'espera'> {
  const r = await transacao(async c => {
    await c.query(`insert into config values ('tentativas','{"n":0,"ate":0}') on conflict do nothing`);
    const { rows } = await c.query(`select valor from config where chave='tentativas' for update`);
    const t = rows[0].valor as { n: number; ate: number };
    if (t.ate > Date.now()) return 'espera' as const;
    const ok = iguais(senha, process.env.APP_PASSWORD!);
    const n = ok ? 0 : t.n + 1;
    await c.query(`update config set valor=$1 where chave='tentativas'`,
      [JSON.stringify(n >= 8 ? { n: 0, ate: Date.now() + 5 * 60_000 } : { n, ate: 0 })]);
    return ok ? 'ok' as const : 'errada' as const;
  });
  if (r === 'ok') {
    const exp = String(Date.now() + ANO * 1000);
    (await cookies()).set(NOME, `${exp}.${await assinar(exp)}`, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: ANO, path: '/',
    });
  }
  return r;
}
export const sair = async () => { (await cookies()).delete(NOME); };
