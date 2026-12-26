'use client';
import { useState } from 'react';
export default function Entrar({ aviso }: { aviso: string }) {
  const [erro, setErro] = useState(aviso), [indo, setIndo] = useState(false);
  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const senha = new FormData(e.currentTarget).get('senha');
    setIndo(true); setErro('');
    try {
      const r = await fetch('/api/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ senha }) });
      if (r.ok) return location.reload();
      setErro((await r.json().catch(() => ({}))).erro ?? 'Não consegui entrar. Tente de novo.');
    } catch { setErro('Sem conexão. Tente de novo.'); }
    setIndo(false);
  }
  return (
    <main className="entrada">
      <img src="/carro.svg" alt="" />
      <h1>Garage 99</h1>
      <form onSubmit={enviar}>
        <input type="text" name="usuario" defaultValue="garage99" autoComplete="username" hidden readOnly />
        <label className="campo"><span>Senha</span><input name="senha" type="password" autoComplete="current-password" required /></label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="bt" disabled={indo}>{indo ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  );
}
