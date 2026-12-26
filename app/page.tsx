import App from '@/components/App.tsx';
import Entrar from '@/components/Entrar.tsx';
import { hojeSP } from '@/lib/calc.ts';
import { lerEstado } from '@/lib/estado.ts';
import { logado } from '@/lib/sessao.ts';
import type { Estado } from '@/lib/tipos.ts';
export const dynamic = 'force-dynamic';

export default async function Pagina({ searchParams }: { searchParams: Promise<{ tela?: string }> }) {
  const { tela } = await searchParams;
  let estado: Estado | null = null, erro = '';
  try { if (await logado()) estado = await lerEstado(); }
  catch (e) { console.error('pagina', e); erro = 'Não consegui acessar o banco. Confira a conexão com o Neon na Vercel e abra de novo.'; }
  return estado ? <App inicial={estado} hojeInicial={hojeSP()} abrirKm={tela === 'km'} /> : <Entrar aviso={erro} />;
}
