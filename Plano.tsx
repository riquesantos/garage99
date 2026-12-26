'use client';
import { useState } from 'react';
import type { Status } from '@/lib/calc.ts';
import { dataBR, kmTxt, prazo, SITUACOES } from '@/lib/formato.ts';
import { CATEGORIAS } from '@/lib/plano.ts';
import type { AcaoItem, Item } from '@/lib/tipos.ts';
import { Erro, Folha, Selo, lerInt, useApp, useEnvio } from './base.tsx';

export default function Plano() {
  const { e, st } = useApp();
  const [ed, setEd] = useState<Item | 'novo' | null>(null);
  const off = e.itens.filter(i => !i.ativo);
  return (
    <main className="tela">
      <div className="topo"><h1>Revisões</h1><button className="texto-bt" onClick={() => setEd('novo')}>Novo item</button></div>
      <p className="fraco menor" style={{ marginBottom: 12 }}>Quando trocar ou verificar cada peça do Civic. Toque em uma para informar a última troca ou mudar o prazo.</p>
      <div className="lista">{st.lista.map(s => <button className="linha" key={s.item.id} onClick={() => setEd(s.item)}>
        <Selo c={s.item.categoria} s={s.situacao} /><div><b>{s.item.nome}</b>
          {s.ultima && <span className="fraco menor" style={{ display: 'block' }}>Última: {dataBR(s.ultima.data)}</span>}
          <span className="fraco menor">{s.situacao === "sem_historico" || s.mmBaixo ? prazo(s) : `Próxima: ${proxima(s)}`}</span></div>
        <span className={`sit ${s.situacao}`}>{SITUACOES[s.situacao]}</span></button>)}</div>
      {off.length > 0 && <><h2 className="secao">Desativados</h2><div className="lista">{off.map(i => <button className="linha fraco" key={i.id} onClick={() => setEd(i)}>{i.nome}</button>)}</div></>}
      {ed && <Editar item={ed === 'novo' ? null : ed} fechar={() => setEd(null)} />}
    </main>
  );
}
const proxima = (s: Status) => [s.proxKm != null && kmTxt(s.proxKm), s.proxData && dataBR(s.proxData)].filter(Boolean).join(' ou ');

function Editar({ item, fechar }: { item: Item | null; fechar: () => void }) {
  const { e, hoje, st, agir, avisar } = useApp();
  const [nome, setNome] = useState(item?.nome ?? ''), [acao, setAcao] = useState<AcaoItem>(item?.acao ?? 'trocar'), [cat, setCat] = useState(item?.categoria ?? 'Outros');
  const [km, setKm] = useState(item?.km?.toLocaleString('pt-BR') ?? ''), [meses, setMeses] = useState(item?.meses?.toString() ?? '');
  const [ativo, setAtivo] = useState(item?.ativo ?? true);
  const [bd, setBd] = useState(item?.base_data ?? ''), [bk, setBk] = useState(item?.base_km?.toLocaleString('pt-BR') ?? '');
  const [id] = useState(() => item?.id ?? 'x-' + crypto.randomUUID());
  const { indo, erro, setErro, enviar } = useEnvio();
  const s = st.lista.find(x => x.item.id === id);
  const salvar = () => {
    const k = lerInt(km) || null, m = lerInt(meses) || null, b = lerInt(bk);
    if (!nome.trim()) return setErro('Dê um nome ao item.');
    if (!k && !m) return setErro('Informe o intervalo em km, em meses ou nos dois.');
    if (bd > hoje) return setErro('A última troca não pode ser futura.');
    if (!bd && b != null) return setErro('Informe também a data da última vez.');
    enviar(async () => {
      const base = { ativo, critico: item?.critico ?? false, ordem: item?.ordem ?? Math.max(...e.itens.map(i => i.ordem)) + 1, base_data: null, base_km: null };
      await agir({ acao: 'item', item: { id, nome: nome.trim(), acao, categoria: cat, km: k, meses: m, ...base } });
      if ((item?.base_data ?? '') !== bd || (item?.base_km ?? null) !== b) await agir({ acao: 'bases', bases: [{ item_id: id, data: bd || null, km: b }] });
      avisar('Item atualizado'); fechar();
    });
  };
  return (
    <Folha titulo={item?.nome ?? 'Novo item'} fechar={fechar}>
      {s && <p className="fraco" style={{ marginBottom: 14 }}>{prazo(s)}</p>}
      <form onSubmit={ev => { ev.preventDefault(); salvar(); }}>
        <h3 className="secao" style={{ marginTop: 0 }}>Última vez, antes de usar o app</h3>
        <div className="dois">
          <label className="campo"><span>Data aproximada</span><input type="date" max={hoje} value={bd} onChange={ev => setBd(ev.target.value)} /></label>
          <label className="campo"><span>Km (se souber)</span><input inputMode="numeric" value={bk} onChange={ev => setBk(ev.target.value)} /></label>
        </div>
        <h3 className="secao">Intervalo: vence o que chegar primeiro</h3>
        <div className="dois">
          <label className="campo"><span>A cada quantos km</span><input inputMode="numeric" value={km} onChange={ev => setKm(ev.target.value)} /></label>
          <label className="campo"><span>A cada quantos meses</span><input inputMode="numeric" value={meses} onChange={ev => setMeses(ev.target.value)} /></label>
        </div>
        <label className="campo"><span>Nome</span><input value={nome} maxLength={80} onChange={ev => setNome(ev.target.value)} /></label>
        <div className="dois">
          <label className="campo"><span>O que fazer</span><select value={acao} onChange={ev => setAcao(ev.target.value as AcaoItem)}><option value="trocar">Trocar</option><option value="verificar">Verificar</option><option value="fazer">Fazer</option></select></label>
          <label className="campo"><span>Categoria</span><select value={cat} onChange={ev => setCat(ev.target.value)}>{CATEGORIAS.map(x => <option key={x}>{x}</option>)}</select></label>
        </div>
        <label className="marcar"><input type="checkbox" checked={ativo} onChange={ev => setAtivo(ev.target.checked)} />Acompanhar este item</label>
        <div className="salvar"><Erro t={erro} /><button className="bt" disabled={indo}>{indo ? 'Salvando…' : 'Salvar'}</button></div>
      </form>
    </Folha>
  );
}
