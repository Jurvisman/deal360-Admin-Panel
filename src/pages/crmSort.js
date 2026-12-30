// The order of the CRM list. A value is "column:direction", so the column headers show the same order.
import { STATUSES } from './leadParts';

const CLOSED = ['DONE', 'NOT_INTERESTED'];
const STEPS = Object.keys(STATUSES);
const COMMON = [
  ['nextFollowUpOn:asc', 'Follow-up date first'],
  ['status:asc', 'Status: New first'],
  ['status:desc', 'Status: Done first'],
  ['name:asc', 'Name: A to Z'],
  ['name:desc', 'Name: Z to A'],
];
// The first one is used until something is chosen.
export const KNOWN_SORTS = [['lastCameAt:desc', 'Newest first'], ['lastCameAt:asc', 'Oldest first'], ...COMMON];
export const UNKNOWN_SORTS = [['', 'Same as Excel'], ...COMMON, ['whatsappAt:desc', 'WhatsApp opened last']];

const VALUES = {
  lastCameAt: (lead) => lead.lastCameAt,
  whatsappAt: (lead) => lead.whatsappAt,
  nextFollowUpOn: (lead) => (CLOSED.includes(lead.status) ? null : lead.nextFollowUpOn), // nobody to call any more
  status: (lead) => (lead.status === 'NOT_INTERESTED' ? null : String(STEPS.indexOf(lead.status))),
  name: (lead) => (lead.shopName || lead.name || '').trim(),
};

/** People without a value always come last. Equal ones stay in the order they came in. */
export const sortLeads = (leads, sort) => {
  const [key, direction] = sort.split(':');
  const value = VALUES[key];
  if (!value) return leads;
  const turn = direction === 'desc' ? -1 : 1;
  return leads.map((lead) => [value(lead), lead])
    .sort(([a], [b]) => (a && b ? turn * a.localeCompare(b, 'en', { sensitivity: 'base' }) : Number(!a) - Number(!b)))
    .map(([, lead]) => lead);
};

// Kept in this browser, so the list opens the same way next time.
const storageKey = (unknown) => `deal360_crm_sort_${unknown ? 'unknown' : 'known'}`;
export const savedSort = (unknown) => {
  const sorts = unknown ? UNKNOWN_SORTS : KNOWN_SORTS;
  let saved;
  try { saved = localStorage.getItem(storageKey(unknown)); } catch { /* no storage: the first order */ }
  return sorts.some(([value]) => value === saved) ? saved : sorts[0][0];
};
export const saveSort = (unknown, value) => {
  try { localStorage.setItem(storageKey(unknown), value); } catch { /* only not remembered */ }
};
