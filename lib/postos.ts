import type { Posto } from './tipos.ts';

export type Local = { lat: number; lng: number; precisao: number };
export const ondeEstou = () => new Promise<Local>((ok, no) => {
  if (!navigator.geolocation) return no(new Error('Este aparelho não informa a localização. Escolha ou escreva o posto.'));
  navigator.geolocation.getCurrentPosition(
    p => ok({ lat: p.coords.latitude, lng: p.coords.longitude, precisao: p.coords.accuracy }),
    e => no(new Error(e.code === 1
      ? 'A localização está bloqueada. No iPhone, libere em Ajustes, Privacidade e Segurança, Serviços de Localização, Sites do Safari.'
      : 'Não consegui pegar sua localização. Tente de novo ou escolha o posto.')),
    { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 });
});

type Elemento = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };
export function lerPostos(els: Elemento[]): Posto[] {
  return els.flatMap(x => {
    const lat = x.lat ?? x.center?.lat, lng = x.lon ?? x.center?.lon, t = x.tags ?? {};
    if (lat == null || lng == null) return [];
    const nome = (t.name || t.brand || t.operator || 'Posto sem nome').slice(0, 100);
    return [{ id: `osm-${x.type}-${x.id}`, nome: nome === 'BR' ? 'Petrobras' : nome, rua: [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(', ').slice(0, 200), lat, lng }];
  });
}
/** Postos do OpenStreetMap em volta. O servidor é gratuito e às vezes está ocupado, então tenta 3 vezes. */
export async function postosPerto(l: Local, parar: AbortSignal): Promise<Posto[]> {
  const raio = Math.round(Math.min(1000, Math.max(400, l.precisao * 1.5)));
  // 4 casas (cerca de 10 metros) bastam para achar o posto.
  const busca = `[out:json][timeout:10];nwr[amenity=fuel](around:${raio},${l.lat.toFixed(4)},${l.lng.toFixed(4)});out center tags 30;`;
  for (let n = 0; n < 3; n++) {
    if (n) await new Promise(r => setTimeout(r, 2500));
    if (parar.aborted) break;
    try {
      const r = await fetch('https://overpass.private.coffee/api/interpreter?data=' + encodeURIComponent(busca), { signal: AbortSignal.any([parar, AbortSignal.timeout(12_000)]) });
      const j = r.ok && r.headers.get('content-type')?.includes('json') ? await r.json() : null;
      if (Array.isArray(j?.elements) && !(j.remark && !j.elements.length)) return lerPostos(j.elements);
    } catch { /* tenta de novo */ }
  }
  throw new Error('A busca de postos não respondeu.');
}
