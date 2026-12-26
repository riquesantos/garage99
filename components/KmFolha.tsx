'use client';
import { useState } from 'react';
import { conflitoKm, pontosKm } from '@/lib/calc.ts';
import { dataBR, kmTxt } from '@/lib/formato.ts';
import { Erro, Folha, lerInt, useApp, useEnvio } from './base.tsx';

export default function KmFolha({ fechar }: { fechar: () => void }) {
  const { e, hoje, st, agir, confirmar, avisar } = useApp();
  const [txt, setTxt] = useState(''), [data, setData] = useState(hoje), [id] = useState(() => crypto.randomUUID());
  const { indo, erro, setErro, enviar } = useEnvio();
  const salvar = () => {
    const km = lerInt(txt);
    if (km == null) return setErro('Digite o km do painel.');
    if (!data || data > hoje) return setErro('Confira a data.');
    enviar(async () => {
      const c = conflitoKm(pontosKm(e.leituras, e.servicos), data, km);
      if (c && !await confirmar(`Em ${dataBR(c.data)} estava ${kmTxt(c.km)}. Salvar ${kmTxt(km)} mesmo assim?`, 'Salvar')) return;
      await agir({ acao: 'km', id, data, km });
      avisar('Km atualizado'); fechar();
    });
  };
  return (
    <Folha titulo="Quanto está marcando o painel?" fechar={fechar}>
      <form onSubmit={ev => { ev.preventDefault(); salvar(); }}>
        <label className="campo"><span>Km</span><input className="grande" inputMode="numeric" autoComplete="off" value={txt} onChange={ev => setTxt(ev.target.value)} placeholder={st.km.ultimo?.toLocaleString('pt-BR') ?? ''} /></label>
        <label className="campo"><span>Data</span><input type="date" value={data} max={hoje} onChange={ev => setData(ev.target.value)} /></label>
        <Erro t={erro} />
        <button className="bt" disabled={indo}>{indo ? 'Salvando…' : 'Salvar'}</button>
      </form>
      {e.leituras.length > 0 && <>
        <h3 className="secao">Últimas leituras</h3>
        <ul className="lista">{e.leituras.slice(-5).reverse().map(l =>
          <li className="linha" key={l.id}><div><b>{kmTxt(l.km)}</b><span className="fraco menor">{dataBR(l.data)}</span></div>
            <button className="texto-bt" onClick={async () => { if (await confirmar(`Excluir a leitura de ${kmTxt(l.km)}?`, 'Excluir', true)) enviar(() => agir({ acao: 'excluirKm', id: l.id })); }}>Excluir</button></li>)}
        </ul></>}
    </Folha>
  );
}
