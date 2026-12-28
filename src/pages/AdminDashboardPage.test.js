import { callList } from './AdminDashboardPage';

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
