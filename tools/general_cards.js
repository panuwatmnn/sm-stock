// General Can product cards with a QR code, after index pages. small: a Lot that is a roll or pack, ten cards on an A4 portrait sheet.
// large: a Lot that is a pallet, two A5 cards on an A4 portrait sheet. LOTS.json: { sku: { lot: pieces, big: true/false } }
// node general_cards.js sm_data.json cards.json LOGO.png OUT.pdf MODULES_DIR FONT_DIR LOTS.json small|large
const [, , data, settings, logo, out, mods, fonts, list, which] = process.argv, fs = require('fs'), { chromium } = require('playwright');
const qr = require(mods + '/qrcode-generator'), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const db = JSON.parse(fs.readFileSync(data)), { company } = JSON.parse(fs.readFileSync(settings)), src = 'data:image/png;base64,' + fs.readFileSync(logo, 'base64');
const lots = JSON.parse(fs.readFileSync(list)), big = which === 'large', copies = big ? 2 : 10;
const items = db.items.filter(i => i.category === 'General Can' && !!lots[i.sku]?.big === big).sort((a, b) => a.customer.localeCompare(b.customer) || a.sku.localeCompare(b.sku));
// Pieces per Lot from the list; 0 = left blank to write in.
const perLot = sku => lots[sku]?.lot || null;
const box = (l, v = '', c = '') => `<div class="${c}"><small>${l}</small>${v}</div>`;
const card = i => {
  const q = qr(0, 'M'); q.addData(i.sku, 'Alphanumeric'); q.make(); const n = perLot(i.sku);
  return `<section><header><img src="${src}"><div><b>${esc(company)}</b>Product Card</div></header>
${box('Lot No.')}${box('Quantity (pcs.)', n ? `<b class=big>${n.toLocaleString('en-US')}</b>` : '')}${box('Time')}
<div class=name><small>Product Name</small><div class=fit><b>${esc(i.description)}</b></div><small>Size</small><strong>${esc(i.type_size)}</strong></div>
<div class=q>${q.createSvgTag({ cellSize: 4, margin: 8, scalable: true })}<strong>${esc(i.sku)}</strong></div>
${box('Date', '', 'wide')}${box('QC PASS')}</section>`;
};
const per = 75, pages = Math.ceil(items.length / per);
const index = [...Array(pages)].map((_, p) => `<div class=index><h1>General Can, ${big ? 'large cards (pallet)' : 'small cards'}: index (do not print) ${p + 1}/${pages}</h1><ol>${items.slice(p * per, p * per + per).map((i, k) => `<li><b>${pages + p * per + k + 1}</b> ${esc(i.sku.replace('SM-G-CAN-', ''))} ${esc(i.description)} <i>${esc(i.type_size)}</i></li>`).join('')}</ol></div>`).join('');
const face = w => `@font-face{font-family:P;font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(`${fonts}/ibm-plex-sans-thai-latin-${w}-normal.woff2`, 'base64')})}`;
const html = `<style>${[400, 600, 700].map(face).join('')}@page{size:A4 landscape;margin:0}*{box-sizing:border-box;min-width:0}body{margin:0;font:400 9pt/1.2 P;color:#000}
.sheet,.index{width:297mm;height:210mm;overflow:hidden;break-after:page}.sheet:last-child{break-after:auto}.sheet{display:grid;grid-template:repeat(2,105mm)/repeat(2,148.5mm)}.half{padding:6.5mm}.half:nth-child(odd){border-right:.25mm dashed #777}.half:nth-child(-n+2){border-bottom:.25mm dashed #777}
section{height:91.5mm;border:.5mm solid #000;display:grid;grid-template:13mm 15.5mm 40mm 1fr/42.5mm 1fr 45mm}section>*{border-bottom:.3mm solid #000;border-right:.3mm solid #000;padding:.8mm 2mm}
header{grid-column:1/-1;border-right:0;display:flex;align-items:center;justify-content:center;gap:4mm;text-align:center}header img{height:10mm}header b{display:block;font-size:12.5pt}
section>div:nth-of-type(3),.q,section>div:last-child{border-right:0}section>div:last-child,.wide{border-bottom:0}.wide,.name{grid-column:span 2}small{display:block;font-size:8pt}.big{font-size:24pt;line-height:1.05}
.name{display:flex;flex-direction:column}.fit{flex:1;display:flex;align-items:center;font-size:34pt;line-height:1.02;overflow:hidden}.name strong{font-size:14pt}.q{text-align:center}.q svg{width:18mm;height:18mm;display:block;margin:6mm auto 1mm}.q strong{font-size:10pt;white-space:nowrap}
section>:not(header) :is(b,strong){font-weight:400}/* thin letters everywhere but the company name */
.index{padding:8mm}h1{font-size:13pt;margin:0 0 3mm}ol{columns:3;column-gap:6mm;list-style:none;margin:0;padding:0}li{font-size:8.5pt;height:7.2mm;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}li b{display:inline-block;width:8mm}i{font-style:normal;color:#555}${big ? '@page{size:A4 portrait}.sheet,.index{width:210mm;height:297mm}.sheet{grid-template:repeat(2,148.5mm)/210mm}.half,.half:nth-child(odd){border-right:0}.half:nth-child(-n+2){border-bottom:0}.half:first-child{border-bottom:.25mm dashed #777}.half{padding:9mm}section{zoom:1.4142}ol{columns:2}' : `@page{size:A4 portrait}.sheet,.index{width:210mm;height:297mm}.sheet{grid-template:repeat(5,59.4mm)/repeat(2,105mm)}.half,.half:nth-child(-n+2){padding:3.5mm;border-bottom:.25mm dashed #777}.half:nth-child(n+9){border-bottom:0}ol{columns:2}
section{height:52mm;border-width:.35mm;grid-template:8.5mm 9.5mm 24.5mm 1fr/29mm 1fr 29mm}section>*{border-width:.2mm;padding:.4mm 1.5mm}header{gap:2.5mm;font-size:6.5pt;line-height:1.1}header img{height:6.6mm}header b{font-size:9pt}small{font-size:6pt}.big{font-size:15pt;line-height:1.2}.fit{font-size:20pt}.name strong{font-size:9.5pt}.q{padding:0}.q svg{width:15mm;height:15mm;margin:2.4mm auto .8mm}.q strong{font-size:7.5pt;display:block;margin-top:-.8mm}`}</style>${index}${items.map(i => `<div class=sheet>${`<div class=half>${card(i)}</div>`.repeat(copies)}</div>`).join('')}`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent(html); await p.evaluate(() => document.fonts.ready);
  const small = await p.evaluate(big => [...new Set([...document.querySelectorAll('.fit')].map(f => { const t = f.firstChild; let s = big ? 34 : 20; while (s > 9 && (t.scrollWidth > f.clientWidth || t.offsetHeight > f.clientHeight)) f.style.fontSize = --s + 'pt'; return s <= (big ? 16 : 10) || t.scrollWidth > f.clientWidth ? t.textContent + ' ' + s : ''; }).filter(Boolean))], big);
  const over = await p.evaluate(() => [...document.querySelectorAll('section,section *:not(svg):not(svg *)')].filter(e => e.scrollWidth > e.clientWidth + 1 && e.clientWidth || e.scrollHeight > e.clientHeight + 2 && e.clientHeight && !e.closest('.fit') && !e.matches('b,strong,small')).map(e => e.className + ' ' + e.textContent.slice(0, 50)));
  if (over.length) console.log('DOES NOT FIT', [...new Set(over)].slice(0, 9));
  if (small.length) console.log('small names:', small);
  await p.pdf({ path: out, preferCSSPageSize: true }); await b.close(); console.log(items.length, 'items,', items.filter(i => perLot(i.sku)).length, 'with quantity, index pages', pages);
  console.log(items.filter(i => perLot(i.sku)).map(i => i.sku.slice(9) + '=' + perLot(i.sku)).join(' '));
})();
