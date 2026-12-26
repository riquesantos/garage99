'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { hojeSP, statusTodos } from '@/lib/calc.ts';
import { gravar, lerEstado } from '@/lib/local.ts';
import type { Abastecimento, Estado, Servico } from '@/lib/tipos.ts';
import { Contexto, Folha, Ic, type Aba, type Ctx } from './base.tsx';
import Ajustes from './Ajustes.tsx';
import Comeco from './Comeco.tsx';
import Gastos from './Gastos.tsx';
import Historico from './Historico.tsx';
import Inicio from './Inicio.tsx';
import Abastecer from './Abastecer.tsx';
import KmFolha from './KmFolha.tsx';
import Plano from './Plano.tsx';
import Registrar from './Registrar.tsx';

type Pergunta = { texto: string; sim: string; perigo?: boolean; ok: (v: boolean) => void };
const MENU: [Aba, string][] = [['inicio', 'Início'], ['historico', 'Histórico'], ['registrar', 'Registrar'], ['gastos', 'Gastos'], ['plano', 'Revisões']];

export default function App({ inicial }: { inicial: Estado }) {
  const [e, setE] = useState(inicial), [hoje, setHoje] = useState(() => hojeSP());
  const [aba, setAba] = useState<Aba>('inicio');
  const [km, setKm] = useState(false), [ajustes, setAjustes] = useState(false);
  const [editando, setEditando] = useState<Servico | null>(null);
  const [ab, setAb] = useState<Abastecimento | 'novo' | null>(null);
  const [perg, setPerg] = useState<Pergunta | null>(null), [toast, setToast] = useState('');
  const relogio = useRef<ReturnType<typeof setTimeout>>(undefined);

  const ir = useCallback((a: Aba) => { setAba(a); scrollTo(0, 0); }, []);
  const agir = useCallback<Ctx['agir']>(async a => { setE(await gravar(a)); }, []);
  const confirmar = useCallback<Ctx['confirmar']>((texto, sim, perigo) => new Promise(ok => setPerg({ texto, sim, perigo, ok })), []);
  const avisar = useCallback((t: string) => { clearTimeout(relogio.current); setToast(t); relogio.current = setTimeout(() => setToast(''), 3500); }, []);

  useEffect(() => {
    navigator.storage?.persist?.().catch(() => {}); // pede para o aparelho não limpar os dados
    navigator.serviceWorker?.register('/sw.js').then(() => navigator.serviceWorker.ready).then(async () => {
      const c = await caches.open('garage-99');
      const usados = performance.getEntriesByType('resource').map(r => r.name).filter(n => n.startsWith(location.origin));
      await Promise.allSettled(['/', '/carro.svg', ...new Set(usados)].map(u => c.add(u)));
    }).catch(() => {});
    // O iPhone deixa o app aberto por dias: ao voltar, atualiza a data e os dados.
    const voltar = () => { if (document.visibilityState === 'visible') { setHoje(hojeSP()); lerEstado().then(setE, () => {}); } };
    document.addEventListener('visibilitychange', voltar);
    return () => document.removeEventListener('visibilitychange', voltar);
  }, []);

  const st = useMemo(() => statusTodos(e, hoje), [e, hoje]);
  const ctx = useMemo<Ctx>(() => ({ e, hoje, st, agir, confirmar, avisar, ir, editar: setEditando, abastecer: a => setAb(a ?? 'novo'), abrirKm: () => setKm(true), abrirAjustes: () => setAjustes(true) }), [e, hoje, st, agir, confirmar, avisar, ir]);
  const responder = (v: boolean) => { perg?.ok(v); setPerg(null); };

  return (
    <Contexto.Provider value={ctx}>
      {!e.carro.configurado ? <Comeco /> : <>
        {aba === 'inicio' && <Inicio />}
        {aba === 'historico' && <Historico />}
        {/* Fica montada para não perder o que foi digitado ao trocar de aba */}
        <main className="tela" hidden={aba !== 'registrar'}><div className="topo"><h1>Registrar manutenção</h1></div><Registrar /></main>
        {aba === 'gastos' && <Gastos />}
        {aba === 'plano' && <Plano />}
        <nav className="menu" aria-label="Menu"><div>
          {MENU.map(([k, t]) => k === 'registrar'
            ? <button key={k} className="mais" aria-label="Registrar manutenção" aria-current={aba === k ? 'page' : undefined} onClick={() => ir(k)}><span><Ic n="mais" t={28} /></span></button>
            : <button key={k} aria-current={aba === k ? 'page' : undefined} onClick={() => ir(k)}><Ic n={k} />{t}</button>)}
        </div></nav>
      </>}
      {km && e.carro.configurado && <KmFolha fechar={() => setKm(false)} />}
      {ajustes && <Ajustes fechar={() => setAjustes(false)} />}
      {ab && <Abastecer original={ab === 'novo' ? undefined : ab} fechar={() => setAb(null)} />}
      {editando && <Folha titulo="Editar registro" fechar={() => setEditando(null)}><Registrar key={editando.id} original={editando} fechar={() => setEditando(null)} /></Folha>}
      {perg && <Folha titulo="Confirmar" fechar={() => responder(false)}>
        <p>{perg.texto}</p>
        <div className="bts dois"><button className="bt sec" onClick={() => responder(false)}>Voltar</button><button className={perg.perigo ? 'bt perigo' : 'bt'} onClick={() => responder(true)}>{perg.sim}</button></div>
      </Folha>}
      <div role="status">{toast && <div className="toast">{toast}</div>}</div>
    </Contexto.Provider>
  );
}
