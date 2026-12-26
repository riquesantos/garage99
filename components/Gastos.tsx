'use client';
import { useState } from 'react';
import * as c from '@/lib/calc.ts';
import { dataBR, lancamentos, mesCurto, mesLongo, reais, reaisCurto } from '@/lib/formato.ts';
import { entregar, Erro, Ic, Seg, Selo, useApp, useEnvio } from './base.tsx';

type P = c.Periodo | 'livre';
const ANTES = { dia: 'dia anterior', semana: 'semana anterior', mes: 'mês anterior', ano: 'ano anterior', livre: 'período anterior' };

export default function Gastos() {
  const { e, hoje, editar, abastecer } = useApp();
  const [p, setP] = useState<P>('mes'), [ref, setRef] = useState(hoje), [livre, setLivre] = useState(c.faixa('mes', hoje));
  const [sel, setSel] = useState(11);
  const { indo, erro, enviar } = useEnvio();
  const f = p === 'livre' ? livre : c.faixa(p, ref);
  const valida = !!f.de && !!f.ate && f.de <= f.ate;
  const todos = lancamentos(e);
  const s = valida ? c.naFaixa(todos, f) : [];
  const postos = valida ? c.rankingPostos(c.naFaixa(e.abastecimentos, f), e.postos) : [];
  const tot = c.total(s);
  const antes = valida ? c.total(c.naFaixa(todos, p === 'livre' ? c.faixaAnterior(f) : c.faixa(p, c.mover(p, ref, -1)))) : 0;
  const dif = tot - antes;
  const titulo = p === 'dia' ? (ref === hoje ? 'Hoje' : dataBR(ref)) : p === 'mes' ? mesLongo(ref) : p === 'ano' ? ref.slice(0, 4) : `${dataBR(f.de)} a ${dataBR(f.ate)}`;
  const meses = c.ultimosMeses(todos, hoje), max = Math.max(...meses.map(m => m.valor));
  const custo = c.custoPorKm(e);
  const maiores = [...s].filter(x => x.valor).sort((a, b) => b.valor - a.valor).slice(0, 5);
  const nomeArq = `garage-99-${f.de}-a-${f.ate}`;

  const csv = () => {
    const t = (v: string | number | null) => { const x = String(v ?? ''); return `"${(/^[=+\-@]/.test(x) ? "'" + x : x).replace(/"/g, '""')}"`; };
    const v = (n: number | null) => n == null ? '' : (n / 100).toFixed(2).replace('.', ',');
    const linhas = [['Data', 'Itens', 'Tipo', 'Km', 'Valor', 'Litros', 'Peças', 'Mão de obra', 'Posto ou oficina', 'Observação'],
      ...s.map(x => [dataBR(x.data), x.servico ? x.servico.itens.map(i => i.nome + (i.acao === 'verificou' ? ' (verificado)' : '')).join(', ') : x.nome, x.tipo, x.km, v(x.valor), x.ab?.litros?.toFixed(2).replace('.', ',') ?? '', v(x.servico?.pecas ?? null), v(x.servico?.mao ?? null), x.local, x.servico ? x.obs : ''])];
    return entregar(nomeArq + '.csv', '\ufeff' + linhas.map(l => l.map(t).join(';')).join('\r\n'), 'text/csv');
  };
  const pdf = async () => { const { gerarPdf } = await import('@/lib/relatorio.ts'); return entregar(nomeArq + '.pdf', await gerarPdf(s, postos, f, antes, hoje) as BlobPart, 'application/pdf'); };

  return (
    <main className="tela">
      <div className="topo"><h1>Gastos</h1></div>
      <Seg rotulo="Período" v={p} ops={[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano'], ['livre', 'Outro']]} mudar={v => { setP(v); setRef(hoje); }} />
      <section className="cartao" style={{ marginTop: 12 }}>
        {p === 'livre' ? <div className="dois">
          <label className="campo"><span>De</span><input type="date" value={livre.de} onChange={ev => setLivre({ ...livre, de: ev.target.value })} /></label>
          <label className="campo"><span>Até</span><input type="date" value={livre.ate} onChange={ev => setLivre({ ...livre, ate: ev.target.value })} /></label></div>
          : <div className="entre"><button className="icone" style={{ margin: '0 0 0 -10px' }} aria-label="Período anterior" onClick={() => setRef(c.mover(p, ref, -1))}><Ic n="esq" /></button><b>{titulo}</b>
            <button className="icone" aria-label="Próximo período" disabled={f.ate >= hoje} onClick={() => setRef(c.mover(p, ref, 1))}><Ic n="dir" /></button></div>}
        {valida ? <><p className="numero">{reais(tot)}</p>
          <p className="fraco menor">{dif === 0 ? `Igual ao ${ANTES[p]}`.replace('ao semana', 'à semana') : `${reais(Math.abs(dif))} a ${dif > 0 ? 'mais' : 'menos'} que ${p === 'semana' ? 'a' : 'o'} ${ANTES[p]} (${reais(antes)})`}</p></>
          : <p className="erro">A data final precisa ser depois da inicial.</p>}
      </section>

      <section className="cartao"><h2>Últimos 12 meses</h2>
        {max ? <><p><b>{mesLongo(meses[sel].mes)}</b>: {reais(meses[sel].valor)}</p>
          <p className="fraco menor">Maior mês: R$ {reaisCurto(max)}. Toque em uma barra para ver o valor.</p>
          <div className="barras">{meses.map((m, i) => <button key={m.mes} aria-pressed={i === sel} aria-label={`${mesLongo(m.mes)}: ${reais(m.valor)}`} onClick={() => setSel(i)} onPointerEnter={ev => { if (ev.pointerType === 'mouse') setSel(i); }}>
            <span className="area"><i style={{ height: m.valor ? `max(3px, ${m.valor / max * 100}%)` : 0 }} /></span><small>{mesCurto(m.mes)}</small></button>)}</div></>
          : <p className="fraco">O gráfico aparece quando houver gastos registrados.</p>}
      </section>

      {tot > 0 && <>
        <Grupo t="Por tipo" l={c.agrupar(s, x => x.tipo)} tot={tot} />
        <Grupo t="Por categoria" l={c.agrupar(s, x => x.categoria)} tot={tot} />
        {postos.length > 0 && <><h2 className="secao">Principais postos</h2>
          <div className="lista">{postos.slice(0, 10).map((r, i) => { const x = r.posto;
            const corpo = <><Selo c="Gasolina" /><div><b>{x ? `${i + 1}. ${x.nome}` : 'Sem posto informado'}</b>{x?.rua && <span className="fraco menor" style={{ display: 'block' }}>{x.rua}</span>}
              <span className="fraco menor">{r.vezes === 1 ? '1 vez' : `${r.vezes} vezes`}{r.porLitro ? `, média ${reais(r.porLitro)} por litro` : ''}</span></div><span className="valor">{reais(r.valor)}</span></>;
            return x?.lat != null ? <a className="linha" key={x.id} href={`https://www.google.com/maps/search/?api=1&query=${x.lat},${x.lng}`} target="_blank" rel="noreferrer" aria-label={`${x.nome}, abrir no mapa`}>{corpo}</a> : <div className="linha" key={x?.id ?? 'sem'}>{corpo}</div>; })}</div>
          <p className="fraco menor" style={{ marginBottom: 12 }}>Toque no posto para abrir no mapa.</p></>}
        <h2 className="secao">Maiores gastos</h2>
        <div className="lista">{maiores.map(x => <button className="linha" key={x.id} onClick={() => x.ab ? abastecer(x.ab) : editar(x.servico!)}><Selo c={x.categoria} /><div><b className="corta">{x.nome}</b><span className="fraco menor">{dataBR(x.data)}{x.ab && x.local && `, ${x.local}`}</span></div><span className="valor">{reais(x.valor)}</span></button>)}</div>
      </>}
      {custo && <section className="cartao entre"><div><p className="fraco menor">Custo por km rodado</p><p className="numero" style={{ fontSize: 26 }}>{reais(custo.valor)}</p></div><span className="fraco menor">desde {dataBR(custo.desde)}</span></section>}
      {s.length > 0 && <><Erro t={erro} /><div className="bts dois"><button className="bt sec" disabled={indo} onClick={() => enviar(pdf)}>Relatório PDF</button><button className="bt sec" disabled={indo} onClick={() => enviar(csv)}>Planilha CSV</button></div></>}
    </main>
  );
}
const Grupo = ({ t, l, tot }: { t: string; l: { nome: string; valor: number }[]; tot: number }) =>
  <section className="cartao"><h2>{t}</h2>{l.map(g => <div key={g.nome} style={{ marginTop: 12 }}><div className="entre"><span>{g.nome}</span><span>{reais(g.valor)} <span className="fraco menor">{Math.round(g.valor / tot * 100)}%</span></span></div><div className="trilho"><i style={{ width: `${g.valor / tot * 100}%` }} /></div></div>)}</section>;
