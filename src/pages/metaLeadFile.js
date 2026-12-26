// Reads the lead file downloaded from Meta (Ads Manager, the instant form, or Leads Centre).
// The files differ: comma or tab, UTF-8 or UTF-16, and other column names. So columns are found by what they are called.

const NOT_ANSWERS = /^(id|lead_?id|leads?_cent(?:er|re)_id|created|created_?time|date|time|ad_?id|ad_?name|ad|ad_?set_?id|ad_?set_?name|campaign_?id|campaign_?name|campaign|form_?id|form_?name|form|is_?organic|platform|lead_?status|status|stage|source|channel|owner|assigned_?to|labels?|email|e_?mail|secondary_?phone_?number|whatsapp_?number|read|notes?|inbox_?url)$/;

const key = (header) => header.trim().toLowerCase().replace(/[\s-]+/g, '_');

export const decodeFile = (buffer) => {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(buffer);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(buffer);
  return new TextDecoder('utf-8').decode(buffer);
};

export const parseTable = (text) => {
  const src = text.replace(/^\uFEFF/, '');
  const firstLine = src.split(/\r?\n/, 1)[0];
  const separator = ['\t', ';', ','].reduce((best, s) => (firstLine.split(s).length > firstLine.split(best).length ? s : best), ',');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i += 1; } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === separator) { row.push(cell); cell = ''; } else if (c === '\n') {
      rows.push([...row, cell]);
      row = [];
      cell = '';
    } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((v) => v.trim()));
};

/** The 10-digit Indian mobile number in a cell such as "p:+919876543210", or ''. */
export const indianMobile = (value) => {
  const text = String(value || '').trim().replace(/^p:/i, '');
  if (!/^['+\d\s()-]+$/.test(text)) return '';
  const digits = text.replace(/\D/g, '').replace(/^0+/, '');
  const phone = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(phone) ? phone : '';
};

const pad = (n) => String(n).padStart(2, '0');
const local = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

/** The time in India as 2026-12-25T18:33:12, or '' when it cannot be read. */
export const indiaTime = (value, now = new Date()) => {
  const text = String(value || '').trim();
  if (/^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:?\d\d)$/.test(text)) {
    const date = new Date(text.replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));
    return Number.isNaN(date.getTime()) ? '' : new Date(date.getTime() + 330 * 60000).toISOString().slice(0, 19);
  }
  const m = text.match(/^(\d{1,4})[/-](\d{1,2})[/-](\d{1,4})(?:[,\sT]+(\d{1,2}):(\d\d)(?::(\d\d))?\s*([ap])?\.?m?\.?)?$/i);
  if (!m) return '';
  const [, a, b, c, h = '0', min = '0', s = '0', half] = m;
  let hour = Number(h);
  if (half) hour = (hour % 12) + (half.toLowerCase() === 'p' ? 12 : 0);
  const make = (y, month, day) => {
    const date = new Date(Number(y), month - 1, day, hour, Number(min), Number(s));
    // One day of room, because Meta's file can be in another time zone.
    return date.getMonth() === month - 1 && date.getDate() === Number(day) && date.getTime() < now.getTime() + 86400000 ? date : null;
  };
  // 12/25/2026 and 25/12/2026 both occur. A lead is never from the future, which settles most unclear dates.
  const date = a.length === 4 ? make(a, Number(b), c) : make(c, Number(a), b) || make(c, Number(b), a);
  return date ? local(date) : '';
};

/** True for the ad report from Ads Manager (spend, reach, clicks). It has no names or numbers in it. */
export const isAdReport = (text) => {
  const [headers = []] = parseTable(text);
  return headers.some((h) => /^(amount_spent|reporting_starts|impressions)/.test(key(h)));
};

/** The answers without Meta's own id, which older uploads saved with them. */
export const cleanAnswers = (answers) => String(answers || '').split('\n').filter((line) => line.trim() && !/^leads? cent(er|re) id:/i.test(line)).join('\n');

/** Only what the person answered, without the question: for small screens. */
export const shortAnswers = (answers) => cleanAnswers(answers).split('\n').filter(Boolean).map((line) => line.replace(/^(.*\?\s*:|[^:]*:)\s*/, '') || line).join(' · ');

/** Turns the text of the file into rows for the server. A row without a mobile number has phone ''. */
export const readLeads = (text) => {
  const [headers = [], ...rows] = parseTable(text);
  const keys = headers.map(key);
  const find = (test) => keys.map((k, i) => (test.test(k) ? i : -1)).filter((i) => i >= 0);
  const phoneCols = find(/phone|mobile|whatsapp|ફોન|મોબાઇલ/);
  const nameCols = find(/^(full_?name|name|your_name|પૂરું_નામ|નામ)$/);
  const firstCols = find(/^(first_?name|last_?name)$/);
  const formCols = find(/^(form_?name|form)$/);
  const adCols = find(/^(ad_?name|ad)$/);
  const timeCols = find(/^(created_?time|created|date|time)$/);

  return rows.map((row) => {
    const cell = (i) => (row[i] || '').trim();
    const first = (cols) => cols.map(cell).find(Boolean) || '';
    let phoneCol = phoneCols.find((i) => indianMobile(cell(i)));
    if (phoneCol === undefined && !phoneCols.length) phoneCol = row.findIndex((v) => indianMobile(v));
    const used = [...phoneCols, phoneCol, ...nameCols, ...firstCols];
    const answers = headers
      .map((h, i) => (cell(i) && !used.includes(i) && !NOT_ANSWERS.test(keys[i]) ? `${h.trim().replace(/_/g, ' ')}: ${cell(i).replace(/_/g, ' ')}` : ''))
      .filter(Boolean);
    return {
      phone: indianMobile(cell(phoneCol)),
      name: first(nameCols) || firstCols.map(cell).filter(Boolean).join(' '),
      formName: first(formCols),
      adName: first(adCols),
      answers: answers.join('\n'),
      receivedAt: indiaTime(first(timeCols)),
    };
  });
};
