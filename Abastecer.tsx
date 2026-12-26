'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { conflitoKm, distancia, pontosKm, rankingPostos } from '@/lib/calc.ts';
import { dataBR, kmTxt, reais } from '@/lib/formato.ts';
import { ondeEstou, postosPerto, type Local } from '@/lib/postos.ts';
import type { Abastecimento, Combustivel, Posto } from '@/lib/tipos.ts';
import { Erro, Folha, lerInt, lerReais, reaisCampo, Seg, useApp, useEnvio } from './base.tsx';

export default function Abastecer({ original: o, fechar }: { original?: Abastecimento; fechar: () => void }) {
  const { e, hoje, agir, confirmar, avisar } = useApp();
  const [valor, setValor] = useState(o ? reaisCampo(o.valor) : ''), [litros, setLitros] = useState(o?.litros?.toLocaleString('pt-BR', { maximumFractionDigits: 3 }) ?? '');
  const [comb, setComb] = useState<Combustivel>(o?.combustivel ?? 'comum');
  const [km, setKm] = useState(o?.km?.toLocaleString('pt-BR') ?? ''), [data, setData] = useState(o?.data ?? hoje);
  const [id] = useState(() => o?.id ?? crypto.randomUUID()), [idNovo] = useState(() => 'meu-' + crypto.randomUUID());
  // undefined = usa a sugestão; null = sem posto
  const [esc, setEsc] = useState<Posto | null | undefined>(o ? e.postos.find(p => p.id === o.posto_id) ?? null : undefined);
  const [local, setLocal] = useState<Local | null>(null), [mapa, setMapa] = useState<Posto[]>([]);
  const [aviso, setAviso] = useState(''), [buscando, setBuscando] = useState<'' | 'local' | 'postos'>('');
  const [outro, setOutro] = useState(false), [nome, setNome] = useState('');
  const { indo, erro, setErro, enviar } = useEnvio();
  const ctl = useRef<AbortController>(null);

  const localizar = useCallback(async () => {
    ctl.current?.abort();
    const c = ctl.current = new AbortController();
    setAviso(''); setBuscando('local');
    try {
      const l = await ondeEstou();
      if (c.signal.aborted) return;
      setLocal(l); setBuscando('postos');
      const p = await postosPerto(l, c.signal);
      if (c.signal.aborted) return;
      setMapa(p);
      if (!p.length) setAviso('Nenhum posto no mapa aqui perto. Escreva o nome e o app aprende este lugar.');
    } catch (x) { if (!c.signal.aborted) setAviso((x as Error).message + ((x as Error).message.startsWith('A busca') ? ' Escreva o nome e o app aprende este lugar.' : '')); }
    finally { if (!c.signal.aborted) setBuscando(''); }
  }, []);
  useEffect(() => { if (!o) localizar(); return () => ctl.current?.abort(); }, [o, localizar]);

  // Os meus postos e os do mapa, do mais perto ao mais longe. Entre vizinhos, ganha o que já usei.
  const perto = useMemo(() => {
    if (!local) return [];
    const limite = Math.max(400, local.precisao * 1.5);
    const m = new Map(mapa.map(p => [p.id, p])); for (const p of e.postos) m.set(p.id, p);
    return [...m.values()].flatMap(p => p.lat == null || p.lng == null ? [] : [{ p, m: distancia(local, { lat: p.lat, lng: p.lng }) }]).filter(x => x.m <= limite)
      .sort((a, b) => a.m - (e.postos.includes(a.p) ? 25 : 0) - (b.m - (e.postos.includes(b.p) ? 25 : 0)));
  }, [local, mapa, e.postos]);
  const sugestao = data === hoje && !o ? perto[0]?.p ?? null : null;
  const posto = esc === undefined ? sugestao : esc;
  const mostrar = [...perto.slice(0, 3)];
  if (posto && !mostrar.some(x => x.p.id === posto.id)) mostrar.unshift({ p: posto, m: -1 });
  const usados = rankingPostos(e.abastecimentos, e.postos).flatMap(r => r.posto ? [r.posto] : []);

  const v = lerReais(valor), l = litros.trim() ? Number(litros.replace(/\.(?=.*,)/g, '').replace(',', '.')) : null;
  const salvar = () => {
    if (!v) return setErro('Digite quanto você pagou.');
    if (l != null && !(l > 0 && l <= 500)) return setErro('Confira os litros.');
    if (!data || data > hoje) return setErro('Confira a data. Ela não pode ser futura.');
    enviar(async () => {
      const k = lerInt(km);
      if (k != null && (k !== o?.km || data !== o?.data)) {
        const c = conflitoKm(pontosKm({ ...e, abastecimentos: e.abastecimentos.filter(a => a.id !== id) }), data, k);
        if (c && !await confirmar(`Em ${dataBR(c.data)} estava ${kmTxt(c.km)}. Salvar ${kmTxt(k)} mesmo assim?`, 'Salvar')) return;
      }
      await agir({ acao: 'abastecer', posto, abastecimento: { id, data, valor: v, litros: l, combustivel: comb, km: k, leitura: k != null, posto_id: posto?.id ?? null } });
      avisar(o ? 'Abastecimento atualizado' : `Salvo: ${reais(v)}${posto ? ` em ${posto.nome}` : ''}`); fechar();
    });
  };
  const escolher = (p: Posto | null) => { setEsc(p); setOutro(false); setErro(''); };
  const novoPosto = () => {
    if (!nome.trim()) return;
    const igual = e.postos.find(p => p.nome.toLowerCase() === nome.trim().toLowerCase() && (!local || p.lat == null || p.lng == null || distancia(local, { lat: p.lat, lng: p.lng }) < 300));
    const aqui = !o && data === hoje ? local : null;
    escolher(igual ?? { id: idNovo, nome: nome.trim(), rua: '', lat: aqui?.lat ?? null, lng: aqui?.lng ?? null });
  };
  return (
    <Folha titulo={o ? 'Editar abastecimento' : 'Abasteci'} fechar={fechar}>
      <form onSubmit={ev => { ev.preventDefault(); if (outro) novoPosto(); else salvar(); }}>
        <label className="campo"><span>Quanto pagou (R$)</span><input className="grande" inputMode="decimal" autoComplete="off" placeholder="0,00" value={valor} onChange={ev => setValor(ev.target.value)} /></label>
        <div className="campo"><span>Gasolina</span><Seg rotulo="Gasolina" v={comb} ops={[['comum', 'Comum'], ['aditivada', 'Aditivada'], ['premium', 'Premium']]} mudar={setComb} /></div>
        <div className="campo" role="group" aria-label="Posto"><span>Posto</span>
          {buscando && <p className="fraco menor" style={{ marginBottom: 8 }} role="status">{buscando === 'local' ? 'Pegando sua localização…' : 'Procurando postos perto…'}</p>}
          {aviso && <p className="fraco menor" style={{ marginBottom: 8 }}>{aviso}</p>}
          {mostrar.map(({ p, m }) => <button type="button" className="escolha" key={p.id} aria-pressed={p.id === posto?.id} onClick={() => escolher(p.id === posto?.id ? null : p)}><b>{p.nome}</b><span className="fraco menor">{[p.rua, m >= 0 && `a ${Math.round(m / 10) * 10} m`].filter(Boolean).join(', ')}</span></button>)}
          {outro ? <>
            <input aria-label="Nome do posto" placeholder="Nome do posto" value={nome} maxLength={100} autoFocus onChange={ev => setNome(ev.target.value)} />
            <button type="button" className="bt sec" style={{ margin: '8px 0' }} disabled={!nome.trim()} onClick={novoPosto}>Usar este nome</button>
            {usados.filter(p => p.nome.toLowerCase().includes(nome.trim().toLowerCase())).slice(0, 8).map(p => <button type="button" className="escolha" key={p.id} onClick={() => escolher(p)}><b>{p.nome}</b><span className="fraco menor">{p.rua}</span></button>)}
            <button type="button" className="texto-bt" onClick={() => setOutro(false)}>Cancelar</button>
          </> : <div className="entre"><button type="button" className="texto-bt" onClick={() => { setNome(''); setOutro(true); }}>Outro posto</button>{!buscando && <button type="button" className="texto-bt" onClick={localizar}>Buscar perto de mim</button>}</div>}
        </div>
        <div className="dois">
          <label className="campo"><span>Km do painel (opcional)</span><input inputMode="numeric" autoComplete="off" value={km} onChange={ev => setKm(ev.target.value)} /></label>
          <label className="campo"><span>Litros (opcional)</span><input inputMode="decimal" autoComplete="off" value={litros} onChange={ev => setLitros(ev.target.value)} /></label>
        </div>
        {v && l ? <p className="fraco menor" style={{ marginBottom: 12 }}>{reais(v / l)} por litro</p> : null}
        <label className="campo"><span>Data</span><input type="date" value={data} max={hoje} onChange={ev => setData(ev.target.value)} /></label>
        <p className="fraco" style={{ fontSize: 12 }}>Postos: © colaboradores do OpenStreetMap</p>
        <div className="salvar"><Erro t={erro} /><button className="bt" type="button" disabled={indo} onClick={salvar}>{indo ? 'Salvando…' : 'Salvar'}</button></div>
        {o && <button type="button" className="bt perigo" disabled={indo} onClick={async () => { if (await confirmar('Excluir este abastecimento?', 'Excluir', true)) enviar(async () => { await agir({ acao: 'excluirAbastecimento', id: o.id }); avisar('Abastecimento excluído'); fechar(); }); }}>Excluir</button>}
      </form>
    </Folha>
  );
}
