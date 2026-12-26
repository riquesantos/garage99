'use client';
import { useRef } from 'react';
import { dataBR } from '@/lib/formato.ts';
import { Erro, fazerBackup, Folha, Seg, usarBackup, useApp, useEnvio } from './base.tsx';

const nomeCopia = (id: string) => id.length > 10
  ? new Date(id).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) + ' (antes de restaurar)' : `${dataBR(id)}, início do dia`;

export default function Ajustes({ fechar }: { fechar: () => void }) {
  const { e, hoje, agir, confirmar, avisar } = useApp();
  const { indo, erro, setErro, enviar } = useEnvio();
  const arq = useRef<HTMLInputElement>(null);
  const { versao, cambio } = e.carro;
  const exportar = () => enviar(async () => { if (await fazerBackup(e, hoje, agir)) avisar('Backup salvo'); });
  const voltar = async (id: string) => {
    if (!id || !await confirmar(`Voltar tudo para como estava em ${nomeCopia(id)}? Antes disso o app guarda uma cópia dos dados de agora.`, 'Voltar para a cópia', true)) return;
    enviar(async () => { await agir({ acao: 'restaurarCopia', id }); avisar('Dados restaurados'); fechar(); });
  };
  const restaurar = (f: File) => enviar(async () => { if (await usarBackup(f, agir, confirmar)) { avisar('Backup restaurado'); fechar(); } });
  return (
    <Folha titulo="Ajustes" fechar={fechar}>
      <Erro t={erro} />
      <h3 className="secao" style={{ marginTop: 0 }}>Carro</h3>
      <div className="campo"><span>Versão</span><Seg rotulo="Versão" v={versao} ops={[['LX', 'LX'], ['EX', 'EX'], ['', 'Não sei']]} mudar={v => enviar(() => agir({ acao: 'carro', ...e.carro, versao: v }))} /></div>
      <div className="campo"><span>Câmbio</span><Seg rotulo="Câmbio" v={cambio} ops={[['manual', 'Manual'], ['automático', 'Automático']]} mudar={v => enviar(() => agir({ acao: 'carro', ...e.carro, cambio: v }))} /></div>
      <h3 className="secao">Seus dados</h3>
      <p className="fraco" style={{ marginBottom: 12 }}>Ficam só neste aparelho. Apagar o app apaga tudo, então salve um backup de vez em quando em Arquivos (iCloud). {e.ultimoBackup ? `Último: ${dataBR(e.ultimoBackup)}.` : 'Você ainda não fez nenhum.'}</p>
      {e.copias.length > 0 && <label className="campo"><span>Voltar para uma cópia</span><select value="" disabled={indo} onChange={ev => voltar(ev.target.value)}><option value="">Escolher</option>{e.copias.map(k => <option key={k} value={k}>{nomeCopia(k)}</option>)}</select></label>}
      <div className="bts dois" style={{ marginTop: 0 }}><button className="bt sec" disabled={indo} onClick={exportar}>Salvar backup</button><button className="bt sec" disabled={indo} onClick={() => arq.current?.click()}>Usar backup</button></div>
      <input ref={arq} type="file" accept=".json,application/json" hidden onChange={ev => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) { setErro(''); restaurar(f); } }} />
      <p className="fraco menor" style={{ margin: '20px 0' }}>Intervalos de referência. Confirme com o manual e com seu mecânico.</p>
    </Folha>
  );
}
