// Food Can product cards with a QR code: two of the same card on each A4 sheet.
// node food_cards.js sm_data.json cards.json LOGO.png OUT.pdf MODULES_DIR FONT_DIR
const [, , data, settings, logo, out, mods, fonts] = process.argv, fs = require('fs'), { chromium } = require('playwright');
const qr = require(mods + '/qrcode-generator'), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const items = JSON.parse(fs.readFileSync(data)).items.filter(i => i.category === 'Food Can');
const src = 'data:image/png;base64,' + fs.readFileSync(logo, 'base64');
const name = { C: 'Clear', G: 'Gold', Printed: 'Printed' };
const { company, ends } = JSON.parse(fs.readFileSync(settings));   // end lacquer by end type; not listed = left blank
const lacquer = s => s ? s.split('/').map(x => name[x]).join(' / ') + (s.endsWith('G') ? ' (Epoxy Phenolic)' : '') : '';
const cell = (l, v = '') => `<div><small>${l}</small>${v}</div>`;
const card = i => {
  const m = i.description.match(/^(\d+) x (\d+) (\w+)\/(\w) Can with (\d+) ?(\w+)$/); if (!m) throw Error('unexpected name: ' + i.sku + ' ' + i.description);
  const [, dia, high, a, b, no, kind] = m, end = no + (kind === 'EVP' ? 'END' : kind), body = `${a}/${b}`;   // the plant writes END for EVP ends
  const q = qr(0, 'M'); q.addData(i.sku); q.make();
  return `<section><header><img src="${src}"><div><b>${esc(company)}</b>Product Card</div></header>
<div class=r>${cell('Pallet No.')}${cell('Quantity (Pcs/Pallet)', `<b>${i.pack_size.toLocaleString('en-US')}</b>`)}${cell('Time')}${cell('QC Inspector')}</div>
<div class=p><div><small>Can Size</small><div class=n>${dia} x <b>${high}</b><i>${end}</i></div><small>Product</small><strong>${dia} x ${high} ${body} Can with ${end}</strong></div><div class=q>${q.createSvgTag({ cellSize: 4, margin: 8, scalable: true })}<strong>${esc(i.sku)}</strong></div></div>
<div class=l>${cell('Lacquer (Body)', `<strong>${lacquer(body)}</strong>`)}${cell('Lacquer (End)', `<strong>${lacquer(ends[no + kind])}</strong>`)}</div>
<div class=d>${cell('Date')}${cell('Remark')}</div></section>`;
};
const face = w => `@font-face{font-family:P;font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(`${fonts}/ibm-plex-sans-thai-latin-${w}-normal.woff2`, 'base64')})}`;
const html = `<style>${[400, 600, 700].map(face).join('')}@page{size:A4 portrait;margin:0}*{box-sizing:border-box;min-width:0}body{margin:0;font:400 11pt/1.2 P;color:#000}
.sheet{width:210mm;height:297mm;overflow:hidden;break-after:page}.sheet:last-child{break-after:auto}.half{height:148.5mm;padding:8.5mm;overflow:hidden}.half+.half{border-top:.3mm dashed #777}
section{height:131mm;border:.6mm solid #000;display:grid;grid-template-rows:15mm 21mm 52mm 14mm 1fr}section>*{border-bottom:.35mm solid #000}section>:last-child{border:0}
header{display:flex;align-items:center;justify-content:center;gap:5mm;text-align:center}header img{height:11.5mm}header b{display:block;font-size:15pt}
.r,.l,.d{display:grid}.r{grid-template-columns:25% 25% 1fr 56mm}.l,.d{grid-template-columns:50% 50%}.r>div,.l>div,.d>div,.p>div{padding:1.2mm 3mm}.r>div+div,.l>div+div,.d>div+div,.p>div+div{border-left:.35mm solid #000}
small{display:block;font-size:9.5pt}strong{font-weight:600;font-size:13pt;white-space:nowrap}.r b{font-size:28pt;line-height:1.1}
.p{display:grid;grid-template-columns:1fr 56mm}.n{font-size:25pt;font-weight:400;line-height:1;white-space:nowrap;margin-bottom:2mm}.n b{font-size:88pt;line-height:.9;color:#fff;-webkit-print-color-adjust:exact;-webkit-text-stroke:.5mm #000;letter-spacing:.6mm}/* outline only, to save ink */.n i{font-style:normal;margin-left:4mm;font-size:27pt;font-weight:700}
section>:not(header) :is(b,strong,i,.n){font-weight:400}section .p .n b{font-weight:700}/* thin letters everywhere but the company name */.q{text-align:center}.q svg{width:25mm;height:25mm;display:block;margin:7mm auto 1mm}</style>${items.map(i => `<div class=sheet>${`<div class=half>${card(i)}</div>`.repeat(2)}</div>`).join('')}`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent(html); await p.emulateMedia({ media: 'print' }); await p.evaluate(() => document.fonts.ready);
  const over = await p.evaluate(() => [...document.querySelectorAll('section,section div,strong')].filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map(e => e.textContent.slice(0, 50)));
  if (over.length) console.log('DOES NOT FIT', [...new Set(over)]);
  console.log('column lines (mm):', JSON.stringify(await p.evaluate(() => { const c = document.querySelector('section'), x = c.getBoundingClientRect().left; return ['.r', '.p', '.l', '.d'].map(k => k + ' ' + [...c.querySelector(k).children].slice(1).map(e => ((e.getBoundingClientRect().left - x) / 96 * 25.4).toFixed(1)).join(' ')); })));
  await p.pdf({ path: out, preferCSSPageSize: true }); await b.close(); console.log(items.length, 'sheets, 2 cards each');
})();
