'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { lerFoto } from '@/lib/local.ts';
import type { Acao } from '@/lib/validar.ts';
import type { Abastecimento, Estado, Servico } from '@/lib/tipos.ts';
import type { statusTodos } from '@/lib/calc.ts';

export type Aba = 'inicio' | 'historico' | 'registrar' | 'gastos' | 'plano';
export type Ctx = {
  e: Estado; hoje: string; st: ReturnType<typeof statusTodos>;
  /** Grava no aparelho e atualiza a tela. Lança erro com texto pronto para mostrar. */
  agir: (a: Acao) => Promise<void>;
  confirmar: (texto: string, sim: string, perigo?: boolean) => Promise<boolean>;
  avisar: (t: string) => void;
  editar: (s: Servico) => void; abastecer: (a?: Abastecimento) => void; abrirKm: () => void; abrirAjustes: () => void; ir: (a: Aba) => void;
};
export const Contexto = createContext<Ctx>(null!);
export const useApp = () => useContext(Contexto);

/** Foto guardada no aparelho. */
export function Foto({ id, nova }: { id: string; nova: string | null }) {
  const [d, setD] = useState<string | null>(null);
  useEffect(() => { if (!nova) lerFoto(id).then(setD, () => {}); }, [id, nova]);
  const b = nova ?? d;
  return b ? <img className="foto" alt="Foto da nota" src={`data:image/jpeg;base64,${b}`} /> : <p className="fraco menor">Foto não encontrada neste aparelho.</p>;
}

export function Folha({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    document.body.style.overflow = 'hidden';
    return () => { if (!document.querySelector('dialog[open] ~ dialog[open]')) document.body.style.overflow = ''; };
  }, []);
  return (
    <dialog ref={ref} aria-label={titulo} onCancel={ev => { if (ev.target === ref.current) { ev.preventDefault(); fechar(); } }} onClick={ev => { if (ev.target === ref.current) fechar(); }}>
      <div className="folha">
        <div className="topo"><h2 tabIndex={-1} autoFocus style={{ outline: 0 }}>{titulo}</h2><button type="button" className="icone" onClick={fechar} aria-label="Fechar"><Ic n="x" /></button></div>
        {children}
      </div>
    </dialog>
  );
}

/** Evita toque duplo e mostra o erro perto do botão. */
export function useEnvio() {
  const [indo, setIndo] = useState(false), [erro, setErro] = useState('');
  const trava = useRef(false);
  const enviar = async (fn: () => Promise<unknown>) => {
    if (trava.current) return;
    trava.current = true; setIndo(true); setErro('');
    try { await fn(); } catch (e) { setErro((e as Error).message); }
    finally { trava.current = false; setIndo(false); }
  };
  return { indo, erro, setErro, enviar };
}
export const Erro = ({ t }: { t: string }) => t ? <p className="erro" role="alert">{t}</p> : null;

export function Seg<T extends string>({ v, ops, mudar, rotulo }: { v: T; ops: [T, string][]; mudar: (v: T) => void; rotulo: string }) {
  return <div className="seg" role="group" aria-label={rotulo}>{ops.map(([k, t]) => <button type="button" key={k} aria-pressed={k === v} onClick={() => mudar(k)}>{t}</button>)}</div>;
}
export const lerInt = (s: string) => { const d = s.replace(/\D/g, ''); return d ? Number(d) : null; };
/** Aceita 350 · 350,50 · 1.500 · 1.500,00 · 350.50. Devolve centavos. */
export function lerReais(s: string): number | null {
  let t = s.replace(/[^\d.,]/g, '');
  if (!/\d/.test(t)) return null;
  t = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /\.\d{1,2}$/.test(t) ? t.replace(/\.(?=.*\.)/g, '') : t.replace(/\./g, '');
  const n = Math.round(Number(t) * 100);
  return Number.isFinite(n) ? n : null;
}
export const reaisCampo = (c: number | null) => c == null ? '' : (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: c % 100 ? 2 : 0 });

const D: Record<string, string> = {
  inicio: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10', historico: 'M4 6h16M4 12h16M4 18h10', gastos: 'M5 20v-7M12 20V5M19 20v-10', plano: 'M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5L15 12l-3-3z', bomba: 'M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M6.5 7h5v4h-5zM14 12h1.5a1.5 1.5 0 0 1 1.5 1.5V17a1.7 1.7 0 0 0 3.4 0V9L17.5 6',
  mais: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6 6 18', ajustes: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5', esq: 'M15 5l-7 7 7 7', dir: 'M9 5l7 7-7 7',
};
Object.assign(D, {
  Motor: 'M7 8h7l3 3h3v6h-3l-2 2H8l-2-2H4v-6h3zM10 8V5M8 5h5M2 12v4', Freios: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M12 5.7v.1M18.3 12h-.1M5.8 12h-.1M12 18.3v-.1',
  Pneus: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 7v4M8 15l2.6-2M16 15l-2.6-2', 'Suspensão': 'M12 2v3M8 5h8M8 8l8 2-8 2 8 2-8 2 8 2M12 19v3',
  'Elétrica': 'M13 2 5 14h6l-1 8 8-12h-6z', 'Câmbio': 'M6 5v14M12 5v14M18 5v7H6', Outros: D.plano, 'Vários itens': D.plano, Gasolina: D.bomba,
});
/** Ícone da categoria com a cor da situação. */
export const Selo = ({ c, s = '' }: { c: string; s?: string }) => <span className={`selo ${s}`}><Ic n={c in D ? c : 'Outros'} t={22} /></span>;
export const Ic = ({ n, t = 24 }: { n: string; t?: number }) =>
  <svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={D[n]} /></svg>;

/** No iPhone abre a folha de compartilhar (Salvar em Arquivos, WhatsApp). No computador, baixa. Devolve false se a pessoa desistiu. */
export async function entregar(nome: string, dados: BlobPart, tipo: string) {
  const f = new File([dados], nome, { type: tipo });
  if (navigator.maxTouchPoints > 1 && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return true; } catch (e) { if ((e as Error).name === 'AbortError') return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f); a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  return true;
}

/** Um arquivo JSON com tudo, fotos inclusive. */
export async function fazerBackup(e: Estado, hoje: string, agir: Ctx['agir']) {
  const fotos: Record<string, string> = {};
  for (const s of e.servicos) if (s.foto) { const f = await lerFoto(s.foto); if (f) fotos[s.foto] = f; }
  const { copias: _, ...d } = e;
  const ok = await entregar(`garage-99-backup-${hoje}.json`, JSON.stringify({ app: 'garage-99', ...d, ultimoBackup: hoje, fotos }), 'application/json');
  if (ok) await agir({ acao: 'backupFeito' });
  return ok;
}

export async function usarBackup(f: File, agir: Ctx['agir'], confirmar?: Ctx['confirmar']) {
  let j: any;
  try { j = JSON.parse(await f.text()); } catch { /* cai no aviso abaixo */ }
  if (j?.app !== 'garage-99' || !Array.isArray(j.servicos)) throw new Error('Esse arquivo não é um backup do Garage 99.');
  const n = j.servicos.length + (j.abastecimentos?.length ?? 0);
  if (confirmar && !await confirmar(`Trocar tudo que está no app pelo backup, com ${n} registros? Antes disso o app guarda uma cópia dos dados de agora.`, 'Restaurar', true)) return false;
  const { fotos = {}, ...dados } = j;
  // Fotos primeiro: se faltar espaço, os dados de agora continuam como estão.
  for (const [id, x] of Object.entries(fotos)) await agir({ acao: 'foto', id, dados: x as string });
  await agir({ acao: 'restaurar', dados });
  return true;
}
