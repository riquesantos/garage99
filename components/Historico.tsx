'use client';
import { useState } from 'react';
import { total } from '@/lib/calc.ts';
import { dataBR, kmTxt, mesLongo, nomeServico, reais, TIPOS } from '@/lib/formato.ts';
import { useApp } from './base.tsx';

const n = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export default function Historico() {
  const { e, editar, ir } = useApp();
  const [b, setB] = useState(''), [tipo, setTipo] = useState(''), [item, setItem] = useState('');
  const nomes = [...new Set(e.servicos.flatMap(s => s.itens.map(i => i.nome)))].sort((a, z) => a.localeCompare(z));
  const lista = e.servicos.filter(s => (!tipo || s.tipo === tipo) && (!item || s.itens.some(i => i.nome === item)) && n([nomeServico(s), s.oficina, s.peca, s.obs].join(' ')).includes(n(b.trim())));
  const meses = [...new Set(lista.map(s => s.data.slice(0, 7)))];
  return (
    <main className="tela">
      <div className="topo"><h1>Histórico</h1></div>
      {!e.servicos.length ? <section className="cartao"><p>Nenhum registro ainda.</p><div className="bts"><button className="bt" onClick={() => ir('registrar')}>Registrar o primeiro</button></div></section> : <>
        <label className="campo"><span>Buscar</span><input type="search" value={b} onChange={ev => setB(ev.target.value)} placeholder="Item, oficina, peça" /></label>
        <div className="dois">
          <label className="campo"><span>Tipo</span><select value={tipo} onChange={ev => setTipo(ev.target.value)}><option value="">Todos</option>{Object.entries(TIPOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          <label className="campo"><span>Item</span><select value={item} onChange={ev => setItem(ev.target.value)}><option value="">Todos</option>{nomes.map(x => <option key={x}>{x}</option>)}</select></label>
        </div>
        {!lista.length && <p className="fraco">Nada encontrado com esses filtros.</p>}
        {meses.map(m => { const l = lista.filter(s => s.data.startsWith(m)); return <section key={m}>
          <div className="entre secao"><h2 style={{ fontSize: 15 }}>{mesLongo(m)}</h2><span className="fraco">{reais(total(l))}</span></div>
          <div className="lista">{l.map(s => <button className="linha" key={s.id} onClick={() => editar(s)}>
            <div><b className="corta">{nomeServico(s)}</b><span className="fraco menor">{[dataBR(s.data), s.km != null && kmTxt(s.km), s.itens.every(i => i.acao === 'verificou') ? 'Só verificação' : TIPOS[s.tipo]].filter(Boolean).join(' · ')}</span></div><span className="valor">{reais(s.valor)}</span></button>)}</div>
        </section>; })}
      </>}
    </main>
  );
}
