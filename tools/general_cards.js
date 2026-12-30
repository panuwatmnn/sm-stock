// General Can product cards with a QR code: four of the same A6 card on each A4 landscape sheet, after index pages.
// node general_cards.js sm_data.json cards.json LOGO.png OUT.pdf MODULES_DIR FONT_DIR
const [, , data, settings, logo, out, mods, fonts] = process.argv, fs = require('fs'), { chromium } = require('playwright');
const qr = require(mods + '/qrcode-generator'), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const db = JSON.parse(fs.readFileSync(data)), { company } = JSON.parse(fs.readFileSync(settings)), src = 'data:image/png;base64,' + fs.readFileSync(logo, 'base64');
const items = db.items.filter(i => i.category === 'General Can').sort((a, b) => a.customer.localeCompare(b.customer) || a.sku.localeCompare(b.sku));
// Pieces per Lot: the whole number at least half the receipts give (quantity / Lots in the range). None = left blank to write in.
const count = l => { const r = l.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/); return r ? (r[2] ? r[2] - r[1] + 1 : 1) : 0; };
const perLot = sku => {
  const c = {}; let from = 0, all = 0;
  for (const m of db.moves) if (m.sku === sku && m.dir === 'IN' && m.qty > 0) { const n = count(m.lot || ''), q = m.qty / n; if (n) all++; if (n > 1 && Number.isInteger(q)) { c[q] = (c[q] || 0) + 1; from++; } else if (n === 1) c[q] = (c[q] || 0) + .5; }
  const b = Object.entries(c).sort((x, y) => y[1] - x[1])[0]; return b && from && b[1] >= all / 2 ? Number(b[0]) : null;
};
const box = (l, v = '', c = '') => `<div class="${c}"><small>${l}</small>${v}</div>`;
const card = i => {
  const q = qr(0, 'M'); q.addData(i.sku); q.make(); const n = perLot(i.sku);
  return `<section><header><img src="${src}"><div><b>${esc(company)}</b>Product Card</div></header>
${box('Lot No.')}${box('Quantity (pcs.)', n ? `<b class=big>${n.toLocaleString('en-US')}</b>` : '')}${box('Time')}
<div class=name><small>Product Name</small><div class=fit><b>${esc(i.description)}</b></div><small>Size</small><strong>${esc(i.type_size)}</strong></div>
<div class=q>${q.createSvgTag({ cellSize: 4, margin: 8, scalable: true })}<strong>${esc(i.sku)}</strong></div>
${box('Date', '', 'wide')}${box('QC PASS')}</section>`;
};
const per = 75, pages = Math.ceil(items.length / per);
const index = [...Array(pages)].map((_, p) => `<div class=index><h1>General Can: index (do not print) ${p + 1}/${pages}</h1><ol>${items.slice(p * per, p * per + per).map((i, k) => `<li><b>${pages + p * per + k + 1}</b> ${esc(i.sku.replace('SM-G-CAN-', ''))} ${esc(i.description)} <i>${esc(i.type_size)}</i></li>`).join('')}</ol></div>`).join('');
const face = w => `@font-face{font-family:P;font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(`${fonts}/ibm-plex-sans-thai-latin-${w}-normal.woff2`, 'base64')})}`;
const html = `<style>${[400, 600, 700].map(face).join('')}@page{size:A4 landscape;margin:0}*{box-sizing:border-box;min-width:0}body{margin:0;font:400 9pt/1.2 P;color:#000}
.sheet,.index{width:297mm;height:210mm;overflow:hidden;break-after:page}.sheet:last-child{break-after:auto}.sheet{display:grid;grid-template:repeat(2,105mm)/repeat(2,148.5mm)}.half{padding:6.5mm}.half:nth-child(odd){border-right:.25mm dashed #777}.half:nth-child(-n+2){border-bottom:.25mm dashed #777}
section{height:91.5mm;border:.5mm solid #000;display:grid;grid-template:13mm 15.5mm 40mm 1fr/42.5mm 1fr 45mm}section>*{border-bottom:.3mm solid #000;border-right:.3mm solid #000;padding:.8mm 2mm}
header{grid-column:1/-1;border-right:0;display:flex;align-items:center;justify-content:center;gap:4mm;text-align:center}header img{height:10mm}header b{display:block;font-size:12.5pt}
section>div:nth-of-type(3),.q,section>div:last-child{border-right:0}section>div:last-child,.wide{border-bottom:0}.wide,.name{grid-column:span 2}small{display:block;font-size:8pt}.big{font-size:24pt;line-height:1.05}
.name{display:flex;flex-direction:column}.fit{flex:1;display:flex;align-items:center;font-size:34pt;line-height:1.02;overflow:hidden}.name strong{font-size:14pt}.q{text-align:center}.q svg{width:33.5mm;height:33.5mm;display:block;margin:-.8mm auto 0}.q strong{font-size:10pt;white-space:nowrap}
.index{padding:8mm}h1{font-size:13pt;margin:0 0 3mm}ol{columns:3;column-gap:6mm;list-style:none;margin:0;padding:0}li{font-size:8.5pt;height:7.2mm;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}li b{display:inline-block;width:8mm}i{font-style:normal;color:#555}</style>${index}${items.map(i => `<div class=sheet>${`<div class=half>${card(i)}</div>`.repeat(4)}</div>`).join('')}`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent(html); await p.evaluate(() => document.fonts.ready);
  const small = await p.evaluate(() => [...new Set([...document.querySelectorAll('.fit')].map(f => { const t = f.firstChild; let s = 34; while (s > 12 && (t.scrollWidth > f.clientWidth || t.offsetHeight > f.clientHeight)) f.style.fontSize = --s + 'pt'; return s <= 16 || t.scrollWidth > f.clientWidth ? t.textContent + ' ' + s : ''; }).filter(Boolean))]);
  if (small.length) console.log('small names:', small);
  await p.pdf({ path: out, preferCSSPageSize: true }); await b.close(); console.log(items.length, 'items,', items.filter(i => perLot(i.sku)).length, 'with quantity, index pages', pages);
  console.log(items.filter(i => perLot(i.sku)).map(i => i.sku.slice(9) + '=' + perLot(i.sku)).join(' '));
})();
