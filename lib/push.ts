import 'server-only';
import { generateVAPIDKeys, sendNotification } from 'web-push';
import { configFixa, q } from './db.ts';

/** As chaves são criadas sozinhas e ficam no banco. */
const chaves = () => configFixa('vapid', generateVAPIDKeys);
export const chavePublica = async () => (await chaves()).publicKey;

/** Envia para todos os aparelhos e devolve em quantos chegou. */
export async function enviar(msg: { titulo: string; texto: string; url: string }) {
  const k = await chaves();
  const subject = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || 'example.com'}`;
  const ap = await q<{ endpoint: string; chaves: { p256dh: string; auth: string } }>('select * from aparelhos');
  const r = await Promise.all(ap.map(async a => {
    try {
      await sendNotification({ endpoint: a.endpoint, keys: a.chaves }, JSON.stringify(msg), { TTL: 86400, timeout: 10_000, vapidDetails: { subject, ...k } });
      return true;
    } catch (e) {
      const s = (e as { statusCode?: number }).statusCode;
      if (s === 404 || s === 410) await q('delete from aparelhos where endpoint=$1', [a.endpoint]);
      else console.error('push', s, (e as Error).message);
      return false;
    }
  }));
  return r.filter(Boolean).length;
}
