'use client';
import { useMemo, useRef, useState } from 'react';
import { conflitoKm, pontosKm, statusItem } from '@/lib/calc.ts';
import { dataBR, kmTxt, reais, TIPOS } from '@/lib/formato.ts';
import type { ItemServico, Servico, TipoServico } from '@/lib/tipos.ts';
import { Erro, Folha, Ic, lerInt, lerReais, postar, reaisCampo, Seg, useApp, useEnvio } from './base.tsx';

const RAPIDOS: { id: string | null; nome: string; tipo: TipoServico; categoria?: string }[] = [
  { id: 'oleo', nome: 'Óleo e filtro', tipo: 'preventiva' }, { id: 'pastilhas', nome: 'Pastilha', tipo: 'preventiva' },
  { id: 'pneus', nome: 'Pneu', tipo: 'preventiva' }, { id: 'bateria', nome: 'Bateria', tipo: 'corretiva' },
  { id: 'suspensao', nome: 'Suspensão', tipo: 'corretiva' }, { id: null, nome: 'Elétrica', tipo: 'corretiva', categoria: 'Elétrica' },
];
const mesmo = (a: { item_id: string | null; nome: string }, b: { item_id: string | null; nome: string }) => a.item_id ? a.item_id === b.item_id : !b.item_id && a.nome === b.nome;

async function reduzirFoto(f: File) {
  const url = URL.createObjectURL(f);
  try {
    const img = new Image(); img.src = url;
    await img.decode().catch(() => { throw new Error('Não consegui abrir essa foto. Tente outra.'); });
    const r = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * r); c.height = Math.round(img.naturalHeight * r);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .7).split(',')[1];
  } finally { URL.revokeObjectURL(url); }
}

export default function Registrar({ original: o, fechar }: { original?: Servico; fechar?: () => void }) {
  const { e, hoje, st, agir, confirmar, avisar, ir } = useApp();
  const vazio = () => ({ id: crypto.randomUUID() as string, valor: '', data: null as string | null, km: null as string | null, oficina: '', peca: '', pecas: '', mao: '', obs: '', foto: null as string | null });
  const [f, setF] = useState(() => o ? { id: o.id, valor: reaisCampo(o.valor), data: o.data as string | null, km: o.km?.toLocaleString('pt-BR') ?? '' as string | null, oficina: o.oficina, peca: o.peca, pecas: reaisCampo(o.pecas), mao: reaisCampo(o.mao), obs: o.obs, foto: o.foto } : vazio());
  const [itens, setItens] = useState<ItemServico[]>(o?.itens ?? []);
  const [tipoEsc, setTipoEsc] = useState<TipoServico | null>(o?.tipo ?? null);
  const [mm, setMm] = useState(() => o?.itens.find(i => i.item_id === 'pastilhas')?.mm?.toLocaleString('pt-BR') ?? '');
  const [nova, setNova] = useState<string | null>(null);
  const [outro, setOutro] = useState(false), [feito, setFeito] = useState<string | null>(null);
  const { indo, erro, setErro, enviar } = useEnvio();
  const arq = useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof f) => (ev: { target: { value: string } }) => setF(x => ({ ...x, [k]: ev.target.value }));

  const kmPadrao = st.km.ultimo?.toLocaleString('pt-BR') ?? '';
  const data = f.data ?? hoje, kmCampo = f.km ?? kmPadrao;
  const plano = (id: string | null) => e.itens.find(i => i.id === id);

  // Os mais usados vêm primeiro
  const rapidos = useMemo(() => {
    const uso = (r: typeof RAPIDOS[number]) => e.servicos.reduce((n, s) => n + s.itens.filter(i => mesmo({ item_id: r.id, nome: r.nome }, i)).length, 0);
    const extras = e.itens.filter(i => i.ativo && !RAPIDOS.some(r => r.id === i.id)).map((i): typeof RAPIDOS[number] => ({ id: i.id, nome: i.nome, tipo: 'preventiva' }));
    const usados = extras.filter(x => uso(x) >= 2);
    return [...RAPIDOS.filter(r => !r.id || e.itens.some(i => i.id === r.id && i.ativo)), ...usados].map((r, n) => ({ r, n, u: uso(r) })).sort((a, b) => b.u - a.u || a.n - b.n).slice(0, 8).map(x => x.r);
  }, [e]);
  const tipo: TipoServico = tipoEsc ?? (itens.length ? itens.map(i => RAPIDOS.find(r => mesmo({ item_id: r.id, nome: r.nome }, i))?.tipo ?? (i.item_id ? 'preventiva' : 'corretiva')).includes('corretiva') ? 'corretiva' : 'preventiva' : 'preventiva');

  const alternar = (id: string | null, nome: string, categoria = 'Outros') => {
    setErro('');
    setItens(l => {
      const p = plano(id), novo: ItemServico = { item_id: id, nome: p?.nome ?? nome, categoria: p?.categoria ?? categoria, acao: 'trocou', mm: null };
      return l.some(i => mesmo(i, novo)) ? l.filter(i => !mesmo(i, novo)) : [...l, novo];
    });
  };
  const limpar = () => { setF(vazio()); setItens([]); setTipoEsc(null); setMm(''); setNova(null); if (arq.current) arq.current.value = ''; };

  const salvar = () => {
    if (!itens.length) return setErro('Escolha o que foi feito.');
    const soVer = itens.every(i => i.acao === 'verificou');
    const valor = lerReais(f.valor) ?? (soVer ? 0 : null);
    if (valor == null) return setErro('Digite o valor. Se não custou nada, coloque 0.');
    if (!data || data > hoje) return setErro('Confira a data. Ela não pode ser futura.');
    const km = lerInt(kmCampo);
    const medida = mm.trim() ? Number(mm.replace(',', '.')) : null;
    if (medida != null && !(medida >= 0 && medida <= 50)) return setErro('Confira os mm da pastilha.');
    enviar(async () => {
      const outros = e.servicos.filter(s => s.id !== f.id);
      const mudouKm = o ? km !== o.km : f.km != null && km !== st.km.ultimo;
      const leitura = km != null && (mudouKm || (o?.leitura ?? false));
      if (km != null && (mudouKm || (o && data !== o.data))) {
        const c = conflitoKm(pontosKm({ ...e, servicos: outros }), data, km);
        if (c && !await confirmar(`Em ${dataBR(c.data)} estava ${kmTxt(c.km)}. Salvar ${kmTxt(km)} em ${dataBR(data)} mesmo assim?`, 'Salvar')) return;
      }
      if (nova && f.foto) await postar({ acao: 'foto', id: f.foto, dados: nova });
      const servico = {
        id: f.id, data, km, leitura, tipo, valor, pecas: lerReais(f.pecas), mao: lerReais(f.mao), oficina: f.oficina, peca: f.peca, obs: f.obs, foto: f.foto,
        itens: itens.map(i => ({ ...i, mm: i.item_id === 'pastilhas' && i.acao === 'verificou' ? medida : null })),
      };
      await agir({ acao: 'servico', servico });
      if (o) { avisar('Registro atualizado'); fechar?.(); return; }
      setFeito(f.id); limpar(); scrollTo(0, 0);
    });
  };

  if (feito) {
    const s = e.servicos.find(x => x.id === feito);
    return <>
      <section className="cartao"><h2>Registro salvo</h2>
        {s?.itens.map((i, n) => {
          const p = plano(i.item_id), x = p?.ativo ? statusItem(p, e.servicos, st.km.atual, hoje) : null;
          const reinicia = p && (i.acao === 'trocou' || p.acao === 'verificar');
          const prox = x && [x.proxKm != null && kmTxt(x.proxKm), x.proxData && dataBR(x.proxData)].filter(Boolean).join(' ou ');
          return <p key={n} style={{ marginTop: 8 }}><b>{i.nome}</b><br /><span className="fraco menor">{x && reinicia && prox ? `Próxima: ${prox}` : 'Guardado no histórico'}</span></p>;
        })}
        {s && <p className="fraco menor" style={{ marginTop: 12 }}>{reais(s.valor)} em {dataBR(s.data)}</p>}
        <Erro t={erro} />
        <div className="bts dois">
          <button className="bt sec" disabled={indo} onClick={() => enviar(async () => { await agir({ acao: 'excluirServico', id: feito }); setFeito(null); avisar('Registro desfeito'); })}>Desfazer</button>
          <button className="bt" onClick={() => { setFeito(null); ir('inicio'); }}>Pronto</button>
        </div>
      </section>
      <button className="texto-bt" onClick={() => setFeito(null)}>Registrar outro</button>
    </>;
  }

  const extras = itens.filter(i => !rapidos.some(r => mesmo({ item_id: r.id, nome: r.nome }, i)));
  const temPastilha = itens.some(i => i.item_id === 'pastilhas' && i.acao === 'verificou');
  return (
    <form onSubmit={ev => { ev.preventDefault(); salvar(); }}>
      <p className="rotulo">O que foi feito? Pode marcar mais de um.</p>
      <div className="atalhos">
        {rapidos.map(r => <button type="button" className="atalho" key={r.nome} aria-pressed={itens.some(i => mesmo({ item_id: r.id, nome: r.nome }, i))} onClick={() => alternar(r.id, r.nome, r.categoria)}><Ic n={plano(r.id)?.categoria ?? r.categoria ?? 'Outros'} t={22} />{r.nome}</button>)}
        {extras.map(i => <button type="button" className="atalho" key={i.item_id ?? i.nome} aria-pressed onClick={() => alternar(i.item_id, i.nome)}><Ic n="Outros" t={22} />{i.nome}</button>)}
        <button type="button" className="atalho" onClick={() => setOutro(true)}><Ic n="mais" t={22} />Outro</button>
      </div>
      {itens.filter(i => { const p = plano(i.item_id); return p && p.acao !== 'fazer'; }).map(i =>
        <div className="campo" key={i.item_id}><span>{i.nome}</span>
          <Seg rotulo={i.nome} v={i.acao} ops={[['trocou', 'Troquei'], ['verificou', 'Só verifiquei']]} mudar={v => setItens(l => l.map(x => x.item_id === i.item_id ? { ...x, acao: v } : x))} /></div>)}
      {temPastilha && <label className="campo"><span>Quantos mm restam na pastilha? (opcional)</span><input inputMode="decimal" autoComplete="off" value={mm} onChange={ev => setMm(ev.target.value)} /></label>}
      <label className="campo"><span>Valor total (R$)</span><input className="grande" inputMode="decimal" autoComplete="off" placeholder="0,00" value={f.valor} onChange={set('valor')} /></label>
      <div className="dois">
        <label className="campo"><span>Data</span><input type="date" value={data} max={hoje} onChange={set('data')} /></label>
        <label className="campo"><span>Km</span><input inputMode="numeric" autoComplete="off" value={kmCampo} onChange={set('km')} onFocus={ev => ev.target.select()} /></label>
      </div>
      <div className="campo"><span>Tipo</span><Seg rotulo="Tipo" v={tipo} ops={Object.entries(TIPOS) as [TipoServico, string][]} mudar={setTipoEsc} /></div>
      <details open={!!o && !!(o.oficina || o.peca || o.obs || o.foto || o.pecas || o.mao)}>
        <summary className="texto-bt" style={{ lineHeight: '44px' }}>Mais detalhes</summary>
        <label className="campo"><span>Oficina</span><input value={f.oficina} onChange={set('oficina')} maxLength={200} list="oficinas" /></label>
        <datalist id="oficinas">{[...new Set(e.servicos.map(s => s.oficina).filter(Boolean))].map(x => <option key={x} value={x} />)}</datalist>
        <label className="campo"><span>Peça ou marca</span><input value={f.peca} onChange={set('peca')} maxLength={200} /></label>
        <div className="dois">
          <label className="campo"><span>Peças (R$)</span><input inputMode="decimal" value={f.pecas} onChange={set('pecas')} /></label>
          <label className="campo"><span>Mão de obra (R$)</span><input inputMode="decimal" value={f.mao} onChange={set('mao')} /></label>
        </div>
        {lerReais(f.valor) == null && (lerReais(f.pecas) || lerReais(f.mao)) ? <button type="button" className="texto-bt" onClick={() => setF(x => ({ ...x, valor: reaisCampo((lerReais(x.pecas) ?? 0) + (lerReais(x.mao) ?? 0)) }))}>Usar a soma no valor total</button> : null}
        <label className="campo"><span>Observação</span><textarea rows={3} value={f.obs} onChange={set('obs')} maxLength={2000} /></label>
        <input ref={arq} type="file" accept="image/*" hidden onChange={ev => { const a = ev.target.files?.[0]; if (a) enviar(async () => { const b = await reduzirFoto(a); setNova(b); setF(x => ({ ...x, foto: crypto.randomUUID() })); }); }} />
        {f.foto ? <><img className="foto" alt="Foto da nota" src={nova ? `data:image/jpeg;base64,${nova}` : `/api/foto/${f.foto}`} /><button type="button" className="texto-bt" onClick={() => { setNova(null); setF(x => ({ ...x, foto: null })); if (arq.current) arq.current.value = ''; }}>Remover foto</button></>
          : <button type="button" className="bt sec" onClick={() => arq.current?.click()}>Foto da nota</button>}
      </details>
      <div className="salvar"><Erro t={erro} /><button className="bt" disabled={indo}>{indo ? 'Salvando…' : 'Salvar'}</button></div>
      {o && <button type="button" className="bt perigo" disabled={indo} onClick={async () => { if (await confirmar('Excluir este registro? O valor sai dos relatórios.', 'Excluir', true)) enviar(async () => { await agir({ acao: 'excluirServico', id: o.id }); avisar('Registro excluído'); fechar?.(); }); }}>Excluir registro</button>}
      {outro && <Outro fechar={() => setOutro(false)} marcados={itens} alternar={alternar} />}
    </form>
  );
}

function Outro({ fechar, marcados, alternar }: { fechar: () => void; marcados: ItemServico[]; alternar: (id: string | null, nome: string, cat?: string) => void }) {
  const { e } = useApp();
  const [b, setB] = useState('');
  const n = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const lista = e.itens.filter(i => i.ativo && n(i.nome).includes(n(b.trim())));
  return (
    <Folha titulo="Outro item" fechar={fechar}>
      <label className="campo"><span>Buscar ou escrever um novo</span><input value={b} maxLength={80} onChange={ev => setB(ev.target.value)} onKeyDown={ev => { if (ev.key === 'Enter') ev.preventDefault(); }} placeholder="Ex.: radiador" /></label>
      {b.trim() && !lista.some(i => n(i.nome) === n(b.trim())) && <button type="button" className="bt sec" style={{ marginBottom: 12 }} onClick={() => { if (!marcados.some(m => !m.item_id && m.nome === b.trim())) alternar(null, b.trim()); fechar(); }}>Usar “{b.trim()}”</button>}
      <div className="lista" hidden={!lista.length}>{lista.map(i => <label className="linha" key={i.id}>{i.nome}<input type="checkbox" checked={marcados.some(m => m.item_id === i.id)} onChange={() => alternar(i.id, i.nome)} /></label>)}</div>
      <div className="salvar"><button type="button" className="bt" onClick={fechar}>Pronto</button></div>
    </Folha>
  );
}
