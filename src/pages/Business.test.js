import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import * as api from '../services/adminApi';
import { searchNominatim } from '../components';
import BusinessAddPage from './BusinessAddPage';
import BusinessEditPage from './BusinessEditPage';
import BusinessViewPage from './BusinessViewPage';
import { checksOf } from './BusinessKyc';
import { changedKeys, mistakes, sameName, toForm, toPayload } from './businessForm';

jest.mock('../services/adminApi');
jest.mock('../components', () => ({ ...jest.requireActual('../components'), searchNominatim: jest.fn() }));

const ALL = new Set(['ADMIN_BUSINESS_READ', 'ADMIN_BUSINESS_CREATE', 'ADMIN_BUSINESS_APPROVE', 'ADMIN_BUSINESS_KYC_UPDATE', 'ADMIN_PRODUCTS_CREATE', 'ADMIN_USERS_READ', 'ADMIN_SUBSCRIPTION_ACTIVATE', 'ADMIN_SUBSCRIPTION_PLANS_CREATE']);
const PROFILE = {
  profileId: 9, userId: 7, businessName: 'Radhe Fashion', ownerName: 'Kavita Joshi', industry: 'Fashion', businessSegment: 'B2C', businessType: 'Retailer', status: 'UNDER_REVIEW', area: 'Nikol', sellerUpiId: 'kavita@sbi',
  refundPolicy: '7 days', address: 'Yagnik Road', postalCode: '360001', stateCode: 'GJ', stateName: 'Gujarat', cityCode: 'RAJ', cityName: 'Rajkot', latitude: 22.3, longitude: 70.8, mapLink: 'https://maps/x', cartEnabled: true,
  accountNumber: '1234567890', aadhaarFrontDocUrl: 'https://x/a.jpg', panDocUrl: 'https://x/p.pdf', galleryImages: [],
};
const show = (path, element, route) => render(<MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Routes><Route path={route} element={element} /><Route path="*" element={<p>Other page</p>} /></Routes></MemoryRouter>);
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  jest.resetAllMocks();
  window.scrollTo = jest.fn();
  Object.values(api).forEach((call) => call.mockResolvedValue?.({ data: [] }));
  api.listIndustries.mockResolvedValue({ data: [{ name: 'Fashion' }, { name: 'Grocery' }] });
  api.listStates.mockResolvedValue({ data: [{ code: 'GJ', name: 'Gujarat' }] });
  api.listCities.mockResolvedValue({ data: [{ code: 'RAJ', name: 'Rajkot' }, { code: 'ANA', name: 'Anand' }] });
  api.fetchBusinessDetails.mockResolvedValue({ data: { user: { id: 7, name: 'Kavita Joshi', number: '9800000004', active: 1, createdAt: '2026-12-22T16:00:00' }, businessProfile: PROFILE } });
  api.fetchPeople.mockImplementation((_, kind) => Promise.resolve({ data: kind === 'users' ? [{ userId: 50, phone: '9700000001', name: 'Hiral' }]
    : [{ userId: 7, phone: '9800000004', shopName: 'Radhe Fashion', toCheck: true, stage: 'KYC' }, { userId: 8, phone: '9800000005', shopName: 'Jay Stationery', toCheck: true, stage: 'KYC' }] }));
  searchNominatim.mockResolvedValue([{ address: { postcode: '388001', state: 'Gujarat', city: 'Anand' } }]);
});

test('a save sends the details that are not on the page too, and an old map point goes with the old address', () => {
  const before = toForm(PROFILE);
  const renamed = { ...before, businessName: 'Radhe Style' };
  const one = toPayload(PROFILE, renamed, changedKeys(before, renamed));
  expect(one).toMatchObject({ businessName: 'Radhe Style', area: 'Nikol', sellerUpiId: 'kavita@sbi', refundPolicy: '7 days', mapLink: 'https://maps/x', latitude: 22.3, businessType: 'Retailer' });
  expect(one).not.toHaveProperty('status');
  expect(one).not.toHaveProperty('cartEnabled');
  const moved = { ...before, address: 'Station Road', businessSegment: 'B2B' };
  const two = toPayload(PROFILE, moved, changedKeys(before, moved));
  expect(two).toMatchObject({ address: 'Station Road', formattedAddress: 'Station Road', businessSegment: 'B2B' });
  ['latitude', 'longitude', 'mapLink', 'placeId', 'businessType'].forEach((key) => expect(two).not.toHaveProperty(key));
});

test('checks only what was changed, and compares names loosely', () => {
  const before = toForm({ ...PROFILE, gstNumber: 'OLD-WRONG' });
  expect(mistakes(before, [], before)).toEqual({});
  expect(Object.keys(mistakes({ ...before, gstNumber: '', postalCode: '12' }, ['gstNumber', 'postalCode'], before))).toEqual(['gstNumber', 'postalCode']);
  expect(sameName('Radhe Fashion', 'RADHE FASHION PVT. LTD.')).toBe(true);
  expect(sameName('Radhe Fashion', '')).toBe(false);
  expect(checksOf({ businessName: 'A', gstNumber: 'x' }).every(([good]) => !good)).toBe(true);
});

test('adds a business with an OTP, and says when the number has a business already', async () => {
  api.createUserAccount.mockResolvedValue({ data: { id: 77 } });
  show('/add', <BusinessAddPage token="t" allowedActions={ALL} />, '/add');
  await waitFor(() => expect(api.fetchPeople).toHaveBeenCalledTimes(2));
  fireEvent.click(screen.getByLabelText(/The owner is with me/));
  type('Mobile number', '9800000004');
  expect(await screen.findByText(/already has a business/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Send OTP' })).toBeDisabled();
  type('Mobile number', '9811111111');
  expect(screen.getByText('New number, no business yet')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Add business' }));
  expect(screen.getByText(/Please check: .*Mobile number/)).toBeInTheDocument();
  expect(api.createUserAccount).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Send OTP' }));
  fireEvent.change(await screen.findByLabelText('OTP'), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Check OTP' }));
  await screen.findByText('Mobile number checked');
  type('Owner name', 'Sanjay Parmar');
  type('Shop name', 'Parmar Store');
  fireEvent.click(screen.getByLabelText(/accepted the terms/));
  type('Pincode', '388001');
  expect(await screen.findByText('City filled from the pincode')).toBeInTheDocument();
  await waitFor(() => expect(screen.getByLabelText('City')).toHaveDisplayValue('Anand'));

  // The details fail once: the account is not made a second time.
  api.updateBusinessProfile.mockRejectedValueOnce(new Error('No net'));
  fireEvent.click(screen.getByRole('button', { name: 'Add business' }));
  expect(await screen.findByText(/account is made, but this is left: No net/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Save details' }));
  expect(await screen.findByText('Other page')).toBeInTheDocument(); // Quick add, for its products
  expect(api.makeShopLive).toHaveBeenCalledWith('t', 77);
  expect(api.createUserAccount).toHaveBeenCalledTimes(1);
  expect(api.createUserAccount.mock.calls[0][1]).toMatchObject({ number: '9811111111', userType: 'BUSINESS', termsAccepted: true });
  expect(api.updateBusinessProfile).toHaveBeenLastCalledWith('t', 77, expect.objectContaining({ businessName: 'Parmar Store', postalCode: '388001', cityCode: 'ANA' }));
});

test('edit shows what changed, can undo, and saves only when something changed', async () => {
  show('/admin/businesses/7/edit', <BusinessEditPage token="t" allowedActions={ALL} />, '/admin/businesses/:id/edit');
  const save = await screen.findByRole('button', { name: 'Save changes' });
  expect(save).toBeDisabled();
  expect(screen.getByLabelText('Mobile number')).toHaveAttribute('readonly');
  type('Owner name', 'Kavita Shah');
  expect(screen.getByText('Was: Kavita Joshi')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Undo all' }));
  expect(save).toBeDisabled();
  type('Owner name', 'Kavita Shah');
  fireEvent.click(save);
  await screen.findByText('Other page');
  expect(api.updateBusinessProfile).toHaveBeenCalledWith('t', '7', expect.objectContaining({ ownerName: 'Kavita Shah', area: 'Nikol', sellerUpiId: 'kavita@sbi' }));
  expect(api.updateBusinessAccount).toHaveBeenCalledWith('t', '7', { name: 'Kavita Shah' });
});

test('KYC: approve asks first, send back needs a reason, a paid plan starts with the approval', async () => {
  const page = () => show('/admin/businesses/7?tab=kyc', <BusinessViewPage token="t" allowedActions={ALL} />, '/admin/businesses/:id');
  const { unmount } = page();
  const back = await screen.findByRole('button', { name: 'Send back' });
  expect(back).toBeDisabled();
  expect(await screen.findByText('1 more KYC to check')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Approve KYC' }));
  expect(api.updateBusinessProfileStatus).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Cancel'));
  fireEvent.click(screen.getByRole('button', { name: 'Photo not clear' }));
  fireEvent.click(back);
  await waitFor(() => expect(api.updateBusinessProfileStatus).toHaveBeenCalledWith('t', 9, 'REJECTED', 'Photo not clear'));
  unmount();

  api.listSubscriptionAssignments.mockResolvedValue({ data: { subscriptions: [{ id: 3, plan_name: 'MPOS', status: 'PENDING_ACTIVATION' }] } });
  page();
  expect(await screen.findByText(/MPOS is paid. It starts when you approve/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Start plan' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Approve KYC' }));
  expect(screen.getByText(/MPOS starts now and MPOS opens for them/)).toBeInTheDocument();
  fireEvent.click(within(document.querySelector('.confirm-dialog')).getByRole('button', { name: 'Approve KYC' }));
  await waitFor(() => expect(api.updateBusinessProfileStatus).toHaveBeenCalledWith('t', 9, 'VERIFIED', null));
});

test('the page still opens when one list cannot be loaded, and blocking asks first', async () => {
  api.getBusinessOrderSummary.mockRejectedValue(new Error('x'));
  show('/admin/businesses/7', <BusinessViewPage token="t" allowedActions={ALL} />, '/admin/businesses/:id');
  expect(await screen.findByText('KYC is waiting for our check')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  fireEvent.click(screen.getByRole('button', { name: 'Block' }));
  expect(api.updateBusinessAccount).not.toHaveBeenCalled();
  fireEvent.click(within(document.querySelector('.confirm-dialog')).getByRole('button', { name: 'Block' }));
  await waitFor(() => expect(api.updateBusinessAccount).toHaveBeenCalledWith('t', '7', { active: 0 }));
  fireEvent.click(screen.getByRole('tab', { name: /Orders and money/ }));
  expect(await screen.findByText('Could not be loaded. Refresh the page.')).toBeInTheDocument();
});
