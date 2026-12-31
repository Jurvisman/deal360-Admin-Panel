import { TextDecoder, TextEncoder } from 'util';
import { DecompressionStream } from 'stream/web';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import * as api from '../services/adminApi';
import BusinessAddPage from './BusinessAddPage';
import BusinessViewPage from './BusinessViewPage';
import QuickAddPage from './QuickAddPage';
import * as reader from './quickAdd';

jest.mock('../services/adminApi');

const P = (industry, main, category, sub, m, c, s) => ({ industry, main, category, sub, mainCategoryId: m, categoryId: c, subCategoryId: s });
const PLACES = [P('Grocery', 'Staples', 'Rice', null, 1, 2, null), P('Grocery', 'Staples', 'Honey', null, 1, 5, null), P('Grocery', 'Sweets', 'Honey', null, 9, 8, null), P('Fashion', 'Men', 'Shirts', null, 6, 7, null)];
const SHOP = { industry: 'Grocery', waitsFor: null, online: 38, onlineLimit: 50, lines: [] };
const show = (element, path = '/') => render(<MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Routes><Route path="/b/:id" element={element} /><Route path="*" element={element} /></Routes></MemoryRouter>);
const photos = (...names) => names.map((name) => new File(['x'], name, { type: 'image/jpeg' }));

beforeAll(() => { Object.assign(global, { TextDecoder, TextEncoder, DecompressionStream }); });
beforeEach(() => {
  jest.resetAllMocks();
  window.scrollTo = jest.fn();
  Object.values(api).forEach((call) => call.mockResolvedValue?.({ data: [] }));
  api.fetchPeople.mockImplementation((_, kind) => Promise.resolve({ data: kind === 'users' ? [{ userId: 50, phone: '9700000001', name: 'Hiral' }] : [{ userId: 7, phone: '9800000004', shopName: 'Parmar Store', city: 'Anand' }] }));
  api.fetchQuickCategories.mockResolvedValue({ data: { places: PLACES, words: { chokha: PLACES[0] } } });
  api.fetchQuickAdd.mockResolvedValue({ data: SHOP });
  api.uploadBannerImages.mockImplementation((_, files) => Promise.resolve({ data: { urls: files.map((file) => `https://x/${file.name}`) } }));
});
afterEach(() => jest.useRealTimers());

const open = async (from = '') => {
  show(<QuickAddPage token="t" />, `/?businessId=7${from}`);
  await screen.findByText('38 of 50');
};

test('Ask for price: from the text, by hand and for all at once', async () => {
  await open();
  fireEvent.change(screen.getByLabelText('Text from WhatsApp'), { target: { value: 'Macrame Jhula - ask for price\nBela Stone\nWood Stool\nClay Pot\nMask N95 40' } });
  expect(screen.getByLabelText('Name of Macrame Jhula')).toBeInTheDocument();
  expect(screen.queryByLabelText('Price of Macrame Jhula')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Price of Mask N95')).toHaveValue('40');
  fireEvent.click(screen.getByRole('button', { name: 'Ask for price of Bela Stone' }));
  fireEvent.click(screen.getByRole('button', { name: 'Ask for price where it is empty' }));
  expect(screen.queryByText('Price is missing')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Give a price to Clay Pot' }));
  fireEvent.change(screen.getByLabelText('Price of Clay Pot'), { target: { value: '90' } });
  fireEvent.change(screen.getByLabelText('GST for all'), { target: { value: '5' } });
  api.saveQuickAdd.mockResolvedValue({ data: [1, 2, 3, 4, 5] });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Add 5 products' })); });
  expect(api.saveQuickAdd.mock.calls[0][2].map((line) => [line.name, line.askPrice, line.price])).toEqual([['Macrame Jhula', true, null], ['Bela Stone', true, null], ['Wood Stool', true, null], ['Clay Pot', false, 90], ['Mask N95', false, 40]]);
});

test('every line starts with 5 in stock, and - + change it', async () => {
  await open();
  fireEvent.change(screen.getByLabelText('Text from WhatsApp'), { target: { value: 'Rice 120\nSalt 18 stock 40' } });
  expect(screen.getByLabelText('Qty of Salt')).toHaveValue('40');
  const qty = screen.getByLabelText('Qty of Rice');
  expect(qty).toHaveValue('5');
  fireEvent.click(screen.getByRole('button', { name: 'One more of Rice' }));
  expect(qty).toHaveValue('6');
  fireEvent.change(qty, { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: 'One less of Rice' }));
  expect(qty).toHaveValue('0');
  expect(screen.getByRole('button', { name: 'One less of Rice' })).toBeDisabled();
});

test('sizes of one product share the name, the category and the price rule', async () => {
  await open();
  fireEvent.change(screen.getByLabelText('Text from WhatsApp'), { target: { value: 'Foam Shampoo 100 ml 110\nFoam Shampoo 5 L 1800\nRice 60' } });
  expect(screen.getAllByLabelText(/^Name of/).map((box) => box.value)).toEqual(['Foam Shampoo', 'Rice']);
  expect(screen.getAllByLabelText(/^Size of/).map((box) => box.value)).toEqual(['100 ml', '5 L', '']);
  expect(screen.queryByLabelText('Category of Foam Shampoo 5 L')).not.toBeInTheDocument();
  const name = screen.getByLabelText('Name of Foam Shampoo 100 ml');
  fireEvent.change(name, { target: { value: 'Car Foam' } }); fireEvent.blur(name);
  const size = screen.getByLabelText('Size of Rice');
  fireEvent.change(size, { target: { value: '1 kg' } }); fireEvent.blur(size);
  fireEvent.change(screen.getByLabelText('Price of Car Foam 5 L'), { target: { value: '' } });
  expect(screen.getByText('Price is missing')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Ask for price of Car Foam 5 L' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Price of Car Foam 5 L'), { target: { value: '1700' } });
  fireEvent.change(screen.getByLabelText('GST for all'), { target: { value: '18' } });
  api.saveQuickAdd.mockResolvedValue({ data: [1, 2, 3] });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Add 2 products' })); });
  expect(api.saveQuickAdd.mock.calls[0][2].map((line) => [line.name, line.size, line.price])).toEqual([['Car Foam', '100 ml', 110], ['Car Foam', '5 L', 1700], ['Rice', '1 kg', 60]]);
});

test('WhatsApp: text and photos become a list, and only complete lines are added', async () => {
  await open();
  fireEvent.change(screen.getByLabelText('Text from WhatsApp'), { target: { value: 'Rice 1 kg 120 mrp 135\nHoney 500 g' } });
  expect(screen.getByLabelText('Price of Rice 1 kg')).toHaveValue('120');
  expect(screen.getByText('Price is missing')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Photos'), { target: { files: photos('IMG-2.jpg', 'IMG-1.jpg') } });
  await screen.findByText('2 photos added, 2 placed');
  expect(within(screen.getByRole('button', { name: 'Photo of Rice 1 kg' })).getByRole('presentation')).toHaveAttribute('src', 'https://x/IMG-1.jpg');

  // one search for all three levels, only of what the shop sells
  fireEvent.click(screen.getByRole('button', { name: 'Category of Rice 1 kg' }));
  expect(screen.queryByText('Shirts')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Search a category'), { target: { value: 'ric' } });
  fireEvent.click(screen.getByRole('button', { name: /^Rice\s*Staples/ }));

  fireEvent.change(screen.getByLabelText('GST for all'), { target: { value: '5' } });
  expect(screen.getByText(/39 after this/)).toBeInTheDocument();
  expect(screen.getByText('1 needs a price, 1 needs a category')).toBeInTheDocument();
  jest.useFakeTimers();
  api.saveQuickAdd.mockResolvedValue({ data: [91] });
  api.fetchQuickAdd.mockResolvedValue({ data: { ...SHOP, online: 39, lines: [{ id: 91, name: 'Rice 1 kg', state: 'DONE', marketplace: true }] } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Add 1 product' })); });
  expect(api.saveQuickAdd).toHaveBeenCalledWith('t', '7', [expect.objectContaining({ name: 'Rice 1 kg', price: 120, mrp: 135, gstRate: 5, categoryId: 2, marketplace: true, photo: 'https://x/IMG-1.jpg' })], true);
  await act(async () => { jest.advanceTimersByTime(1000); });
  expect(api.fetchQuickAdd).toHaveBeenLastCalledWith('t', '7', [91]);
  expect(screen.getByLabelText('Added')).toBeInTheDocument();
  expect(screen.getByText('39 of 50')).toBeInTheDocument();

  // the text is changed later: what is added stays, what was removed does not come back
  fireEvent.click(screen.getByRole('button', { name: 'Remove Honey 500 g' }));
  await act(async () => {});
  fireEvent.change(screen.getByLabelText('Text from WhatsApp'), { target: { value: 'Rice 1 kg 120 mrp 135\nHoney 500 g\nTea 250 g 140' } });
  expect(screen.queryByLabelText('Name of Honey 500 g')).not.toBeInTheDocument();
  expect(screen.getAllByLabelText('Name of Rice 1 kg')).toHaveLength(1);
  expect(screen.getByLabelText('Price of Tea 250 g')).toHaveValue('140');
});

test('photos are never put in order when their number is not the same', async () => {
  await open();
  fireEvent.change(screen.getByLabelText('Text from WhatsApp'), { target: { value: 'Rice 120\nHoney 210\nTea 140' } });
  fireEvent.change(screen.getByLabelText('Photos'), { target: { files: photos('honey.jpg', 'a.jpg') } });
  await screen.findByText('2 photos added, 1 placed');
  fireEvent.click(screen.getByRole('button', { name: 'Photo of Tea' }));
  fireEvent.click(screen.getByRole('button', { name: 'a.jpg' }));
  expect(screen.getByText('2 photos added, 2 placed')).toBeInTheDocument();
});

test('Excel: categories and photos are matched, a word in two places is asked once', async () => {
  jest.spyOn(reader, 'readExcel').mockResolvedValue({ problems: [], lines: [
    reader.newLine({ name: 'Basmati', price: '120', gst: '5', categoryText: 'Chokha', photoName: 'Rice.JPG' }),
    reader.newLine({ name: 'Honey A', price: '210', categoryText: 'honey', photoName: 'h.jpg' }), reader.newLine({ name: 'Honey B', price: '220', categoryText: 'Honey ', photoName: '' }),
    reader.newLine({ name: 'Salt', price: '18', marketplace: false }),
  ] });
  await open('&from=excel');
  const file = Object.assign(new File(['x'], 'parmar.xlsx'), { arrayBuffer: () => Promise.resolve(new ArrayBuffer(1)) });
  fireEvent.change(screen.getByLabelText('Excel file'), { target: { files: [file] } });
  expect(await screen.findByText('4 products read')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Category of Basmati' })).toHaveTextContent('Rice');
  expect(screen.getByText('"honey" is in 2 places, choose one')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Category of Salt' })).toHaveTextContent('Not needed for MPOS');
  fireEvent.change(screen.getByLabelText('Photos'), { target: { files: photos('rice.jpg', 'z.jpg', 'H.jpg') } });
  await screen.findByText('3 photos added, 2 placed');
  fireEvent.click(screen.getByRole('button', { name: 'Category of Honey A' }));
  fireEvent.click(screen.getByRole('button', { name: /^Honey\s*Sweets/ }));
  expect(screen.getByRole('button', { name: 'Category of Honey B' })).toHaveTextContent('Sweets');

  // GST is never taken as zero in silence
  api.saveQuickAdd.mockResolvedValue({ data: [1, 2, 3, 4] });
  fireEvent.click(screen.getByRole('button', { name: 'Save for later' }));
  expect(await screen.findByText('Choose the GST first')).toBeInTheDocument();
  expect(api.saveQuickAdd).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('GST where it is empty'), { target: { value: '18' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save for later' }));
  expect(await screen.findByText(/4 products saved for later/)).toBeInTheDocument();
  expect(api.saveQuickAdd.mock.calls[0][2].map((line) => line.gstRate)).toEqual([5, 18, 18, 18]);
  expect(api.saveQuickAdd.mock.calls[0][3]).toBe(false);
});

test('a category of another industry is found, and a missing one is made on the page', async () => {
  api.fetchCategoryRows.mockResolvedValue({ data: [
    { level: 'INDUSTRY', id: 3, name: 'Kids', active: true }, { level: 'MAIN_CATEGORY', id: 30, parentId: 3, name: 'Stationery', active: true }, { level: 'CATEGORY', id: 31, parentId: 30, name: 'Pens', active: true, path: '/pens' }] });
  api.createCategory.mockResolvedValue({ data: { id: 99 } });
  show(<QuickAddPage token="t" allowedActions={new Set(['ADMIN_CATEGORY_CREATE'])} />, '/?businessId=7');
  await screen.findByText('38 of 50');
  fireEvent.change(screen.getByLabelText('Text from WhatsApp'), { target: { value: 'Cotton Shirt 500\nA4 Paper 250' } });
  fireEvent.click(screen.getByRole('button', { name: 'Category of Cotton Shirt' }));
  fireEvent.change(screen.getByLabelText('Search a category'), { target: { value: 'shirt' } });
  fireEvent.click(screen.getByRole('button', { name: /Shirts\s*Fashion › Men/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Category of A4 Paper' }));
  fireEvent.change(screen.getByLabelText('Search a category'), { target: { value: 'Pens' } });
  expect(screen.getByText('No category with this name')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '+ New category' }));
  const box = within(screen.getByRole('dialog'));
  await box.findByRole('option', { name: 'Stationery' });
  fireEvent.change(box.getByLabelText('Main category'), { target: { value: '30' } });
  fireEvent.click(box.getByRole('button', { name: 'Add and use it' }));
  expect(box.getByRole('alert')).toHaveTextContent('Pens is already there in Kids / Stationery');
  fireEvent.change(box.getByLabelText('Name'), { target: { value: 'Paper' } });
  fireEvent.click(box.getByRole('button', { name: 'Add and use it' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(api.createCategory).toHaveBeenCalledWith('t', { name: 'Paper', active: 1, path: '/paper', mainCategoryId: 30, hasSubCategory: 1 });
  expect(screen.getByRole('button', { name: 'Category of A4 Paper' })).toHaveTextContent('Paper');
  expect(screen.getByRole('button', { name: 'Category of Cotton Shirt' })).toHaveTextContent('Shirts');
});

test('a list that waits says why, and one click makes the shop live', async () => {
  api.fetchQuickAdd.mockResolvedValue({ data: { ...SHOP, waitsFor: 'The shop is not live yet', lines: [{ id: 5, name: 'Rice', price: 120, gstRate: 5, state: 'WAITING', note: 'The shop is not live yet', marketplace: true }] } });
  await open();
  expect(screen.getByRole('img', { name: 'Waiting' })).toBeInTheDocument(); // it stands still, nothing is running
  expect(screen.getByText(/1 product saved. It goes in by itself. The shop is not live yet/)).toBeInTheDocument();
  expect(screen.getByLabelText('Price of Rice')).toHaveAttribute('readonly');
  fireEvent.click(screen.getByRole('button', { name: 'Make live now' }));
  expect(await screen.findByRole('img', { name: 'Adding' })).toBeInTheDocument();
  expect(api.makeShopLive).toHaveBeenCalledWith('t', '7');
});

test('a business without OTP is live at once with its plan, only when the number is typed twice and is new', async () => {
  api.createUserAccount.mockResolvedValue({ data: { id: 77 } });
  api.listSubscriptionPlans.mockResolvedValue({ data: { plans: [{ id: 4, plan_name: 'Marketplace + MPOS', price: 199, yearly_price: 1999, duration_months: 1, is_active: 1, user_type: 'BUSINESS' }] } });
  const can = new Set(['ADMIN_BUSINESS_CREATE', 'ADMIN_BUSINESS_APPROVE', 'ADMIN_USERS_READ', 'ADMIN_PRODUCTS_CREATE', 'ADMIN_SUBSCRIPTION_PLANS_CREATE']);
  render(<MemoryRouter initialEntries={['/add']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Routes><Route path="/add" element={<BusinessAddPage token="t" allowedActions={can} />} /><Route path="*" element={<QuickAddPage token="t" />} /></Routes></MemoryRouter>);
  await waitFor(() => expect(api.fetchPeople).toHaveBeenCalledTimes(2));
  const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  expect(screen.queryByRole('button', { name: 'Send OTP' })).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/accepted the terms/)).not.toBeInTheDocument();
  type('Owner name', 'Sanjay Parmar');
  type('Shop name', 'Parmar Store');
  type('Mobile number', '9700000001');
  type('Mobile number again', '9700000001');
  fireEvent.click(screen.getByRole('button', { name: 'Add business' }));
  expect(screen.getByText('This number already uses the app. Check it with an OTP.')).toBeInTheDocument();
  type('Mobile number', '9825011234');
  type('Mobile number again', '9825011243');
  fireEvent.click(screen.getByRole('button', { name: 'Add business' }));
  expect(screen.getByText('The two numbers are not the same')).toBeInTheDocument();
  expect(api.createUserAccount).not.toHaveBeenCalled();
  type('Mobile number again', '9825011234');
  fireEvent.click(screen.getByRole('button', { name: 'Add business' }));
  expect(await screen.findByText('Choose a plan')).toBeInTheDocument();
  expect(api.createUserAccount).not.toHaveBeenCalled();
  type('Which plan', '4');
  expect(screen.getByRole('option', { name: '12 months, ₹1,999' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Add business' }));
  expect(screen.getByText('Choose how long it runs')).toBeInTheDocument();
  expect(api.createUserAccount).not.toHaveBeenCalled();
  type('How long', '12');
  api.makeShopLive.mockRejectedValueOnce(new Error('No net')); // the plan is not given a second time
  fireEvent.click(screen.getByRole('button', { name: 'Add business' }));
  expect(await screen.findByText(/this is left: No net/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Save details' }));
  expect(await screen.findByText('Parmar Store is live.')).toBeInTheDocument();
  expect(api.createUserAccount).toHaveBeenCalledTimes(1);
  expect(api.assignSubscriptionPlan).toHaveBeenCalledTimes(1);
  expect(api.assignSubscriptionPlan).toHaveBeenCalledWith('t', { user_id: 77, plan_id: 4, selected_duration_months: 12 });
  await waitFor(() => expect(api.fetchQuickAdd).toHaveBeenCalledWith('t', '77'));
  expect(api.createUserAccount.mock.calls[0][1]).toMatchObject({ number: '9825011234', withoutOtp: true });
  expect(api.createUserAccount.mock.calls[0][1]).not.toHaveProperty('termsAccepted');
  expect(decodeURIComponent(screen.getByText(/Send the app link/).closest('a').href)).toContain('Yes, this is my shop');
});

test('without the right to approve there is no way around the OTP', async () => {
  show(<BusinessAddPage token="t" allowedActions={new Set(['ADMIN_BUSINESS_CREATE'])} />);
  await waitFor(() => expect(api.fetchPeople).toHaveBeenCalled());
  expect(screen.queryByLabelText(/The owner is with me/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Send OTP' })).toBeInTheDocument();
});

test('a shop that is not live: live with one click, or confirmed with the OTP', async () => {
  api.fetchBusinessDetails.mockResolvedValue({ data: { user: { id: 7, name: 'Sanjay Parmar', number: '9825011234', active: 1 }, businessProfile: { profileId: 9, businessName: 'Parmar Store', status: 'UNDER_REVIEW' } } });
  api.fetchOwnerConfirm.mockResolvedValue({ data: { state: 'WAITING', madeBy: 'Asha' } });
  show(<BusinessViewPage token="t" allowedActions={new Set(['ADMIN_BUSINESS_APPROVE'])} />, '/b/7');
  expect(await screen.findByText('This shop is not live yet')).toBeInTheDocument();
  expect(screen.getByText(/Made without OTP by Asha/)).toBeInTheDocument();
  expect(screen.queryByText('KYC is waiting for our check')).not.toBeInTheDocument();
  api.fetchOwnerConfirm.mockResolvedValue({ data: { state: 'LIVE', madeBy: 'Asha' } });
  fireEvent.click(screen.getByRole('button', { name: 'Make live now' }));
  expect(await screen.findByText('The owner has not logged in yet')).toBeInTheDocument();
  expect(api.makeShopLive).toHaveBeenCalledWith('t', '7');
  fireEvent.click(screen.getByRole('button', { name: 'Confirm with OTP' }));
  fireEvent.click(screen.getByRole('button', { name: 'Send OTP' }));
  fireEvent.change(await screen.findByLabelText('OTP from the owner'), { target: { value: '1234' } });
  api.fetchOwnerConfirm.mockResolvedValue({ data: { state: 'CONFIRMED' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  expect(await screen.findByText('The owner has confirmed the shop')).toBeInTheDocument();
  expect(api.confirmOwner).toHaveBeenCalledWith('t', '7', '1234');
  await waitFor(() => expect(screen.queryByText('The owner has not logged in yet')).not.toBeInTheDocument());
});
