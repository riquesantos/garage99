'use client';
import { useEffect, useRef, useState } from 'react';
import { dataBR } from '@/lib/formato.ts';
import { entregar, Erro, Folha, postar, Seg, useApp, useEnvio } from './base.tsx';

const b64 = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(new Error('Não consegui ler uma foto.')); r.readAsDataURL(b); });

const nomeCopia = (id: string) => id.length > 10
  ? new Date(id).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) + ' (antes de restaurar)' : `${dataBR(id)}, início do dia`;

export default function Ajustes({ fechar }: { fechar: () => void }) {
  const { e, hoje, agir, confirmar, avisar } = useApp();
  const [push, setPush] = useState<'?' | 'sem' | 'nao' | 'sim' | 'bloqueado'>('?');
  const { indo, erro, setErro, enviar } = useEnvio();
  const arq = useRef<HTMLInputElement>(null);
  const { versao, cambio } = e.carro;
  useEffect(() => { (async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return setPush('sem');
    if (Notification.permission === 'denied') return setPush('bloqueado');
    const r = await navigator.serviceWorker.getRegistration();
    setPush(await r?.pushManager.getSubscription() ? 'sim' : 'nao');
  })().catch(() => setPush('sem')); }, []);

  const ativar = () => enviar(async () => {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { if (perm === 'denied') setPush('bloqueado'); return; }
    const reg = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    await (await reg.pushManager.getSubscription())?.unsubscribe();
    const chave = Uint8Array.from(atob(e.chavePush.replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0));
    const s = (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave })).toJSON();
    await agir({ acao: 'aparelho', endpoint: s.endpoint!, chaves: { p256dh: s.keys!.p256dh, auth: s.keys!.auth } });
    setPush('sim'); avisar('Lembretes ativados');
  });
  const exportar = () => enviar(async () => {
    const fotos: Record<string, string> = {};
    for (const s of e.servicos) if (s.foto) {
      const r = await fetch(`/api/foto/${s.foto}`);
      if (r.ok) fotos[s.foto] = await b64(await r.blob()); else if (r.status !== 404) throw new Error('Não consegui baixar as fotos. Tente de novo.');
    }
    const { chavePush: _, copias: _c, ...d } = e;
    await entregar(`garage-99-backup-${hoje}.json`, JSON.stringify({ app: 'garage-99', ...d, fotos }), 'application/json');
  });
  const voltar = async (id: string) => {
    if (!id || !await confirmar(`Voltar tudo para como estava em ${nomeCopia(id)}? Antes disso o app guarda uma cópia dos dados de agora.`, 'Voltar para a cópia', true)) return;
    enviar(async () => { await agir({ acao: 'restaurarCopia', id }); avisar('Dados restaurados'); fechar(); });
  };
  const restaurar = (f: File) => enviar(async () => {
    let j: any;
    try { j = JSON.parse(await f.text()); } catch { /* cai no aviso abaixo */ }
    if (j?.app !== 'garage-99' || !Array.isArray(j.servicos)) throw new Error('Esse arquivo não é um backup do Garage 99.');
    if (!await confirmar(`Trocar tudo que está no app pelo backup, com ${j.servicos.length + (j.abastecimentos?.length ?? 0)} registros? Antes disso o app guarda uma cópia dos dados de agora.`, 'Restaurar', true)) return;
    const { fotos = {}, ...dados } = j;
    await agir({ acao: 'restaurar', dados });
    let falhas = 0;
    for (const [id, x] of Object.entries(fotos)) await postar({ acao: 'foto', id, dados: x as string }).catch(() => falhas++);
    if (falhas) throw new Error(`Os registros voltaram, mas ${falhas} foto(s) não. Restaure o mesmo arquivo de novo.`);
    avisar('Backup restaurado'); fechar();
  });
  return (
    <Folha titulo="Ajustes" fechar={fechar}>
      <h3 className="secao" style={{ marginTop: 0 }}>Lembretes</h3>
      {push === 'sem' && <p className="fraco">No iPhone, abra este site no Safari, toque em Compartilhar e em Adicionar à Tela de Início. Depois entre pelo ícone e volte aqui para ativar.</p>}
      {push === 'bloqueado' && <p className="fraco">As notificações estão bloqueadas. Libere em Ajustes do iPhone, Notificações, Garage 99.</p>}
      {push === 'nao' && <><p className="fraco">Aviso quando algo estiver vencendo e lembrete do km a cada 15 dias. Chega por volta das 9h.</p><div className="bts"><button className="bt" disabled={indo} onClick={ativar}>Ativar lembretes</button></div></>}
      {push === 'sim' && <><p className="fraco">Ativados neste aparelho.</p><div className="bts dois"><button className="bt sec" disabled={indo} onClick={() => enviar(async () => { await postar({ acao: 'testarAviso' }); avisar('Teste enviado'); })}>Enviar teste</button><button className="bt sec" disabled={indo} onClick={ativar}>Ativar de novo</button></div></>}
      <Erro t={erro} />
      <h3 className="secao">Carro</h3>
      <div className="campo"><span>Versão</span><Seg rotulo="Versão" v={versao} ops={[['LX', 'LX'], ['EX', 'EX'], ['', 'Não sei']]} mudar={v => enviar(() => agir({ acao: 'carro', ...e.carro, versao: v }))} /></div>
      <div className="campo"><span>Câmbio</span><Seg rotulo="Câmbio" v={cambio} ops={[['manual', 'Manual'], ['automático', 'Automático']]} mudar={v => enviar(() => agir({ acao: 'carro', ...e.carro, cambio: v }))} /></div>
      <h3 className="secao">Seus dados</h3>
      <p className="fraco" style={{ marginBottom: 12 }}>Ficam no banco, não no iPhone. O app também guarda uma cópia por dia de uso, por 90 dias.</p>
      {e.copias.length > 0 && <label className="campo"><span>Voltar para uma cópia</span><select value="" disabled={indo} onChange={ev => voltar(ev.target.value)}><option value="">Escolher</option>{e.copias.map(k => <option key={k.id} value={k.id}>{nomeCopia(k.id)}, {k.registros} registros</option>)}</select></label>}
      <div className="bts dois" style={{ marginTop: 0 }}><button className="bt sec" disabled={indo} onClick={exportar}>Baixar backup</button><button className="bt sec" disabled={indo} onClick={() => arq.current?.click()}>Usar backup</button></div>
      <input ref={arq} type="file" accept=".json,application/json" hidden onChange={ev => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) { setErro(''); restaurar(f); } }} />
      <p className="fraco menor" style={{ margin: '20px 0' }}>Intervalos de referência. Confirme com o manual e com seu mecânico.</p>
    </Folha>
  );
}
