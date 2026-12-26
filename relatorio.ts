import { PDFDocument, rgb, StandardFonts, type PDFFont } from 'pdf-lib';
import { agrupar, total, type Faixa, type Ranking } from './calc.ts';
import { dataBR, reais, type Lancamento } from './formato.ts';

export async function gerarPdf(s: Lancamento[], postos: Ranking[], f: Faixa, antes: number, hoje: string) {
  const doc = await PDFDocument.create();
  doc.setTitle('Garage 99 - Relatório de gastos'); doc.setLanguage('pt-BR');
  const fn = await doc.embedFont(StandardFonts.Helvetica), fb = await doc.embedFont(StandardFonts.HelveticaBold);
  const ok = new Set(fn.getCharacterSet());
  const limpo = (t: string) => [...t.replace(/\s/g, ' ')].filter(c => ok.has(c.codePointAt(0)!)).join('');
  const azul = rgb(.12, .31, .55), cinza = rgb(.4, .45, .5), preto = rgb(.08, .1, .12);
  let pg = doc.addPage([595, 842]), y = 790;
  const novo = (h: number) => { if (y - h < 50) { pg = doc.addPage([595, 842]); y = 790; } };
  const txt = (t: string, x: number, tam = 10, fonte: PDFFont = fn, cor = preto) => pg.drawText(limpo(t), { x, y, size: tam, font: fonte, color: cor });
  const dir = (t: string, x: number, tam = 10, fonte: PDFFont = fn) => { const l = limpo(t); pg.drawText(l, { x: x - fonte.widthOfTextAtSize(l, tam), y, size: tam, font: fonte, color: preto }); };
  const quebrar = (t: string, larg: number) => {
    const out: string[] = []; let at = '';
    for (const p of limpo(t).split(' ')) { const n = at ? at + ' ' + p : p; if (fn.widthOfTextAtSize(n, 10) > larg && at) { out.push(at); at = p; } else at = n; }
    return [...out, at];
  };
  txt('Garage 99', 45, 20, fb, azul); y -= 18;
  txt(`Gastos do Civic 1999 de ${dataBR(f.de)} a ${dataBR(f.ate)}`, 45, 11, fn, cinza); y -= 36;
  txt(reais(total(s)), 45, 24, fb); y -= 16;
  txt(`Período anterior: ${reais(antes)}`, 45, 10, fn, cinza); y -= 30;
  for (const [t, g] of [['Por tipo', agrupar(s, x => x.tipo)], ['Por categoria', agrupar(s, x => x.categoria)]] as const) {
    if (!g.length) continue;
    novo(40); txt(t, 45, 12, fb); y -= 18;
    for (const x of g) { novo(16); txt(x.nome, 45); dir(reais(x.valor), 300); y -= 16; }
    y -= 12;
  }
  if (postos.length) {
    novo(50); txt('Principais postos', 45, 12, fb); y -= 18;
    for (const r of postos.slice(0, 10)) {
      novo(28); txt(quebrar(r.posto ? [r.posto.nome, r.posto.rua].filter(Boolean).join(', ') : 'Sem posto informado', 400)[0], 45); dir(reais(r.valor), 550, 10, fb); y -= 12;
      txt(`${r.vezes === 1 ? '1 vez' : `${r.vezes} vezes`}${r.porLitro ? `, média ${reais(r.porLitro)} por litro` : ''}`, 45, 9, fn, cinza); y -= 16;
    }
    y -= 12;
  }
  novo(50); txt('Registros', 45, 12, fb); y -= 20;
  for (const x of [...s].sort((a, b) => a.data.localeCompare(b.data))) {
    const l = quebrar(x.nome, 280), sub = [x.tipo, x.km != null && x.km.toLocaleString('pt-BR') + ' km', x.local, x.ab && x.obs].filter(Boolean).join(' - ');
    novo(l.length * 13 + 24);
    txt(dataBR(x.data), 45); dir(reais(x.valor), 550, 10, fb);
    for (const p of l) { txt(p, 115); y -= 13; }
    txt(quebrar(sub, 340)[0], 115, 9, fn, cinza); y -= 9;
    pg.drawLine({ start: { x: 45, y }, end: { x: 550, y }, thickness: .5, color: rgb(.85, .87, .9) }); y -= 16;
  }
  doc.getPages().forEach((p, i, a) => p.drawText(limpo(`Gerado em ${dataBR(hoje)} - página ${i + 1} de ${a.length}`), { x: 45, y: 28, size: 8, font: fn, color: cinza }));
  return doc.save();
}
