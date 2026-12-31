// Opening hours are kept as one line of text, as the app writes it: "Mon - Sat 10:00 AM - 9:00 PM".
export const DELIVERY = [['NONE', 'No delivery'], ['OWN_DELIVERY_BOY', 'The shop delivers'], ['AUTOMATED_BORZO', 'Borzo delivers']];
export const RETURNS = [['0', 'No returns'], ['2', '2 days'], ['7', '7 days'], ['15', '15 days']]; // the choices of the app
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY = '\\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*';
const TIME = '(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)?';
const at = (text) => DAYS.findIndex((day) => day.toLowerCase() === text.toLowerCase());

/** "9", "30", "pm" as 21:30, the way a time box wants it. */
const clock = (hour, minute = '00', half) => {
  let h = Number(hour);
  if (half) h = (h % 12) + (half.toLowerCase() === 'pm' ? 12 : 0);
  return h > 23 || Number(minute) > 59 ? '' : `${String(h).padStart(2, '0')}:${minute}`;
};

/** { days: [0..6], open, close, always }. What cannot be read stays empty, so nobody saves a guess. */
export const readHours = (text) => {
  const empty = { days: [], open: '', close: '', always: false };
  if (!text || /closed|holiday|\boff\b/i.test(text)) return empty;
  const always = /24\s*hours/i.test(text);
  const time = text.match(new RegExp(`${TIME}\\s*(?:[-–—]|to)\\s*${TIME}`, 'i'));
  if (!always && !time) return empty;
  const days = new Set();
  [...text.matchAll(new RegExp(`${DAY}\\s*(?:[-–—]|to)\\s*${DAY}`, 'gi'))].forEach(([, first, last]) => {
    for (let i = at(first); ; i = (i + 1) % 7) { days.add(i); if (i === at(last)) break; }
  });
  [...text.matchAll(new RegExp(DAY, 'gi'))].forEach(([, day]) => days.add(at(day)));
  if (!days.size) DAYS.forEach((_, i) => days.add(i));
  const [, h1, m1, a1, h2, m2, a2] = always ? [] : time;
  return { days: [...days].sort(), always, open: always ? '' : clock(h1, m1, a1), close: always ? '' : clock(h2, m2, a2) };
};

const spoken = (time) => { const [h, m] = time.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

/** The line to save, or '' while something is not chosen. */
export const writeHours = ({ days, open, close, always }) => {
  if (!days.length || (!always && (!open || !close || open === close))) return '';
  const list = [...days].sort();
  const inRow = list.length > 2 && list[list.length - 1] - list[0] === list.length - 1;
  const when = inRow ? `${DAYS[list[0]]} - ${DAYS[list[list.length - 1]]}` : list.map((i) => DAYS[i]).join(', ');
  if (always) return list.length === 7 ? '24 Hours' : `${when}, 24 Hours`;
  return `${when} ${spoken(open)} - ${spoken(close)}`;
};

/** "23.02, 72.57" or a long Google Maps link as { lat, lng }, or null. */
export const readPlace = (text) => {
  const value = decodeURIComponent(String(text || '').replace(/%(?![0-9a-f]{2})/gi, ''));
  const found = value.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || value.match(/(-?\d{1,2}\.\d+)\s*,\s*\+?(-?\d{1,3}\.\d+)/);
  if (!found) return null;
  const [lat, lng] = [Number(found[1]), Number(found[2])];
  return lat > 6 && lat < 38 && lng > 68 && lng < 98 ? { lat, lng } : null; // India
};
