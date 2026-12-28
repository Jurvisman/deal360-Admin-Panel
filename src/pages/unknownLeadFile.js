// Reads a list of shops from Excel (.xlsx) or CSV. Every list has its own columns, so they are found by what they are called.
import { decodeFile, indianMobile, parseTable } from './metaLeadFile';

const tags = (node, name) => [...node.getElementsByTagNameNS('*', name)];

/** Unpacks one file of the zip that an .xlsx is. */
const inflate = async (bytes) => {
  const stream = new DecompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  writer.write(bytes).catch(() => {}); // a broken file is reported by the reader below
  writer.close().catch(() => {});
  const reader = stream.readable.getReader();
  const decoder = new TextDecoder();
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    text += decoder.decode(value, { stream: true });
  }
};

const unzip = async (buffer, wanted) => {
  const view = new DataView(buffer);
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error('not a zip');
  const files = {};
  let at = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i -= 1) {
    const nameLength = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameLength));
    if (wanted.test(name)) {
      const start = view.getUint32(at + 42, true);
      const from = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
      const bytes = new Uint8Array(buffer, from, view.getUint32(at + 20, true));
      files[name] = view.getUint16(at + 10, true) === 8 ? await inflate(bytes) : new TextDecoder().decode(bytes);
    }
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return files;
};

// "BC12" is column 54, counted from 0.
const columnOf = (ref) => [...ref.replace(/\d+$/, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const richText = (node) => tags(node, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');

/** All sheets of an .xlsx file, each a list of rows of text. */
export const readWorkbook = async (buffer) => {
  const files = await unzip(buffer, /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/);
  const parse = (xml) => new DOMParser().parseFromString(xml, 'application/xml');
  const shared = files['xl/sharedStrings.xml'] ? tags(parse(files['xl/sharedStrings.xml']), 'si').map(richText) : [];
  const names = Object.keys(files).filter((name) => /sheet\d+\.xml$/.test(name)).sort((a, b) => a.match(/\d+/)[0] - b.match(/\d+/)[0]);
  return names.map((name) => tags(parse(files[name]), 'row').map((row) => {
    const cells = [];
    tags(row, 'c').forEach((c) => {
      const type = c.getAttribute('t');
      const value = tags(c, 'v')[0]?.textContent || '';
      let text = value;
      if (type === 's') text = shared[value] || '';
      else if (type === 'inlineStr') text = richText(c);
      else if (!type && /e/i.test(value)) text = String(Number(value)); // Excel can save 9876543210 as 9.87654321E9
      const ref = c.getAttribute('r');
      cells[ref ? columnOf(ref) : cells.length] = text.trim();
    });
    return Array.from(cells, (v) => v || '');
  }).filter((row) => row.some(Boolean)));
};

const PHONE = /phone|mobile|whats_?app|contact|(^|_)mob(_|$)|number|ફોન|મોબાઇલ|નંબર/;
const SHOP = /shop|business|company|firm|store|party|agency|દુકાન|પેઢી/;
const NAME = /name|owner|person|proprietor|customer|નામ|માલિક/;
const CITY = /city|town|village|area|location|district|શહેર|ગામ|વિસ્તાર/;
const NOT_NAME = /type|category|address|gst|email|mail|id$|_no$/;
const SERIAL = /^(#|s_?r?_?no|serial(_no)?|sl_?no|no|id|ક્રમ)$/;
const key = (header) => header.trim().toLowerCase().replace(/[\s.\-/]+/g, '_').replace(/^_|_$/g, '');

// "079-26580000", "(0261) 2345678" and "+91 79 2658 0000" have 10 digits too, but WhatsApp does not work on a landline.
const LANDLINE = /^\(?0\d{2,4}[\s)-]|^079[2-6]|^\+?91[\s-]+79[\s-]/;

/** The first mobile number in a cell. A cell can have two: "98765 43210 / 91234 56789". */
const mobileIn = (value) => String(value || '').split(/[,;/|&\n]+/).map((part) => part.trim().replace(/\.0$/, '')).filter((part) => !LANDLINE.test(part)).map(indianMobile).find(Boolean) || '';

/** Turns one sheet into leads. Rows without a proper mobile number have phone ''. */
export const readSheet = (rows) => {
  // Lists often start with a title, so the headings are the first row that names a number column.
  const isHeading = (row) => row.some((v) => PHONE.test(key(v))) && !row.some(mobileIn);
  const at = rows.slice(0, 15).findIndex(isHeading);
  const headers = at < 0 ? [] : rows[at];
  const body = rows.slice(at + 1);
  const keys = headers.map(key);
  const find = (test) => keys.map((k, i) => (test(k) ? i : -1)).filter((i) => i >= 0);
  // A "GST number" or "Shop number" column is left out by itself: nothing in it is a mobile number.
  const phoneCols = find((k) => PHONE.test(k)).filter((i) => body.some((row) => mobileIn(row[i])));
  const free = (i) => !phoneCols.includes(i);
  const shopCols = find((k) => SHOP.test(k) && !NOT_NAME.test(k)).filter(free);
  const nameCols = find((k) => NAME.test(k) && !SHOP.test(k) && !NOT_NAME.test(k)).filter(free);
  const cityCols = find((k) => CITY.test(k) && !/code|pin/.test(k)).filter(free);

  return body.map((row) => {
    const first = (cols) => cols.map((i) => row[i]).find(Boolean) || '';
    const cols = phoneCols.length ? phoneCols : row.map((_, i) => i);
    const phoneCol = cols.find((i) => mobileIn(row[i]));
    const lead = { phone: phoneCol === undefined ? '' : mobileIn(row[phoneCol]), name: first(nameCols), shopName: first(shopCols), city: first(cityCols) };
    // Without headings the first words in the row are taken as the name.
    if (at < 0) lead.name = row.find((v, i) => i !== phoneCol && /\p{L}{2}/u.test(v)) || '';
    const used = Object.values(lead);
    lead.details = row.map((v, i) => (v && i !== phoneCol && !used.includes(v) && !SERIAL.test(keys[i] || '') ? `${headers[i] || 'Other'}: ${v}` : '')).filter(Boolean).join('\n');
    return lead;
  });
};

/** { leads, unreadable, repeated } from the file the person chose. */
export const readUnknownLeads = async (file) => {
  if (/\.xls$/i.test(file.name)) throw new Error('This is an old Excel file (.xls). Open it in Excel, choose Save As, pick "Excel Workbook (.xlsx)" and upload that.');
  let sheets;
  try {
    const buffer = await file.arrayBuffer();
    sheets = /\.xlsx$/i.test(file.name) ? await readWorkbook(buffer) : [parseTable(decodeFile(buffer)).map((row) => row.map((v) => v.trim()))];
  } catch {
    throw new Error('This file could not be opened. If it has a password, remove it. Or save it as CSV and upload that.');
  }
  const all = sheets.flatMap(readSheet);
  const good = all.filter((lead) => lead.phone);
  if (!good.length) throw new Error('No mobile number was found in this file.');
  const leads = [...new Map(good.map((lead) => [lead.phone, lead]).reverse()).values()].reverse();
  return { leads, unreadable: all.length - good.length, repeated: good.length - leads.length };
};
