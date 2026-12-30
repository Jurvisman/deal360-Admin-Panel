import { KNOWN_SORTS, savedSort, saveSort, sortLeads, UNKNOWN_SORTS } from './crmSort';

const LEADS = [
  { phone: '1', shopName: 'maa Hardware', status: 'DONE', nextFollowUpOn: '2026-12-01', lastCameAt: '2026-12-30T10:00:00' },
  { phone: '2', name: 'Anju', status: 'FOLLOW_UP', nextFollowUpOn: '2027-01-05', lastCameAt: '2026-12-29T10:00:00' },
  { phone: '3', status: 'NEW', lastCameAt: '2026-12-28T10:00:00' },
  { phone: '4', name: 'Zed', shopName: 'City Medical', status: 'NOT_INTERESTED', lastCameAt: null },
  { phone: '5', name: 'Bhavin', status: 'NEW', nextFollowUpOn: '2026-12-28', lastCameAt: '2026-12-27T10:00:00' },
];
const order = (sort) => sortLeads(LEADS, sort).map((lead) => lead.phone).join('');

test('every order puts people without a value last', () => {
  expect(order('lastCameAt:desc')).toBe('12354');
  expect(order('lastCameAt:asc')).toBe('53214');
  expect(order('nextFollowUpOn:asc')).toBe('52134'); // a finished lead has nobody to call
  expect(order('status:asc')).toBe('35214');
  expect(order('status:desc')).toBe('12354');
  expect(order('name:asc')).toBe('25413'); // the name that is shown, small or capital letters
  expect(order('name:desc')).toBe('14523');
  expect(order('')).toBe('12345');
});

test('the order is remembered for each list, and an old value is not used', () => {
  localStorage.clear();
  expect([savedSort(false), savedSort(true)]).toEqual([KNOWN_SORTS[0][0], UNKNOWN_SORTS[0][0]]);
  saveSort(false, 'name:asc');
  saveSort(true, 'lastCameAt:desc'); // not an order of this list
  expect([savedSort(false), savedSort(true)]).toEqual(['name:asc', '']);
  localStorage.clear();
});
