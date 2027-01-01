import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import * as api from '../services/adminApi';
import PeoplePage, { seenText, toCsv } from './PeoplePage';

jest.mock('../services/adminApi');
const ALL = ['ADMIN_BUSINESS_READ', 'ADMIN_USERS_READ', 'ADMIN_BUSINESS_APPROVE', 'ADMIN_USERS_UPDATE', 'ADMIN_USERS_DELETE', 'ADMIN_BUSINESS_CREATE'];
const shop = (userId, stage, more) => ({ userId, phone: `980000000${userId}`, name: `Owner ${userId}`, shopName: `Shop ${userId}`, city: 'Surat', stage, text: `Text ${stage}`, ...more });
const businesses = [shop(1, 'KYC', { toCheck: true }), shop(2, 'PRODUCT'), shop(3, 'RUNNING', { plan: 'Pro', paidPlan: true, blocked: true })];
const users = [
  { userId: 7, phone: '9800000007', name: 'Kiran', doing: 'CART', orders: 0, cartItems: 2, cartValue: 350 },
  { userId: 8, phone: '9800000008', name: '', doing: 'LOOKING', orders: 0 },
];
const open = async (tab, { path = '/', codes = ALL, canSee = () => true } = {}) => {
  render(<MemoryRouter initialEntries={[path]}><PeoplePage tab={tab} token="t" canSee={canSee} allowedActions={new Set(codes)} /></MemoryRouter>);
  await act(async () => {});
};

beforeEach(() => {
  window.innerWidth = 1440;
  api.fetchPeople.mockImplementation((_, kind) => Promise.resolve({ data: kind === 'users' ? users : businesses }));
  api.fetchCrmLeads.mockResolvedValue({ data: [{ phone: '9800000001', visits: [{ source: 'APP', at: '2026-12-20T10:00:00' }, { source: 'META', at: '2026-12-10T10:00:00' }] }] });
});

test('both tabs show how many there are, and a filter shows exactly the counted shops', async () => {
  await open('business');
  const tabs = within(screen.getByRole('navigation', { name: 'People' }));
  expect(tabs.getByRole('link', { name: 'Business 3' })).toHaveAttribute('aria-current', 'page');
  expect(tabs.getByRole('link', { name: 'Users 2' })).toHaveAttribute('href', '/admin/users');
  expect(screen.getByText('Meta ads')).toBeInTheDocument(); // the first visit, not the last
  fireEvent.click(screen.getByRole('button', { name: /No product$/ }));
  expect(screen.getByText('Shop 2')).toBeInTheDocument();
  expect(screen.queryByText('Shop 1')).toBeNull();
});

test('the KYC link of the Today page opens only the shops to check', async () => {
  await open('business', { path: '/?show=check' });
  expect(screen.getByText('Shop 1')).toBeInTheDocument();
  expect(screen.queryByText('Shop 2')).toBeNull();
});

test('staff see only what they are allowed to', async () => {
  await open('users', { codes: ['ADMIN_USERS_READ'], canSee: (path) => path === '/admin/users' });
  expect(screen.queryByRole('link', { name: /Business/ })).toBeNull();
  expect(api.fetchPeople).toHaveBeenCalledTimes(1);
  expect(api.fetchCrmLeads).not.toHaveBeenCalled();
  expect(screen.getByText('2 items, ₹350')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Add user' })).toBeNull();
});

test('block asks first and sends only the changed field', async () => {
  api.updateUser.mockResolvedValue({});
  await open('users');
  const row = screen.getByText('Kiran').closest('tr');
  fireEvent.click(within(row).getByRole('button'));
  fireEvent.click(screen.getByText('Block'));
  expect(api.updateUser).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Block' }));
  await waitFor(() => expect(api.updateUser).toHaveBeenCalledWith('t', 7, { active: 0 }));
  await waitFor(() => expect(screen.getByText('Kiran is blocked.')).toBeInTheDocument());
});

test('an error of one list does not hide the other', async () => {
  api.fetchPeople.mockImplementation((_, kind) => (kind === 'users' ? Promise.resolve({ data: users }) : Promise.reject(new Error('No connection'))));
  await open('business');
  expect(screen.getByRole('alert')).toHaveTextContent('No connection');
  expect(screen.getByRole('link', { name: 'Users 2' })).toBeInTheDocument();
});

test('dates are easy to read, and a name cannot become a formula in Excel', () => {
  const now = new Date(2026, 11, 28, 1, 0);
  expect(seenText('2026-12-27T23:00:00', now)).toBe('Yesterday');
  expect(seenText('2026-12-25T23:00:00', now)).toBe('3 days ago');
  expect(seenText(null, now)).toBe('Never');
  expect(toCsv([{ ...users[0], name: '=1+1' }], true)).toContain('"\'=1+1"');
});

test('settings of the chosen shops are changed together, and it says which were not', async () => {
  api.saveManyShopSettings.mockResolvedValue({ data: { done: 1, failed: [{ id: 9, name: 'Maa Hardware', reason: 'Missing: opening hours' }] } });
  await open('business', { codes: [...ALL, 'ADMIN_BUSINESS_KYC_UPDATE'] });
  expect(screen.queryByRole('button', { name: /^Change settings/ })).toBeNull();
  fireEvent.click(screen.getByLabelText('Choose all on this page'));
  fireEvent.click(screen.getByRole('button', { name: /^Change settings of/ }));
  const save = screen.getByRole('button', { name: /^Change \d+ shops$/ });
  expect(save).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Online orders'), { target: { value: 'on' } });
  fireEvent.change(screen.getByLabelText('Returns'), { target: { value: '0' } });
  await act(async () => { fireEvent.click(save); });
  const [, ids, change] = api.saveManyShopSettings.mock.calls[0];
  expect(ids.length).toBeGreaterThan(1);
  expect(change).toEqual({ acceptOrders: true, returnDays: 0 });
  expect(screen.getByText('1 shop saved.')).toBeInTheDocument();
  expect(screen.getByText('Missing: opening hours')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Open' })).toHaveAttribute('href', '/admin/businesses/9?tab=settings');
});

test('a shop shows its photo, and its letters when the photo does not open', async () => {
  api.fetchPeople.mockResolvedValue({ data: [{ ...businesses[0], image: 'https://x/logo.jpg' }] });
  await open('business');
  const photo = document.querySelector('.pp-who img');
  expect(photo).toHaveAttribute('src', 'https://x/logo.jpg');
  fireEvent.error(photo);
  expect(document.querySelector('.pp-who img')).toBeNull();
  expect(screen.getByText('S1')).toBeInTheDocument();
});
