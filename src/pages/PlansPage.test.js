import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import * as api from '../services/adminApi';
import PlansPage, { changesOf } from './PlansPage';

jest.mock('../services/adminApi');

const ROWS = [
  { code: 'showPrices', name: 'Show prices on the website', kind: 'SWITCH', app: false, erp: null, locks: true },
  { code: 'priceMonth', name: 'Monthly', kind: 'PRICE', app: 199, erp: null, locks: true },
  { code: 'priceYear', name: 'Yearly', kind: 'PRICE', app: 1999, erp: 8999, locks: true },
  { code: 'priceOnce', name: 'One time', kind: 'PRICE', app: 5999, erp: 32999, locks: true },
  { code: 'priceUser', name: 'Each extra user', hint: 'For a year. By month it is a twelfth', kind: 'PRICE', app: 1000, erp: 1000, locks: true },
  { code: 'priceOutlet', name: 'Each extra outlet', kind: 'PRICE', app: 3000, erp: 3000, locks: true },
  { code: 'onSale', name: 'Can be bought in the app', kind: 'SWITCH', app: false, erp: null, locks: true },
  { code: 'products', name: 'Products shown online', kind: 'LIMIT', app: 50, erp: 50, locks: true },
  { code: 'outlets', name: 'Outlets', kind: 'LIMIT', app: 1, erp: 2, locks: true, allShops: true },
  { code: 'diva', name: 'Diva AI', kind: 'SWITCH', app: true, erp: true, locks: false },
  { code: 'tally', name: 'Tally export', kind: 'SWITCH', app: false, erp: true, locks: true, allShops: true },
];
const sheet = (more) => ({ version: 4, erpSent: true, appShops: 3, rows: ROWS, oldPlans: [{ id: 9, name: 'Gold', price: 499, onSale: true, shops: 1 }], ...more });
const CAN = new Set(['ADMIN_SUBSCRIPTION_PLANS_CREATE']);
const show = async (data = sheet(), can = CAN) => {
  api.getPlanSheet.mockResolvedValue({ data });
  render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><PlansPage token="t" allowedActions={can} /></MemoryRouter>);
  await screen.findByLabelText('Yearly, ERP');
};
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const publishButton = () => screen.getByRole('button', { name: 'Publish' });

beforeEach(() => {
  jest.resetAllMocks();
  sessionStorage.clear();
  api.getErpPlans.mockResolvedValue({ data: [{ code: 'pro', shops: 1 }] });
});

test('shows both plans, and no bar while nothing is changed', async () => {
  await show();
  expect(screen.getByLabelText('Yearly, ERP')).toHaveValue('8,999');
  expect(screen.queryByLabelText('Monthly, ERP')).toBeNull();
  expect(screen.getByText('3 shops have it')).toBeInTheDocument();
  expect(await screen.findByText('1 shop has it')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
});

test('the prices of an extra user and outlet can be changed, but not left empty', async () => {
  await show();
  type('Each extra user, ERP', '1200');
  expect(screen.getByLabelText('Each extra user, ERP')).toHaveValue('1,200');
  expect(screen.getByLabelText('Each extra user, Marketplace + MPOS')).toHaveValue('1,000');
  expect(publishButton()).toBeEnabled();
  type('Each extra outlet, ERP', '');
  expect(screen.getByText('Write a number')).toBeInTheDocument();
});

test('a change is shown, asked about and then sent with every line', async () => {
  await show();
  api.publishPlanSheet.mockResolvedValue({ message: 'Published', data: sheet({ version: 5, rows: ROWS.map((row) => (row.code === 'products' ? { ...row, app: 60 } : row)) }) });
  type('Products shown online, Marketplace + MPOS', '6a0');
  expect(screen.getByText('Was 50')).toBeInTheDocument();
  expect(screen.getByText('1 change not published yet')).toBeInTheDocument();
  fireEvent.click(publishButton());
  const box = within(screen.getByRole('dialog'));
  expect(box.getByText('50 → 60')).toBeInTheDocument();
  expect(box.queryByText(/within a minute/)).toBeNull();
  expect(box.getByRole('button', { name: 'Publish' })).toBeDisabled();
  fireEvent.click(box.getByLabelText(/Only new buyers/));
  fireEvent.click(box.getByRole('button', { name: 'Publish' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const [, sent] = api.publishPlanSheet.mock.calls[0];
  expect(sent).toMatchObject({ version: 4, everyone: false });
  expect(sent.rows).toHaveLength(ROWS.length);
  expect(sent.rows.find((row) => row.code === 'products')).toEqual({ code: 'products', name: 'Products shown online', app: 60, erp: 50 });
  expect(screen.queryByText(/not published yet/)).toBeNull();
});

test('a price alone needs no choice, and a switch of the ERP says that it is for every shop', async () => {
  await show();
  type('Yearly, Marketplace + MPOS', '1899');
  fireEvent.click(publishButton());
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publish' })).toBeEnabled();
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
  fireEvent.click(screen.getByLabelText('Tally export, Marketplace + MPOS'));
  fireEvent.click(publishButton());
  expect(screen.getByRole('dialog')).toHaveTextContent('within a minute');
});

test('the prices of the website have one switch, and publishing says what it does', async () => {
  await show();
  const box = screen.getByRole('switch', { name: 'Show prices on the website' });
  expect(box).not.toBeChecked();
  expect(screen.getAllByText('Show prices on the website')).toHaveLength(1);
  api.publishPlanSheet.mockResolvedValue({ message: 'Published', data: sheet({ version: 5 }) });
  fireEvent.click(box);
  fireEvent.click(publishButton());
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByText('Off → On')).toBeInTheDocument();
  expect(dialog.queryByText('Marketplace + MPOS')).toBeNull();
  expect(dialog.getByText(/Everyone will see the prices/)).toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button', { name: 'Publish' }));
  await waitFor(() => expect(api.publishPlanSheet).toHaveBeenCalled());
  expect(api.publishPlanSheet.mock.calls[0][1].rows[0]).toEqual({ code: 'showPrices', name: 'Show prices on the website', app: true, erp: null });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

test('an empty limit can not be published, a one time price can be left out', async () => {
  await show();
  type('One time, Marketplace + MPOS', '');
  expect(publishButton()).toBeEnabled();
  type('Outlets, ERP', '');
  expect(screen.getByText('Write a number')).toBeInTheDocument();
  expect(publishButton()).toBeDisabled();
  type('Outlets, ERP', '0');
  expect(publishButton()).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Undo all' }));
  expect(screen.getByLabelText('Outlets, ERP')).toHaveValue('2');
});

test('own features can be added once and removed', async () => {
  await show();
  const add = (name) => { fireEvent.click(screen.getByRole('button', { name: '+ Add a feature' })); type('Feature name', name); };
  add('diva ai ');
  expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
  type('Feature name', 'Free setup');
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  expect(screen.getByLabelText('Free setup, ERP')).toBeChecked();
  expect(screen.getByText('1 change not published yet')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remove Free setup' }));
  expect(screen.queryByText(/not published yet/)).toBeNull();
});

test('typed numbers are still there after leaving the page, but not over newer plans', async () => {
  await show();
  type('Outlets, ERP', '3');
  expect(JSON.parse(sessionStorage.getItem('plansDraft'))).toMatchObject({ version: 4 });
  cleanup();
  await show();
  expect(screen.getByLabelText('Outlets, ERP')).toHaveValue('3');
  cleanup();
  await show(sheet({ version: 5 }));
  expect(screen.getByLabelText('Outlets, ERP')).toHaveValue('2');
});

test('a failed publish keeps the numbers and says why', async () => {
  await show();
  api.publishPlanSheet.mockRejectedValue(new Error('Somebody published other changes just now.'));
  type('Yearly, ERP', '9999');
  fireEvent.click(publishButton());
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publish' }));
  expect(await screen.findByText('Somebody published other changes just now.')).toBeInTheDocument();
  expect(screen.getByLabelText('Yearly, ERP')).toHaveValue('9,999');
});

test('old plans: stopping asks first and keeps typed numbers', async () => {
  await show();
  api.sellOldPlan.mockResolvedValue({ message: 'Not sold any more', data: sheet({ oldPlans: [{ id: 9, name: 'Gold', price: 499, onSale: false, shops: 1 }] }) });
  type('Outlets, ERP', '3');
  fireEvent.click(screen.getByRole('button', { name: 'Stop selling' }));
  expect(api.sellOldPlan).not.toHaveBeenCalled();
  fireEvent.click(screen.getAllByRole('button', { name: 'Stop selling' })[1]);
  expect(await screen.findByRole('button', { name: 'Sell again' })).toBeInTheDocument();
  expect(api.sellOldPlan).toHaveBeenCalledWith('t', 9, false);
  expect(screen.getByLabelText('Outlets, ERP')).toHaveValue('3');
});

test('who may only look can not change anything, and the ERP warning is there', async () => {
  await show(sheet({ erpSent: false }), new Set());
  expect(screen.getByLabelText('Yearly, ERP')).toBeDisabled();
  expect(screen.getByText(/does not have the last changes/)).toBeInTheDocument();
  ['Publish', 'Send again', 'Stop selling', '+ Add a feature'].forEach((name) => expect(screen.queryByRole('button', { name })).toBeNull());
});

test('the first publish, who bought and the old changes', async () => {
  api.listSubscriptionAssignments.mockResolvedValue({ data: { subscriptions: [{ id: 1, user_id: 7, user_type: 'BUSINESS', user_label: 'Radhe Fashion', plan_name: 'Gold', amount_paid: 1499, status: 'ACTIVE', end_date: '2027-05-01T00:00:00' }] } });
  api.getPlanSheetHistory.mockResolvedValue({ data: [{ id: 5, publishedBy: 'Asha (#3)', publishedAt: '2026-12-30T10:00:00Z', everyone: true, changes: [{ name: 'Tally export', plan: 'ERP', from: true, to: false }, { name: 'Free setup', plan: null, from: null, to: 'Added' }] }, { id: 4, publishedBy: 'Asha (#3)', publishedAt: '2026-12-29T10:00:00Z', everyone: false, changes: [] }] });
  await show(sheet({ version: 0 }));
  expect(screen.getByText('These plans are not published yet')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Who bought' }));
  expect(await screen.findByText('Radhe Fashion')).toBeInTheDocument();
  expect(screen.getByText('₹1,499')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Old changes' }));
  expect(await screen.findByText('On → Off')).toBeInTheDocument();
  expect(screen.getByText('Asha, for everyone')).toBeInTheDocument();
  expect(screen.getByText('The first plans')).toBeInTheDocument();
});

test('changesOf finds added, removed and changed lines', () => {
  const rows = [...ROWS.slice(2).map((row) => (row.code === 'diva' ? { ...row, erp: false } : row)), { code: 'own-1', name: 'New', app: true, erp: true }];
  expect(changesOf(ROWS.slice(1), rows).map(({ name, to }) => [name, to])).toEqual([['Diva AI', false], ['New', 'Added'], ['Monthly', 'Removed']]);
});
