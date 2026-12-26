'use client';
import { useEffect, useRef, useState } from 'react';
import { Erro, lerInt, Seg, usarBackup, useApp, useEnvio } from './base.tsx';

const PRINCIPAIS = ['correia', 'oleo', 'pastilhas', 'fluido-freio', 'arrefecimento', 'cambio', 'velas', 'pneus', 'bateria'];
export default function Comeco() {
  const { e, hoje, agir } = useApp();
  const [passo, setPasso] = useState(1), [km, setKm] = useState(''), [versao, setVersao] = useState(''), [cambio, setCambio] = useState('');
  const [id] = useState(() => crypto.randomUUID());
  const [b, setB] = useState<Record<string, { data: string; km: string }>>({});
  const { indo, erro, setErro, enviar } = useEnvio();
  const arq = useRef<HTMLInputElement>(null);
  // No iPhone, o Safari e o app da Tela de Início guardam dados separados.
  const [noSafari, setNoSafari] = useState(false);
  useEffect(() => setNoSafari(/iPhone|iPad/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches), []);
  const muda = (i: string, k: 'data' | 'km', v: string) => setB(x => ({ ...x, [i]: { ...(x[i] ?? { data: '', km: '' }), [k]: v } }));
  const fim = (comBases: boolean) => {
    const bases = PRINCIPAIS.map(i => ({ item_id: i, data: b[i]?.data || null, km: lerInt(b[i]?.km ?? '') }));
    if (comBases && bases.some(x => x.data && x.data > hoje)) return setErro('Tem uma data no futuro. Confira.');
    if (comBases && bases.some(x => !x.data && x.km != null)) return setErro('Onde você colocou km, informe também a data.');
    enviar(async () => {
      const k = lerInt(km);
      if (k != null) await agir({ acao: 'km', id, data: hoje, km: k });
      if (comBases) await agir({ acao: 'bases', bases: bases.filter(x => x.data) });
      await agir({ acao: 'carro', versao, cambio, configurado: true });
    });
  };
  return (
    <main className="tela">
      <div className="topo"><div className="marca"><img src="/carro.svg" alt="" /><h1>Garage 99</h1></div></div>
      {noSafari && passo === 1 && <section className="cartao"><h2>Primeiro, instale o app</h2><p>Toque em Compartilhar e em Adicionar à Tela de Início. Depois abra pelo ícone e comece por lá. O que você cadastrar aqui no Safari não aparece no app instalado.</p></section>}
      {passo === 1 ? <section className="cartao"><h2>Sobre o seu Civic 1999</h2>
        <label className="campo"><span>Km no painel hoje</span><input className="grande" inputMode="numeric" autoComplete="off" value={km} onChange={ev => setKm(ev.target.value)} /></label>
        <div className="campo"><span>Versão</span><Seg rotulo="Versão" v={versao} ops={[['LX', 'LX'], ['EX', 'EX'], ['', 'Não sei']]} mudar={setVersao} /></div>
        <div className="campo"><span>Câmbio</span><Seg rotulo="Câmbio" v={cambio} ops={[['manual', 'Manual'], ['automático', 'Automático']]} mudar={setCambio} /></div>
        <div className="bts"><button className="bt" onClick={() => { setPasso(2); scrollTo(0, 0); }}>Continuar</button><button className="bt sec" disabled={indo} onClick={() => arq.current?.click()}>Já tenho um backup</button></div><Erro t={erro} />
        <input ref={arq} type="file" accept=".json,application/json" hidden onChange={ev => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) enviar(() => usarBackup(f, agir)); }} />
      </section> : <>
        <h2 style={{ fontSize: 19 }}>Quando trocou pela última vez?</h2>
        <p className="fraco" style={{ margin: '6px 0 14px' }}>Pode ser aproximado. O que você não souber, deixe em branco e fica como sem histórico.</p>
        {PRINCIPAIS.map(i => e.itens.find(x => x.id === i)).filter(x => !!x).map(i => <section className="cartao" key={i.id}><h2>{i.nome}</h2>
          <div className="dois">
            <label className="campo" style={{ margin: 0 }}><span>Data</span><input type="date" max={hoje} value={b[i.id]?.data ?? ''} onChange={ev => muda(i.id, 'data', ev.target.value)} /></label>
            <label className="campo" style={{ margin: 0 }}><span>Km (se souber)</span><input inputMode="numeric" value={b[i.id]?.km ?? ''} onChange={ev => muda(i.id, 'km', ev.target.value)} /></label>
          </div></section>)}
        <Erro t={erro} />
        <div className="bts"><button className="bt" disabled={indo} onClick={() => fim(true)}>{indo ? 'Salvando…' : 'Concluir'}</button><button className="bt sec" disabled={indo} onClick={() => fim(false)}>Não sei nenhuma, pular</button></div>
      </>}
    </main>
  );
}
