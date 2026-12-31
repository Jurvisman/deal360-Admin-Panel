// Reads a product list from WhatsApp text or from our Excel file, and finds the Deal360 category of each line.
import { readWorkbook } from './unknownLeadFile';

export const GST = ['0', '3', '5', '18', '40'];
export const MAX = 300;
export const norm = (text) => String(text || '').trim().toLowerCase().replace(/\s+/g, ' ');
const digits = (text) => text.replace(/[૦-૯]/g, (c) => c.charCodeAt(0) - 0x0AE6).replace(/[०-९]/g, (c) => c.charCodeAt(0) - 0x0966);
/** "₹1,250.50/-" is 1250.50; '' when there is no number. */
export const amount = (text) => digits(String(text ?? '')).replace(/,/g, '').match(/\d+(\.\d+)?/)?.[0] || '';

/** The stock a new line starts with, until somebody changes it. */
export const START_STOCK = '5';

let last = 0;
export const newLine = (values = {}) => {
  last += 1;
  return { key: `n${last}`, id: null, name: '', size: '', price: '', mrp: '', stock: START_STOCK, gst: '', unit: '', barcode: '', photo: '', description: '', categoryText: '', ask: false, place: null, marketplace: true, state: null, note: '', ...values };
};

/* ------------------------------ WhatsApp ------------------------------ */

// "[30/12/26, 10:11 AM] Sanjay: " and "30/12/2026, 10:11 - Sanjay: " stand before every message that is copied.
const SENDER = /^\u200e?\[?\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}:\d{2}(:\d{2})?\s*([ap]\.?m\.?)?\]?\s*(-\s*)?[^:]{1,40}:\s*/i;
const SKIP = /^\u200e?<?(media|image|photo|video|sticker) omitted>?$|^\u200e?(this message was deleted|messages and calls are)|^\+?[\d\s-]{10,}$|^https?:\S+$/i;
const NUM = '(\\d+(?:,\\d{2,3})*(?:\\.\\d+)?)';
const RUPEE = '(?:₹|rs\\.?)?';
const PRICE_BEFORE = new RegExp(`(?:₹|\\brs\\b\\.?|\\binr\\b|\\bprice\\b|\\brate\\b|\\bbhav\\b|ભાવ|કિંમત|@)\\s*[:=-]*\\s*${RUPEE}\\s*${NUM}(?:\\s*/-)?`, 'i');
const PRICE_AFTER = new RegExp(`${NUM}\\s*(?:/-|₹|\\brs\\b\\.?|\\brupees?\\b|રૂપિયા|રૂ\\.?)`, 'i');
const MRP = new RegExp(`\\(?\\bm\\.?r\\.?p\\b\\.?\\s*[:=-]*\\s*${RUPEE}\\s*${NUM}(?:\\s*/-)?\\)?`, 'i');
const STOCK = new RegExp(`\\b(?:stock|qty|quantity)\\b\\s*[:=-]*\\s*${NUM}`, 'i');
const SIZE = /^\s*(kgs?|kilo|gms?|g|grams?|mg|ltr|litres?|liters?|l|ml|pcs?|pieces?|packs?|pkt|packets?|box(es)?|doz(en)?|nos?|inch(es)?|cm|mm|m|mtr|meters?|ft|feet|x|w|watts?|v|volt|gb|tb|mah|%|"|years?|yrs?|months?|કિલો|ગ્રામ|લિટર|નંગ)(?![a-z])/i;
/** "Ask" in the place of the price: the buyer asks the shop. */
const ASK = /^(ask( for)?( the)?( price)?|(price )?on (request|asking)|puchho|puchhjo|પૂછો)$/i;
const ASK_AT_END = /[\s:=\-–—,.|(@]+(ask( for)?( the)?( price)?|price on (request|asking))\s*\)?\s*$/i;
const ONLY_NUMBERS = /^[\d.,\s₹/-]+$/;
const tidy = (text) => text.replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s*_~•·\-–—:,.|]+|[\s*_~\-–—:,.|=@/]+$/g, '').replace(/^\d{1,3}[.)]\s+/, '').trim();

/** The last number that is not a size: 140 in "Tea 250 g 140", but nothing in "Soap pack of 4". */
const plainPrice = (rest) => [...rest.matchAll(new RegExp(NUM, 'g'))].reverse().find((found) => {
  const before = rest.slice(0, found.index);
  const after = rest.slice(found.index + found[0].length);
  return tidy(before) && !SIZE.test(after) && !/^[\p{L}\d]/u.test(after) && /[\s:=\-–—,.|(]$/.test(before)
    && !/(pack|set|box|combo) of\s*$|\bx\s*$|\b(no|size|model|series)\.?\s*$/i.test(before);
});

const readLine = (text) => {
  let rest = text;
  const cut = (found) => { rest = `${rest.slice(0, found.index)} ${rest.slice(found.index + found[0].length)}`; return amount(found[1]); };
  const take = (pattern) => { const found = rest.match(pattern); return found ? cut(found) : ''; };
  const mrp = take(MRP);
  const stock = take(STOCK);
  let price = take(PRICE_BEFORE) || take(PRICE_AFTER);
  const ask = !price && ASK_AT_END.test(rest);
  if (ask) rest = rest.replace(ASK_AT_END, '');
  if (!price && !ask) {
    const found = plainPrice(rest);
    if (found) price = cut(found);
  }
  return { name: tidy(rest).slice(0, 150), price, mrp, stock, ask };
};

/** One product per line. A price that stands alone on the next line belongs to the name above it. */
export const readText = (text) => {
  const found = [];
  const rows = digits(String(text || '')).split(/\r?\n/).map((line) => line.replace(SENDER, '').replace(/[*_~]/g, '').trim()).filter((line) => line && !SKIP.test(line));
  rows.forEach((line) => {
    const one = ONLY_NUMBERS.test(line) ? { name: '', price: amount(line), mrp: '', stock: '' } : readLine(line);
    const above = found[found.length - 1];
    if (/\p{L}/u.test(one.name)) found.push(one);
    else if (above) {
      ['price', 'mrp', 'stock'].forEach((key) => { if (!above[key]) above[key] = one[key]; });
      above.ask = !above.price && (above.ask || ASK.test(line));
    }
  });
  return found.map(newLine);
};

/* ------------------------------ sizes ------------------------------ */

/** "Tea 250 g" is "Tea" and "250 g". */
const NAME_AND_SIZE = /^(.*[^\s,(–-])[\s,(–-]+(\d+(?:\.\d+)?\s*(?:kgs?|kilo|gms?|grams?|g|mg|ltr|litres?|liters?|ml|l|inch(?:es)?|cm|mm|mtr|meters?|m|ft|feet|watts?|w))\)?$/i;
/** The name in MPOS, where every size is an item of its own. */
export const itemName = (line) => [line.name, line.size].filter(Boolean).join(' ');
/** Lines with the same key are the sizes of one product. '' for a line without a size. */
export const groupOf = (line) => (line.size ? norm(line.name) : '');
/** How many products these lines make. */
export const countOf = (lines) => new Set(lines.map((line) => groupOf(line) || line.key)).size;

/** Lines that are the same but for the size at the end of the name become sizes of one product. A size alone stays in the name. */
export const splitSizes = (lines) => {
  const parts = new Map(lines.filter((line) => !line.size && !line.id).map((line) => [line.key, line.name.match(NAME_AND_SIZE)]).filter(([, found]) => found));
  const many = {};
  lines.forEach((line) => { const key = groupOf(line) || (parts.has(line.key) && norm(parts.get(line.key)[1])); if (key) many[key] = (many[key] || 0) + 1; });
  return lines.map((line) => { const found = parts.get(line.key); return found && many[norm(found[1])] > 1 ? { ...line, name: found[1], size: found[2] } : line; });
};

/** Sizes stand under each other. The first one has the name, the category and the photo for all of them. */
export const inGroups = (lines) => {
  const groups = new Map();
  lines.forEach((line) => { const key = groupOf(line); if (key) groups.set(key, [...(groups.get(key) || []), line]); });
  return lines.flatMap((line) => {
    const group = groups.get(groupOf(line));
    if (!group) return [line];
    if (group[0] !== line) return [];
    const photo = group.find((one) => one.photo)?.photo || '';
    const place = group.find((one) => one.place)?.place || null;
    const sizes = group.map((one) => norm(one.size));
    return group.map((one, i) => ({
      ...one, photo: one.photo || photo, place: one.place || place, follows: i > 0, goesOn: i < group.length - 1, ownPhoto: !!one.photo && one.photo !== photo,
      priced: group.some((other) => Number(other.price) > 0), twice: sizes.indexOf(sizes[i]) < i,
    }));
  });
};

/* ------------------------------ categories ------------------------------ */

/** The places a product can go to: a category without levels under it, or a sub category. */
export const leavesOf = (places) => {
  const parents = new Set(places.filter((p) => p.subCategoryId).map((p) => p.categoryId));
  return places.filter((p) => p.subCategoryId || !parents.has(p.categoryId));
};
export const placeKey = (place) => (place ? [place.mainCategoryId, place.categoryId, place.subCategoryId || ''].join('-') : '');
export const placeName = (place) => place.sub || place.category;
export const placePath = (place) => (place.sub ? [place.main, place.category] : [place.main]).join(' › ');
export const fullPath = (place) => [place.main, place.category, place.sub].filter(Boolean).join(' > ');

/** Only the categories of what the shop sells, or all when none of them fits. */
export const placesOf = (places, industry) => {
  const own = String(industry || '').split(/[,|]/).map(norm).filter(Boolean);
  const some = places.filter((p) => own.includes(norm(p.industry)));
  return some.length ? some : places;
};

/** { place } when it is sure, { choices } when the word is in more places, {} when it is not known. Never a guess. */
export const findPlace = (text, places, words = {}) => {
  const word = norm(text);
  if (!word) return {};
  if (words[word]) return { place: words[word] };
  const path = word.replace(/\s*[>›]\s*/g, ' > ');
  const exact = places.filter((p) => norm(fullPath(p)) === path);
  if (exact.length === 1) return { place: exact[0] };
  const named = places.filter((p) => norm(placeName(p)) === word || norm(fullPath(p)).endsWith(` > ${path}`));
  if (named.length === 1) return { place: named[0] };
  if (named.length) return { choices: named };
  const under = places.filter((p) => p.sub && norm(p.category) === word);
  return under.length ? { choices: under } : {};
};

/* ------------------------------ Excel ------------------------------ */

const COLUMNS = [
  ['name', 'Product name *', 30, /^(product|item)? ?name|^item/], ['size', 'Size', 11, /^size|^pack/], ['price', 'Price *', 11, /^price|^selling|^rate/], ['mrp', 'MRP', 11, /^mrp/], ['categoryText', 'Category', 40, /^category/],
  ['gst', 'GST %', 9, /^gst/], ['stock', 'Stock', 9, /^stock|^qty|^quantity/], ['unit', 'Unit', 9, /^unit/], ['barcode', 'Barcode', 17, /^barcode/], ['photo', 'Photo', 18, /^photo|^image/],
  ['marketplace', 'Marketplace', 13, /^marketplace|^online/], ['description', 'Description', 40, /^description|^details/],
];

/** The rows of the filled file. `photoName` is the name of the photo's file. */
export const readExcel = async (buffer) => {
  let sheets;
  try { sheets = await readWorkbook(buffer); } catch { throw new Error('This file could not be read. Use the Excel file (.xlsx) from "Download the Excel file".'); }
  const musts = COLUMNS.filter(([key]) => ['name', 'price'].includes(key));
  const headingAt = (rows) => rows.slice(0, 10).findIndex((row) => musts.every(([, , , test]) => row.some((cell) => test.test(norm(cell)))));
  const rows = sheets.find((sheet) => headingAt(sheet) >= 0);
  if (!rows) throw new Error('The columns "Product name" and "Price" are not in this file. Use the file from "Download the Excel file".');
  const at = headingAt(rows);
  const where = Object.fromEntries(COLUMNS.map(([key, , , test]) => [key, rows[at].findIndex((cell) => test.test(norm(cell)))]));
  const problems = [];
  const lines = rows.slice(at + 1).map((row) => {
    const get = (key) => (where[key] < 0 ? '' : String(row[where[key]] || '').trim());
    const name = get('name').slice(0, 150);
    const typed = amount(get('gst'));
    // Excel keeps a cell that is formatted as percent as 0.05
    const gst = typed && String(Number(typed) > 0 && Number(typed) < 1 ? Math.round(Number(typed) * 100) : Number(typed));
    if (name && gst && !GST.includes(gst)) problems.push(`${name}: GST ${gst}% is not possible`);
    return newLine({
      name, size: get('size').slice(0, 40), price: amount(get('price')), ask: ASK.test(get('price')), mrp: amount(get('mrp')), stock: amount(get('stock')) || START_STOCK, gst: GST.includes(gst) ? gst : '', unit: get('unit').slice(0, 20), barcode: get('barcode').replace(/\.0$/, '').slice(0, 50),
      categoryText: get('categoryText'), description: get('description').slice(0, 1000), marketplace: !/^(no|n|false|0|ના)$/i.test(get('marketplace')), photoName: get('photo'),
    });
  }).filter((line) => line.name);
  return { lines, problems };
};

/** "Rice.JPG" and "rice" are the same photo. */
export const photoName = (name) => norm(String(name || '').split(/[\\/]/).pop()).replace(/\.(jpe?g|png|webp|gif|heic)$/, '');

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const BARCODE = 8; // this column is text, so a long number stays as it is
const xml = (text) => String(text).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const letter = (i) => String.fromCharCode(65 + i);
const cellXml = (value, i, r) => (value ? `<c r="${letter(i)}${r + 1}" t="inlineStr"${r === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${xml(value)}</t></is></c>` : '');
const sheetXml = (rows, widths, checks = '') => {
  const view = checks ? ' tabSelected="1"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView>' : '/>';
  const cols = widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"${checks && i === BARCODE ? ' style="2"' : ''}/>`).join('');
  const body = rows.map((row, r) => `<row r="${r + 1}">${row.map((value, i) => cellXml(value, i, r)).join('')}</row>`).join('');
  return `${HEAD}<worksheet ${MAIN}><sheetViews><sheetView workbookViewId="0"${view}</sheetViews><cols>${cols}</cols><sheetData>${body}</sheetData>${checks}</worksheet>`;
};

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c % 2 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crcOf = (bytes) => { let c = 0xFFFFFFFF; bytes.forEach((byte) => { c = CRC[(c ^ byte) & 255] ^ (c >>> 8); }); return (c ^ 0xFFFFFFFF) >>> 0; };
const header = (sign, size) => { const view = new DataView(new ArrayBuffer(size)); view.setUint32(0, sign, true); return view; };
const bytesOf = (view) => new Uint8Array(view.buffer);
/** An .xlsx is a zip. The files are put in as they are, without making them smaller. */
const zip = (files) => {
  const parts = [];
  const index = [];
  let at = 0;
  Object.entries(files).forEach(([name, text]) => {
    const title = new TextEncoder().encode(name);
    const body = new TextEncoder().encode(text);
    const sum = crcOf(body);
    const local = header(0x04034b50, 30);
    const entry = header(0x02014b50, 46);
    [[local, 4], [entry, 6]].forEach(([view, from]) => {
      view.setUint16(from, 20, true); view.setUint16(from + 8, 0x21, true); view.setUint32(from + 10, sum, true);
      view.setUint32(from + 14, body.length, true); view.setUint32(from + 18, body.length, true); view.setUint16(from + 22, title.length, true);
    });
    entry.setUint16(4, 20, true);
    entry.setUint32(42, at, true);
    parts.push(bytesOf(local), title, body);
    index.push(bytesOf(entry), title);
    at += 30 + title.length + body.length;
  });
  const size = index.reduce((sum, part) => sum + part.length, 0);
  const end = header(0x06054b50, 22);
  const many = Object.keys(files).length;
  end.setUint16(8, many, true); end.setUint16(10, many, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  const out = new Uint8Array(at + size + 22);
  let to = 0;
  [...parts, ...index, bytesOf(end)].forEach((part) => { out.set(part, to); to += part.length; });
  return out;
};

const GUIDE = [
  ['Column', 'What to write'], ['Product name *', 'A must. Example: Basmati Rice 1 kg'], ['Size', 'When it comes in more than one: 100 ml, 500 ml, 5 L. One line for each size, with the same product name'], ['Price *', 'A must. Only the number, with GST in it. Example: 120. No fixed price? Write Ask, then the buyer asks for the price'], ['MRP', 'Empty = same as the price'],
  ['Category', 'Choose from the list. If it is not there, write the word you use'], ['GST %', '0, 3, 5, 18 or 40'], ['Stock', `How many you have now. Empty = ${START_STOCK}`], ['Unit', 'pcs, kg, L, box. Empty = pcs'],
  ['Barcode', 'The number on the packet, if there is one'], ['Photo', 'Name of the photo file, like rice.jpg. Send the photos together with this file'],
  ['Marketplace', 'Yes = buyers on Deal360 see it. No = only in MPOS. Empty = Yes'], ['Description', 'One line about the product, if you want'],
];

/** The empty Excel file for the shop, with our categories in a drop-down. */
export const excelFile = (places) => {
  const paths = [...new Set(places.map(fullPath))].sort((a, b) => a.localeCompare(b));
  const list = (cells, formula, strict) => `<dataValidation type="list" allowBlank="1"${strict ? ' showErrorMessage="1"' : ''} sqref="${cells}"><formula1>${formula}</formula1></dataValidation>`;
  const checks = [
    paths.length ? list('E2:E1001', `Categories!$A$2:$A$${paths.length + 1}`, false) : '', list('F2:F1001', `"${GST.join(',')}"`, true), list('K2:K1001', '"Yes,No"', true),
    '<dataValidation type="decimal" operator="greaterThan" allowBlank="1" showErrorMessage="1" error="Write only the number, like 120" sqref="D2:D1001"><formula1>0</formula1></dataValidation>',
    '<dataValidation type="custom" allowBlank="1" showErrorMessage="1" error="Write only the number, like 120, or Ask" sqref="C2:C1001"><formula1>IF(ISNUMBER(C2),C2&gt;0,LOWER(LEFT(C2,3))="ask")</formula1></dataValidation>',
  ].filter(Boolean);
  const sheets = [
    ['Products', sheetXml([COLUMNS.map((c) => c[1])], COLUMNS.map((c) => c[2]), `<dataValidations count="${checks.length}">${checks.join('')}</dataValidations>`)],
    ['How to fill', sheetXml(GUIDE, [20, 90])],
    ['Categories', sheetXml([['Categories'], ...paths.map((path) => [path])], [70])],
  ];
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const files = {
    '[Content_Types].xml': `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${type}.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${HEAD}<workbook ${MAIN} xmlns:r="${REL}"><sheets>${sheets.map(([name], i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId9" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${HEAD}<styleSheet ${MAIN}><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FF5B2EDB"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFECE7FF"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`,
  };
  sheets.forEach(([, body], i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = body; });
  return zip(files);
};

/* ------------------------------ lines ------------------------------ */

/** First in what the shop sells, then everywhere. From elsewhere only a full path is sure, a single word has to be chosen. */
export const findAnywhere = (text, places, all, words) => {
  const own = findPlace(text, places, words);
  if (own.place || own.choices) return own;
  const other = findPlace(text, all);
  return other.place && !/[>›]/.test(text) ? { choices: [other.place] } : other;
};

/** What stops a line, by the box it belongs to. */
export const wrongIn = (line, gst) => {
  const wrong = {};
  if (!line.name.trim()) wrong.name = 'Name is missing';
  if (line.twice) wrong.size = 'This size is there twice';
  if (line.ask) return line.gst || gst ? wrong : { ...wrong, gst: 'Choose' };
  if (!(Number(line.price) > 0)) wrong.price = 'Price is missing';
  else if (Number(line.mrp) > 0 && Number(line.mrp) < Number(line.price)) wrong.mrp = 'Less than the price';
  if (!line.gst && !gst) wrong.gst = 'Choose';
  return wrong;
};
/** What the Marketplace still needs. The line goes to MPOS without it. */
export const marketNeeds = (line) => (line.marketplace ? [!line.place && 'category', !line.photo && 'photo'].filter(Boolean) : []);

const number = (text) => (text === '' ? null : Number(text));
export const toServer = (line, gst) => ({
  id: line.id, name: line.name.trim(), size: line.size.trim() || null, askPrice: !!line.ask, price: line.ask ? null : number(line.price), mrp: line.ask ? null : number(line.mrp), gstRate: number(line.gst || gst || ''), stock: number(line.stock), unit: line.unit, barcode: line.barcode, photo: line.photo, description: line.description,
  categoryText: line.categoryText, mainCategoryId: line.place?.mainCategoryId || null, categoryId: line.place?.categoryId || null, subCategoryId: line.place?.subCategoryId || null, marketplace: line.marketplace,
});
const plain = (value) => (value === null || value === undefined ? '' : String(Number(value)));
export const fromServer = (row, places) => newLine({
  key: `s${row.id}`, id: row.id, name: row.name, size: row.size || '', ask: !!row.askPrice, price: plain(row.price), mrp: plain(row.mrp), stock: plain(row.stock), gst: plain(row.gstRate), unit: row.unit || '', barcode: row.barcode || '', photo: row.photo || '', description: row.description || '',
  categoryText: row.categoryText || '', place: (row.categoryId && places.find((p) => placeKey(p) === placeKey(row))) || null, marketplace: row.marketplace !== false, state: row.state, note: row.note || '',
});
