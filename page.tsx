import App from '@/components/App.tsx';
import { hojeSP } from '@/lib/calc.ts';
import { lerEstado } from '@/lib/estado.ts';
import type { Estado } from '@/lib/tipos.ts';
export const dynamic = 'force-dynamic';

export default async function Pagina({ searchParams }: { searchParams: Promise<{ tela?: string }> }) {
  const { tela } = await searchParams;
  let estado: Estado | null = null;
  try { estado = await lerEstado(); } catch (e) { console.error('pagina', e); }
  if (estado) return <App inicial={estado} hojeInicial={hojeSP()} abrirKm={tela === 'km'} />;
  const semBanco = !process.env.DATABASE_URL && !process.env.POSTGRES_URL;
  return (
    <main className="entrada">
      <img src="/carro.svg" alt="" />
      <h1>Garage 99</h1>
      <p>{semBanco ? 'Falta ligar o banco. Na Vercel, abra o projeto, vá em Storage, crie um banco Neon, conecte ao projeto e faça um Redeploy.' : 'Não consegui acessar o banco agora. Seus dados continuam lá.'}</p>
      {!semBanco && <div className="bts"><a className="bt" style={{ display: 'grid', placeItems: 'center', textDecoration: 'none' }} href="/">Tentar de novo</a></div>}
    </main>
  );
}
