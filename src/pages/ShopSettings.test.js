import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import * as api from '../services/adminApi';
import ShopSettings from './ShopSettings';
import { readHours, readPlace, writeHours } from './shopHours';

jest.mock('../services/adminApi');
jest.mock('../components', () => ({ ...jest.requireActual('../components'), MapPicker: ({ lat, lng, onPick }) => <button type="button" onClick={() => onPick('23.030000', '72.580000')}>{`Map ${lat || '-'} ${lng || '-'}`}</button> }));

const DATA = { acceptOrders: false, missing: [], pausedForMissedOrders: false, canTurnOnAt: null, delivery: 'NONE', deliveryFee: 0, otherCities: false, hours: 'Mon - Sat 10:00 AM - 9:00 PM', latitude: 23.02, longitude: 72.57, returnDays: 2, advancePercent: 0, changes: [] };
const onChanged = jest.fn();
const open = async (more = {}, canEdit = true) => {
  api.fetchShopSettings.mockResolvedValue({ data: { ...DATA, ...more } });
  render(<MemoryRouter><ShopSettings token="t" userId="7" address="Relief Road, Ahmedabad" canEdit={canEdit} onChanged={onChanged} /></MemoryRouter>);
  await act(async () => {});
};
const press = (name) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
const orders = () => screen.getByLabelText('Accept online orders');

beforeEach(() => {
  jest.resetAllMocks();
  api.saveShopSettings.mockImplementation((_, __, body) => Promise.resolve({ data: { ...DATA, ...body, changes: [{ at: '2027-01-01T06:00:00', by: 'Meera', text: 'Online orders: on' }] } }));
});

test('hours are read and written as the app does', () => {
  ['Mon - Sat 10:00 AM - 9:00 PM', 'Mon, Wed, Fri 9:30 AM - 1:00 PM', '24 Hours', 'Mon - Sat, 24 Hours', 'Mon - Sun 12:00 AM - 12:30 PM'].forEach((text) => expect(writeHours(readHours(text))).toBe(text));
  expect(writeHours(readHours('Mon, Tue, Wed, Thu, Fri, Sat 09:00 AM - 07:00 PM'))).toBe('Mon - Sat 9:00 AM - 7:00 PM');
  expect(writeHours(readHours('10 am to 9 pm'))).toBe('Mon - Sun 10:00 AM - 9:00 PM');
  ['', null, 'Closed', 'any time', '9 AM - 9 PM, Sunday closed'].forEach((text) => expect(readHours(text).days).toEqual([]));
  expect(writeHours({ days: [0], open: '09:00', close: '', always: false })).toBe('');
});

test('a place is read from numbers and long Google links, only in India', () => {
  expect(readPlace('23.0225, 72.5714')).toEqual({ lat: 23.0225, lng: 72.5714 });
  expect(readPlace('https://www.google.com/maps/place/Shop/@23.05,72.50,17z/data=!3m1!4b1!4m5!3m4!1s0x0!8m2!3d23.0301!4d72.5802')).toEqual({ lat: 23.0301, lng: 72.5802 });
  expect(readPlace('https://maps.google.com/?q=23.02%2C72.57')).toEqual({ lat: 23.02, lng: 72.57 });
  ['https://maps.app.goo.gl/abc', '51.50, -0.12', '100% shop'].forEach((text) => expect(readPlace(text)).toBeNull());
});

test('online orders cannot be turned on until all is filled in, and it says what', async () => {
  await open({ missing: ['BANK_PROOF', 'MAP'] });
  expect(orders()).toBeDisabled();
  expect(screen.getByText('Photo of the bank proof')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Fill in' })).toHaveAttribute('href', '/admin/businesses/7/edit');
});

test('turns online orders on, and shows who did it', async () => {
  await open();
  await act(async () => { fireEvent.click(orders()); });
  expect(api.saveShopSettings).toHaveBeenCalledWith('t', '7', { acceptOrders: true });
  expect(screen.getByRole('status')).toHaveTextContent('Online orders are on');
  expect(screen.getByText(/^Meera, /)).toBeInTheDocument();
  expect(onChanged).toHaveBeenCalled();
});

test('after missed orders it waits, and an answer from the server is shown', async () => {
  await open({ pausedForMissedOrders: true, canTurnOnAt: '2027-01-01T09:00:00' });
  expect(orders()).toBeDisabled();
  expect(screen.getByText(/3 orders in a row were missed/)).toHaveTextContent('It can be turned on after');
});

test('delivery saves only its own part, and typing in another card stays', async () => {
  await open();
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Closes'), { target: { value: '20:00' } });
  fireEvent.click(screen.getByRole('button', { name: 'The shop delivers' }));
  fireEvent.change(screen.getByLabelText('Delivery charge (₹)'), { target: { value: 'abc' } });
  expect(screen.getAllByRole('button', { name: 'Save' })[1]).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Delivery charge (₹)'), { target: { value: '40' } });
  await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[1]); });
  expect(api.saveShopSettings).toHaveBeenCalledWith('t', '7', { delivery: 'OWN_DELIVERY_BOY', otherCities: false, deliveryFee: 40 });
  expect(screen.getByLabelText('Closes')).toHaveValue('20:00');
  await press('Save');
  expect(api.saveShopSettings).toHaveBeenLastCalledWith('t', '7', { hours: 'Mon - Sat 10:00 AM - 8:00 PM' });
});

test('returns and advance', async () => {
  await open();
  expect(screen.getByRole('button', { name: '2 days' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: '7 days' }));
  fireEvent.change(screen.getByLabelText(/^Advance/), { target: { value: '120' } });
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/^Advance/), { target: { value: '25' } });
  await press('Save');
  expect(api.saveShopSettings).toHaveBeenCalledWith('t', '7', { returnDays: 7, advancePercent: 25 });
});

test('the place is chosen on the map or pasted, and a problem is shown there', async () => {
  await open({ latitude: null, longitude: null });
  await press('Map - -');
  fireEvent.change(screen.getByLabelText('Google Maps link or numbers'), { target: { value: '23.05, 72.60' } });
  api.saveShopSettings.mockRejectedValue(new Error('The place on the map must be in India'));
  await press('Save');
  expect(api.saveShopSettings).toHaveBeenCalledWith('t', '7', { latitude: 23.05, longitude: 72.6 });
  expect(screen.getByRole('alert')).toHaveTextContent('must be in India');
});

test('without the right to edit everything is only shown', async () => {
  await open({ missing: ['HOURS'] }, false);
  expect(orders()).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Borzo delivers' })).toBeDisabled();
  expect(screen.getByLabelText('Opens')).toBeDisabled();
  expect(screen.queryByText('Fill in')).toBeNull();
});
