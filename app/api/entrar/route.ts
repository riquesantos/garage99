import { entrar } from '@/lib/sessao.ts';

export async function POST(req: Request) {
  if (!process.env.APP_PASSWORD) return Response.json({ erro: 'Falta configurar APP_PASSWORD na Vercel.' }, { status: 503 });
  if (!req.headers.get('content-type')?.includes('json')) return Response.json({ erro: 'Pedido inválido.' }, { status: 415 });
  const { senha } = await req.json().catch(() => ({}));
  if (typeof senha !== 'string' || !senha || senha.length > 500) return Response.json({ erro: 'Digite a senha.' }, { status: 400 });
  try {
    const r = await entrar(senha);
    if (r === 'espera') return Response.json({ erro: 'Muitas tentativas. Espere 5 minutos.' }, { status: 429 });
    if (r === 'errada') return Response.json({ erro: 'Senha incorreta.' }, { status: 401 });
    return Response.json({ ok: true });
  } catch (e) {
    console.error('entrar', e);
    return Response.json({ erro: 'Não consegui acessar o banco. Confira a conexão com o Neon na Vercel.' }, { status: 500 });
  }
}
