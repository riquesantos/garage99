'use client';
import { useEffect, useState } from 'react';
import { lerEstado } from '@/lib/local.ts';
import type { Estado } from '@/lib/tipos.ts';
import App from './App.tsx';

/** Lê os dados do aparelho antes de mostrar o app. */
export default function Entrada() {
  const [e, setE] = useState<Estado | null>(null), [erro, setErro] = useState(false);
  useEffect(() => { lerEstado().then(setE, x => { console.error(x); setErro(true); }); }, []);
  if (e) return <App inicial={e} />;
  return (
    <main className="entrada">
      <img src="/carro.svg" alt="" />
      <h1>Garage 99</h1>
      {erro && <><p>Não consegui abrir os dados neste aparelho. Se estiver em aba anônima, abra pelo ícone da Tela de Início.</p><div className="bts"><button className="bt" onClick={() => location.reload()}>Tentar de novo</button></div></>}
    </main>
  );
}
