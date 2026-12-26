'use client';
import { diasEntre, faixa, naFaixa, total } from '@/lib/calc.ts';
import { dataBR, prazo, reais, SITUACOES } from '@/lib/formato.ts';
import { Erro, fazerBackup, Ic, Selo, useApp, useEnvio } from './base.tsx';

export default function Inicio() {
  const { e, hoje, st, abastecer, abrirKm, abrirAjustes, ir, agir, avisar } = useApp();
  const { indo, erro, enviar } = useEnvio();
  const qtd = e.servicos.length + e.abastecimentos.length, semBackup = e.ultimoBackup ? diasEntre(e.ultimoBackup, hoje) >= 30 : qtd >= 3;
  const { km, lista } = st;
  const atencao = lista.filter(s => s.situacao === 'vencido' || s.situacao === 'proximo' || (s.situacao === 'sem_historico' && s.item.critico));
  const sem = lista.filter(s => s.situacao === 'sem_historico' && !s.item.critico).length;
  const f = faixa('mes', hoje), gas = total(naFaixa(e.abastecimentos, f)), man = total(naFaixa(e.servicos, f));
  const velho = km.data ? diasEntre(km.data, hoje) : null;
  return (
    <main className="tela">
      <div className="topo"><h1>Garage 99</h1><button className="icone" aria-label="Ajustes" onClick={abrirAjustes}><Ic n="ajustes" /></button></div>
      <section className="painel">
        <img src="/carro.svg" alt="" />
        <div>
          <p className="fraco menor">{km.estimado ? 'Km estimado' : 'Km atual'}</p><p className="numero">{km.atual?.toLocaleString('pt-BR') ?? 'Sem km'}</p>
          {velho != null && velho > 15 ? <p className="menor" style={{ maxWidth: '56%' }}>Quanto está marcando? Faz {velho} dias.</p>
            : km.estimado && <p className="fraco menor" style={{ maxWidth: '56%' }}>Lido em {dataBR(km.data!)}: {km.ultimo!.toLocaleString('pt-BR')}</p>}
          <button className="bt curto" onClick={abrirKm}>Atualizar km</button>
        </div>
      </section>
      <button className="abasteci" onClick={() => abastecer()}><Ic n="bomba" t={26} />Abasteci</button>
      {semBackup && qtd > 0 && <section className="cartao"><h2>Salve um backup</h2>
        <p className="fraco menor">{e.ultimoBackup ? `O último foi em ${dataBR(e.ultimoBackup)}.` : 'Seus dados estão só neste iPhone.'} Escolha Salvar em Arquivos para guardar no iCloud.</p><Erro t={erro} />
        <div className="bts" style={{ marginTop: 12 }}><button className="bt sec" disabled={indo} onClick={() => enviar(async () => { if (await fazerBackup(e, hoje, agir)) avisar('Backup salvo'); })}>Salvar backup</button></div></section>}
      <h2 className="secao">Precisa de atenção</h2>
      <div className="lista">
        {atencao.map(s => <button className="linha" key={s.item.id} onClick={() => ir('plano')}>
          <Selo c={s.item.categoria} s={s.situacao} /><div><b>{s.item.nome}</b><span className="fraco menor">{prazo(s)}</span></div><span className={`sit ${s.situacao}`}>{SITUACOES[s.situacao]}</span></button>)}
        {!atencao.length && <p className="linha">Nada vencido nem perto de vencer.</p>}
        {sem > 0 && <button className="linha" onClick={() => ir('plano')}><div><b>{sem === 1 ? '1 item sem histórico' : `${sem} itens sem histórico`}</b><span className="fraco menor">Informe a última troca para acompanhar</span></div><Ic n="dir" t={18} /></button>}
      </div>
      <button className="cartao entre" style={{ width: '100%', textAlign: 'left' }} onClick={() => ir('gastos')}>
        <div><p className="fraco menor">Gasto neste mês</p><p className="numero" style={{ fontSize: 26 }}>{reais(gas + man)}</p></div><div className="fraco menor" style={{ textAlign: 'right' }}>Gasolina {reais(gas)}<br />Manutenção {reais(man)}</div>
      </button>
    </main>
  );
}
