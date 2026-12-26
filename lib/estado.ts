import 'server-only';
import { lerDados } from './db.ts';
import { chavePublica } from './push.ts';
import type { Estado } from './tipos.ts';
export async function lerEstado(): Promise<Estado> {
  const [d, chavePush] = await Promise.all([lerDados(), chavePublica()]);
  return { ...d, chavePush };
}
