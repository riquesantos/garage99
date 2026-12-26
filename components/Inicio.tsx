'use client';
import { diasEntre, faixa, naFaixa, total } from '@/lib/calc.ts';
import { dataBR, prazo, reais, SITUACOES } from '@/lib/formato.ts';
import { Ic, useApp } from './base.tsx';

export default function Inicio() {
  const { e, hoje, st, abrirKm, abrirAjustes, ir } = useApp();
  const { km, lista } = st;
  const atencao = lista.filter(s => s.situacao === 'vencido' || s.situacao === 'proximo' || (s.situacao === 'sem_historico' && s.item.critico));
  const sem = lista.filter(s => s.situacao === 'sem_historico' && !s.item.critico).length;
  const mes = naFaixa(e.servicos, faixa('mes', hoje));
  const velho = km.data ? diasEntre(km.data, hoje) : null;
  return (
    <main className="tela">
      <div className="topo"><div className="marca"><img src="/carro.svg" alt="" /><h1>Garage 99</h1></div><button className="icone" aria-label="Ajustes" onClick={abrirAjustes}><Ic n="ajustes" /></button></div>
      <section className="cartao">
        <div className="entre">
          <div><p className="fraco menor">{km.estimado ? 'Km estimado' : 'Km atual'}</p><p className="numero">{km.atual?.toLocaleString('pt-BR') ?? 'Não informado'}</p></div>
          <button className="bt curto" onClick={abrirKm}>Atualizar</button>
        </div>
        {velho != null && (velho > 15
          ? <p style={{ marginTop: 10 }}>Quanto está marcando o painel? A última leitura foi há {velho} dias.</p>
          : km.estimado && <p className="fraco menor" style={{ marginTop: 6 }}>Última leitura: {km.ultimo!.toLocaleString('pt-BR')} em {dataBR(km.data!)}</p>)}
      </section>
      <h2 className="secao">Precisa de atenção</h2>
      <div className="lista">
        {atencao.map(s => <button className="linha" key={s.item.id} onClick={() => ir('plano')}>
          <div><b>{s.item.nome}</b><span className="fraco menor">{prazo(s)}</span></div><span className={`sit ${s.situacao}`}>{SITUACOES[s.situacao]}</span></button>)}
        {!atencao.length && <p className="linha">Nada vencido nem perto de vencer.</p>}
        {sem > 0 && <button className="linha" onClick={() => ir('plano')}><div><b>{sem === 1 ? '1 item sem histórico' : `${sem} itens sem histórico`}</b><span className="fraco menor">Informe a última troca para acompanhar</span></div><Ic n="dir" t={18} /></button>}
      </div>
      <button className="cartao entre" style={{ width: '100%', textAlign: 'left' }} onClick={() => ir('gastos')}>
        <div><p className="fraco menor">Gasto neste mês</p><p className="numero" style={{ fontSize: 26 }}>{reais(total(mes))}</p></div><span className="fraco menor">{mes.length === 1 ? '1 registro' : `${mes.length} registros`}</span>
      </button>
    </main>
  );
}
