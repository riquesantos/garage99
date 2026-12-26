'use client';
import { useState } from 'react';
import { total } from '@/lib/calc.ts';
import { dataBR, kmTxt, lancamentos, mesLongo, reais, TIPOS } from '@/lib/formato.ts';
import { Selo, useApp } from './base.tsx';

const n = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export default function Historico() {
  const { e, editar, abastecer, ir } = useApp();
  const [b, setB] = useState(''), [tipo, setTipo] = useState(''), [item, setItem] = useState('');
  const todos = lancamentos(e), itensDe = (l: typeof todos[number]) => l.servico ? l.servico.itens.map(i => i.nome) : [l.nome];
  const nomes = [...new Set(todos.flatMap(itensDe))].sort((a, z) => a.localeCompare(z));
  const lista = todos.filter(s => (!tipo || s.tipo === tipo) && (!item || itensDe(s).includes(item)) && n([s.nome, s.local, s.obs].join(' ')).includes(n(b.trim())));
  const meses = [...new Set(lista.map(s => s.data.slice(0, 7)))];
  return (
    <main className="tela">
      <div className="topo"><h1>Histórico</h1></div>
      {!todos.length ? <section className="cartao"><p>Nenhum registro ainda.</p><div className="bts"><button className="bt" onClick={() => ir('registrar')}>Registrar manutenção</button><button className="bt sec" onClick={() => abastecer()}>Registrar gasolina</button></div></section> : <>
        <label className="campo"><span>Buscar</span><input type="search" value={b} onChange={ev => setB(ev.target.value)} placeholder="Item, posto, oficina" /></label>
        <div className="dois">
          <label className="campo"><span>Tipo</span><select value={tipo} onChange={ev => setTipo(ev.target.value)}><option value="">Todos</option>{['Gasolina', ...Object.values(TIPOS)].map(t => <option key={t}>{t}</option>)}</select></label>
          <label className="campo"><span>Item</span><select value={item} onChange={ev => setItem(ev.target.value)}><option value="">Todos</option>{nomes.map(x => <option key={x}>{x}</option>)}</select></label>
        </div>
        {!lista.length && <p className="fraco">Nada encontrado com esses filtros.</p>}
        {meses.map(m => { const l = lista.filter(s => s.data.startsWith(m)); return <section key={m}>
          <div className="entre secao"><h2 style={{ fontSize: 15 }}>{mesLongo(m)}</h2><span className="fraco">{reais(total(l))}</span></div>
          <div className="lista">{l.map(s => <button className="linha" key={s.id} onClick={() => s.ab ? abastecer(s.ab) : editar(s.servico!)}>
            <Selo c={s.categoria} /><div><b className="corta">{s.nome}</b><span className="fraco menor">{[dataBR(s.data), s.km != null && kmTxt(s.km), s.ab ? s.local || 'Sem posto' : s.servico!.itens.every(i => i.acao === 'verificou') ? 'Só verificação' : s.tipo].filter(Boolean).join(' · ')}</span></div><span className="valor">{reais(s.valor)}</span></button>)}</div>
        </section>; })}
      </>}
    </main>
  );
}
