// QR squares for the Excel cards: node card_bits.js sm_data.json lots.json MODULES_DIR [settings.json] > cards.json   With settings.json (end lacquers): Food Can, else General Can   (21 x 21, code text only)
const [, , data, list, mods, settings] = process.argv, fs = require('fs'), qr = require(mods + '/qrcode-generator'), lots = JSON.parse(fs.readFileSync(list));
const ends = settings && JSON.parse(fs.readFileSync(settings)).ends, word = { C: 'Clear', G: 'Gold', Printed: 'Printed' };
const lacquer = s => s ? s.split('/').map(x => word[x]).join(' / ') + (s.endsWith('G') ? ' (Epoxy Phenolic)' : '') : '';
const food = i => {                                // the same words as food_cards.js; the plant writes END for EVP ends
  const [, dia, high, a, b, no, kind] = i.description.match(/^(\d+) x (\d+) (\w+)\/(\w) Can with (\d+) ?(\w+)$/), end = no + (kind === 'EVP' ? 'END' : kind);
  return { name: `${dia} x ${high} ${a}/${b} Can with ${end}`, size: `${dia} x ${high}`, qty: i.pack_size, big: true, parts: [dia + ' x', high, end, lacquer(`${a}/${b}`), lacquer(ends[no + kind])] };
};
const items = JSON.parse(fs.readFileSync(data)).items.filter(i => i.category === (ends ? 'Food Can' : 'General Can')).sort((a, b) => a.customer.localeCompare(b.customer) || a.sku.localeCompare(b.sku));
console.log(JSON.stringify(items.map(i => { const q = qr(1, 'M'); q.addData(i.sku, 'Alphanumeric'); q.make(); let bits = ''; for (let r = 0; r < 21; r++) for (let c = 0; c < 21; c++) bits += +q.isDark(r, c); return { sku: i.sku, name: i.description, size: i.type_size, customer: i.customer, qty: lots[i.sku]?.lot, big: lots[i.sku]?.big, bits, ...(ends ? food(i) : {}) }; })));
