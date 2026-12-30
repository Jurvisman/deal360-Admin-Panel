import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminDashboardPage, { callList, leadSources, newPeople, planSlices, workList } from './AdminDashboardPage';
import { compare, leadDays } from './TodayOverview';
import { fetchToday, fetchTodayNumbers, getDashboardOverview, saveMerchantCall, undoMerchantCall } from '../services/adminApi';

jest.mock('../services/adminApi', () => ({ fetchCrmLeads: jest.fn(), fetchNoWhatsApp: jest.fn(), fetchToday: jest.fn(), fetchTodayNumbers: jest.fn(), getDashboardOverview: jest.fn(), saveMerchantCall: jest.fn(), undoMerchantCall: jest.fn(), updateCrmLead: jest.fn(), importMetaLeads: jest.fn() }));

const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA');

test('late calls come first, then new people; paid, finished and later ones are left out', () => {
  const { due, fresh, all } = callList([
    { phone: 'new-old', status: 'NEW', lastCameAt: '2026-12-01' },
    { phone: 'today', status: 'FOLLOW_UP', nextFollowUpOn: day(0) },
    { phone: 'new', status: 'NEW', lastCameAt: '2026-12-20' },
    { phone: 'late', status: 'CALLED', nextFollowUpOn: day(-2) },
    { phone: 'paid', status: 'NEW', paid: true },
    { phone: 'done', status: 'DONE', nextFollowUpOn: day(-2) },
    { phone: 'later', status: 'NEW', nextFollowUpOn: day(3) },
    { phone: 'no', status: 'NOT_INTERESTED' },
    { phone: 'missed', status: 'NO_ANSWER' },
    { phone: 'missed-later', status: 'NO_ANSWER', nextFollowUpOn: day(1) },
  ]);
  expect(due.map((lead) => lead.phone)).toEqual(['late', 'today', 'missed']);
  expect(fresh.map((lead) => lead.phone)).toEqual(['new', 'new-old']);
  expect(all).toHaveLength(5);
});

test('a merchant is called once, even when the same number is also a lead', () => {
  const list = workList(
    [{ userId: 1, phone: '1', kind: 'KYC' }, { userId: 2, phone: '2', kind: 'PAYMENT' }],
    [{ phone: '1', status: 'NEW', visits: [] }, { phone: '3', status: 'NEW', visits: [] }, { phone: '4', status: 'CALLED', nextFollowUpOn: day(0), visits: [] }],
  );
  expect(list.all.map((person) => person.phone)).toEqual(['2', '4', '1', '3']);
  expect(list.fresh).toHaveLength(1);
});

test('new people are counted once, on the first day they came', () => {
  const visit = (source, n) => ({ source, at: `${day(n)}T10:00:00` });
  const points = newPeople([
    { visits: [visit('WEBSITE', 0), visit('META', -2)] },
    { visits: [visit('APP', 0), visit('LIST', -5)] },
    { visits: [visit('META', -40)] },
  ]);
  expect(points).toHaveLength(14);
  expect(points[11].values).toEqual([1, 0, 0, 0]);
  expect(points[13].values).toEqual([0, 0, 1, 0]);
  expect(points.flatMap((point) => point.values).reduce((a, b) => a + b)).toBe(2);
});

test('a call to a merchant is saved, leaves the list and can be undone', async () => {
  getDashboardOverview.mockResolvedValue({ data: {} });
  fetchToday.mockResolvedValue({ data: { merchants: [{ userId: 7, phone: '9800000007', shopName: 'Radhe Fashion', kind: 'PAYMENT', text: 'Payment of ₹1,499 was not finished yesterday' }], calledToday: 0, kycToCheck: 2, steps: { signedUp: 3 } } });
  fetchTodayNumbers.mockRejectedValue(new Error('404'));
  saveMerchantCall.mockResolvedValue({});
  undoMerchantCall.mockResolvedValue({});
  render(<MemoryRouter><AdminDashboardPage token="t" canSee={(path) => path === '/admin/businesses'} canCallMerchants /></MemoryRouter>);
  expect(await screen.findByRole('button', { name: '1 to call' })).toBeTruthy();
  expect(screen.getByRole('link', { name: /KYC to check/ })).toBeTruthy();
  expect(decodeURIComponent(screen.getByRole('link', { name: 'WhatsApp Radhe Fashion' }).href)).toContain('પેમેન્ટ');
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Not received' })); });
  expect(saveMerchantCall).toHaveBeenCalledWith('t', 7, false);
  expect(screen.getByRole('button', { name: '0 to call' })).toBeTruthy();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Undo' })); });
  expect(undoMerchantCall).toHaveBeenCalledWith('t', 7);
  expect(screen.getByRole('button', { name: '1 to call' })).toBeTruthy();
});

test('this month is compared with the same days of last month', () => {
  const values = [...Array(30).fill(1), 5, 5, 5]; // November, then 1 to 3 December
  expect(compare(values, '2026-11-01', '2026-12-03')).toMatchObject({ month: 15, before: 3, today: 5, date: 3 });
  // 31 March against February, which has 28 days
  expect(compare([...Array(28).fill(1), ...Array(31).fill(2)], '2026-02-01', '2026-03-31')).toMatchObject({ month: 62, before: 28 });
  // January against December of the year before
  expect(compare([...Array(31).fill(1), 4], '2026-12-01', '2027-01-01')).toMatchObject({ month: 4, before: 1 });
});

test('leads are put on the first day they came', () => {
  const values = leadDays([{ visits: [{ source: 'APP', at: '2026-12-02T09:00:00' }, { source: 'META', at: '2026-11-30T23:00:00' }] }, { visits: [{ source: 'LIST', at: '2026-12-01T09:00:00' }] }], '2026-11-01', '2026-12-02');
  expect(values).toHaveLength(32);
  expect(values[29]).toBe(1);
  expect(values.reduce((a, b) => a + b)).toBe(1);
});

test('a lead counts once, at the first place it came from, and small plans share one slice', () => {
  const { sources, places } = leadSources([
    { visits: [{ source: 'APP', what: 'Partner form', at: '2026-12-02T09:00:00' }, { source: 'META', what: 'Facebook ad', at: '2026-12-01T09:00:00' }] },
    { visits: [{ source: 'WEBSITE', what: 'Top 20', at: '2026-12-01T09:00:00' }] },
    { visits: [{ source: 'LIST', what: 'Excel', at: '2026-12-01T09:00:00' }] },
  ]);
  expect(sources.map((slice) => slice.value)).toEqual([1, 1, 0, 0]);
  expect(places).toEqual([{ label: 'Facebook ad', value: 1 }, { label: 'Top 20', value: 1 }]);
  const plans = planSlices([9, 8, 7, 6, 2, 1].map((value, i) => ({ name: `Plan ${i}`, value })));
  expect(plans).toHaveLength(5);
  expect(plans[4]).toMatchObject({ name: 'Other plans', value: 3 });
});
