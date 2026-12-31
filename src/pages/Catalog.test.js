import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import * as api from '../services/adminApi';
import CatalogFormPage from './CatalogFormPage';
import CatalogPage from './CatalogPage';
import CatalogViewPage from './CatalogViewPage';
import { groupsOf } from './catalogDetails';
import { categoryChoices } from './catalogParts';

jest.mock('../services/adminApi');
const ALL = ['ADMIN_PRODUCTS_READ', 'ADMIN_PRODUCTS_APPROVE', 'ADMIN_PRODUCTS_REQUEST_CHANGES', 'ADMIN_PRODUCTS_REJECT', 'ADMIN_PRODUCTS_UPDATE', 'ADMIN_PRODUCTS_CREATE', 'ADMIN_PRODUCTS_DELETE', 'ADMIN_CATALOG_MANAGER_READ', 'ADMIN_CATALOG_MANAGER_UPDATE'];
const make = (id, state, more) => ({ kind: 'PRODUCT', id, name: `Item ${id}`, shopId: 5, shop: 'Radhe Fashion', city: 'Rajkot', category: 'Shoes', price: 100, mrp: 150, stock: 4, fromMpos: true, state, changes: [], at: '2026-12-28T10:00:00', ...more });
let items;
const detail = (item, problems = []) => ({ data: { item, shop: { userId: 5, name: 'Radhe Fashion', owner: 'Hetal', phone: '9800000001', whatsapp: '9800000001', city: 'Rajkot', verified: true, plan: 'MPOS', live: 3 }, problems, history: [{ action: 'SENT_BACK', remarks: 'Photo is not clear', by: 'Team', at: '2026-12-27T10:00:00' }] } });
const full = { shortDescription: 'Soft sole', sku: 'K-1', hsnCode: '6404', gstRate: 18, brandName: 'Radhe', galleryImages: [{ url: 'https://x/1.jpg' }], dynamicAttributes: { colour: 'Red', lead_time: '1 day' } };
const open = async (path, { kind = 'PRODUCT', codes = ALL, canSee = () => true } = {}) => {
  const rest = { kind, token: 't', adminUserId: '9', canSee, allowedActions: new Set(codes) };
  render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/admin/products" element={<CatalogPage {...rest} />} /><Route path="/admin/services" element={<CatalogPage {...rest} />} /><Route path="/admin/products/:id" element={<CatalogViewPage {...rest} />} />
    <Route path="/admin/products/create" element={<CatalogFormPage {...rest} />} /><Route path="/admin/products/:id/edit" element={<CatalogFormPage {...rest} />} />
    <Route path="/admin/services/create" element={<CatalogFormPage {...rest} />} /><Route path="/admin/services/:id" element={<CatalogViewPage {...rest} />} />
  </Routes></MemoryRouter>);
  await act(async () => {});
};
const row = (name) => screen.getByText(name, { selector: '.cg-what b' });

beforeEach(() => {
  window.innerWidth = 1440;
  items = [make(1, 'CHECK'), make(2, 'CHECK'), make(3, 'LIVE'), make(4, 'LIVE', { changes: ['New photo'] }), make(5, 'LIVE', { stock: 0 }), make(6, 'REJECTED', { note: 'Copy of a brand' }), make(7, 'SHOP_ONLY')];
  api.fetchCatalog.mockImplementation((_, kind) => Promise.resolve({ data: kind === 'PRODUCT' ? items : [] }));
  api.fetchCatalogItem.mockImplementation((_, __, id) => Promise.resolve(detail(items.find((item) => item.id === Number(id)))));
  api.getProduct.mockResolvedValue({ data: full });
  api.listAttributeDefinitions.mockResolvedValue({ data: { definitions: [{ key: 'colour', label: 'Shoe colour' }] } });
  api.answerCatalog.mockResolvedValue({ data: { done: 1, failed: [] } });
});

test('opens on what waits for us, changed live ones too', async () => {
  await open('/admin/products');
  expect(screen.getByRole('button', { name: /3\s*To check/ })).toHaveAttribute('aria-pressed', 'true');
  expect(row('Item 4')).toBeInTheDocument();
  expect(screen.queryByText('Item 3')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Rejected$/ }));
  expect(screen.getByText('Copy of a brand')).toBeInTheDocument();
  expect(screen.queryByRole('complementary')).toBeNull();
});

test('approve sends only the open one and the next opens', async () => {
  await open('/admin/products');
  const side = () => within(screen.getByRole('complementary'));
  await waitFor(() => side().getByText('Soft sole'));
  api.answerCatalog.mockImplementation(async () => { items = items.map((item) => (item.id === 1 ? { ...item, state: 'LIVE' } : item)); return { data: { done: 1, failed: [] } }; });
  await act(async () => { fireEvent.click(side().getByRole('button', { name: 'Approve' })); });
  expect(api.answerCatalog).toHaveBeenCalledWith('t', 'PRODUCT', 'APPROVE', [1]);
  expect(screen.getByRole('status')).toHaveTextContent('Item 1 is approved.');
  expect(side().getByRole('heading')).toHaveTextContent('Item 2');
});

test('many at once, with the reason of those not done', async () => {
  api.answerCatalog.mockResolvedValue({ data: { done: 2, failed: [{ id: 4, name: 'Item 4', reason: 'Photo is missing' }] } });
  await open('/admin/products');
  fireEvent.click(screen.getByLabelText('Choose all on this page'));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Approve 3' })); });
  expect(api.answerCatalog.mock.calls[0][3]).toEqual([1, 2, 4]);
  expect(screen.getByRole('alert')).toHaveTextContent('Item 4: Photo is missing');
});

test('send back needs a reason and sends it', async () => {
  await open('/admin/products/1');
  fireEvent.click(screen.getAllByRole('button', { name: 'Send back' })[0]);
  const box = within(screen.getByRole('dialog'));
  expect(box.getByRole('button', { name: 'Send back' })).toBeDisabled();
  fireEvent.click(box.getByLabelText('Photo is not clear'));
  fireEvent.change(box.getByLabelText('Message for the shop'), { target: { value: 'Use a plain background' } });
  await act(async () => { fireEvent.click(box.getByRole('button', { name: 'Send back' })); });
  expect(api.answerCatalog).toHaveBeenCalledWith('t', 'PRODUCT', 'REQUEST_CHANGES', [1], 'Photo is not clear. Use a plain background');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Item 2'); // the next one
});

test('the view shows the details, and what is wrong stops Approve', async () => {
  api.fetchCatalogItem.mockResolvedValue(detail(items[0], ['KYC of the shop is not approved']));
  await open('/admin/products/1');
  ['Soft sole', '6404', 'K-1', 'Radhe', '1 day'].forEach((text) => expect(screen.getByText(text)).toBeInTheDocument());
  await waitFor(() => screen.getByText('Shoe colour'));
  expect(screen.getByText('Sent back: Photo is not clear')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  expect(screen.getAllByRole('link', { name: 'Check KYC' })[0]).toHaveAttribute('href', '/admin/businesses/5?tab=kyc');
  fireEvent.click(screen.getByRole('button', { name: /^Show \d+ empty fields$/ }));
  expect(screen.getByText(/Rack/)).toBeInTheDocument();
});

test('staff without the right cannot answer', async () => {
  await open('/admin/products', { codes: ['ADMIN_PRODUCTS_READ'], canSee: (path) => path === '/admin/products' });
  await waitFor(() => screen.getByText('Soft sole'));
  ['Approve', 'Reject', 'Send back', 'Change', 'Approve chosen'].forEach((name) => expect(screen.queryByRole('button', { name })).toBeNull());
  expect(screen.queryByRole('link', { name: /Services/ })).toBeNull();
  expect(api.fetchCatalog).toHaveBeenCalledTimes(1);
});

test('no old detail is lost', () => {
  const old = ['modelVariant', 'countryOfOrigin', 'warrantyPeriod', 'certifications', 'attributes', 'specifications', 'keywords', 'productLabel', 'videoLink', 'licenseCertificateId', 'accountCode', 'internalNotes', 'reviewRemarks', 'warehouseLocation', 'rackBinNumber', 'returnPolicy', 'shippingType', 'sku', 'hsnCode', 'productType'];
  const numbers = ['b2bPrice', 'costPrice', 'purchasePrice', 'profitMargin', 'discountPercent', 'lowStockAlert', 'reorderLevel', 'reorderQuantity', 'weight', 'minimumOrderQuantity'];
  const shownAll = JSON.stringify(groupsOf('PRODUCT', { ...Object.fromEntries(old.map((key) => [key, `text of ${key}`])), ...Object.fromEntries(numbers.map((key, i) => [key, 7001 + i])) }).groups).replace(/,/g, '');
  const low = shownAll.toLowerCase();
  old.forEach((key) => expect(low).toContain(`text of ${key.toLowerCase()}`));
  numbers.forEach((key, i) => expect(shownAll).toContain(String(7001 + i)));
});

test('a category can be chosen only at the last open level', () => {
  const at = (level, id, parentId, active = true) => ({ level, id, parentId, name: `${level} ${id}`, active });
  const rows = [at('INDUSTRY', 1, null), at('MAIN_CATEGORY', 1, 1), at('CATEGORY', 1, 1), at('SUB_CATEGORY', 1, 1), at('CATEGORY', 2, 1), at('CATEGORY', 3, 1, false), at('SUB_CATEGORY', 9, 3)];
  expect(categoryChoices(rows).map((one) => one.value)).toEqual(['SUB_CATEGORY-1', 'CATEGORY-2']);
});

test('an empty To check never opens, All opens in its place', async () => {
  items = items.filter((item) => item.state !== 'CHECK' && !item.changes.length);
  await open('/admin/products?show=check');
  expect(screen.getByRole('button', { name: /4\s*All/ })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: /0\s*To check/ })).toBeDisabled();
  expect(row('Item 3')).toBeInTheDocument();
});

test.each([['SENT_BACK', ['Reject', 'Approve']], ['REJECTED', ['Send back', 'Approve']], ['DRAFT', ['Send back', 'Approve']], ['SHOP_ONLY', ['Approve']], ['LIVE', ['Take off']]])('we can answer at any time: %s', async (state, names) => {
  items = [make(1, state)];
  await open('/admin/products/1');
  const box = within(document.querySelector('.cg-check'));
  expect(box.getAllByRole('button').map((button) => button.textContent)).toEqual(names);
  if (state === 'LIVE') return;
  await act(async () => { fireEvent.click(box.getByRole('button', { name: 'Approve' })); });
  if (state === 'SHOP_ONLY') {
    expect(api.answerCatalog).not.toHaveBeenCalled(); // it asks first
    await act(async () => { fireEvent.click(within(screen.getByText('Show Item 1 in the app?').parentElement.parentElement).getByRole('button', { name: 'Approve' })); });
  }
  expect(api.answerCatalog).toHaveBeenCalledWith('t', 'PRODUCT', 'APPROVE', [1]);
});

/* ---------------- add and edit ---------------- */

const level = (name, id, parentId, title) => ({ level: name, id, parentId, name: title, active: true });
const pick = (label, option) => { fireEvent.click(screen.getByRole('combobox', { name: label })); fireEvent.click([...document.querySelectorAll('.ss-option')].find((one) => one.textContent.includes(option))); };
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name) => act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
const saved = { ...full, userId: 5, productName: 'Kurti', sellingPrice: 100, mrp: 150, stockQuantity: 4, weight: 0.5, thumbnailImage: 'https://x/1.jpg', taxInclusive: true, shippingAvailable: true, isReturnable: true, category: { mainCategoryId: 1, categoryId: 2, categoryName: 'Shoes' }, dynamicAttributes: { material: 'Cotton', old_key: 'x', lead_time: '1 day' }, variants: [{ variantId: 7, variantName: 'L', barcode: '890', stockQuantity: 4, attributes: [{ key: 'size', value: 'L' }] }] };
const formData = () => {
  api.fetchCategoryRows.mockResolvedValue({ data: [level('INDUSTRY', 1, null, 'Fashion'), level('MAIN_CATEGORY', 1, 1, 'Footwear'), level('CATEGORY', 2, 1, 'Shoes'), level('CATEGORY', 3, 1, 'Bags')] });
  api.fetchPeople.mockResolvedValue({ data: [{ userId: 5, shopName: 'Radhe Fashion', phone: '9800000001', stage: 'RUNNING' }, { userId: 6, shopName: 'New shop', phone: '9800000002', stage: 'KYC' }] });
  api.listBrandOptions.mockResolvedValue({ data: { brands: [{ id: 1, brandName: 'Radhe', approvalStatus: 'APPROVED' }] } });
  api.listUoms.mockResolvedValue({ data: { uoms: [{ id: 3, uomName: 'Pieces' }] } });
  api.listAttributeDefinitions.mockResolvedValue({ data: { definitions: [{ id: 9, key: 'material', label: 'Material', options: { values: ['Cotton', 'Silk'] } }] } });
  api.listAttributeMappings.mockImplementation((_, filter) => Promise.resolve({ data: { mappings: String(filter.categoryId) === '2' ? [{ attributeKey: 'material', attributeId: 9, label: 'Material', dataType: 'ENUM', required: true, active: true }] : [] } }));
  api.createProduct.mockResolvedValue({ data: { product_id: 1 } });
  api.createService.mockResolvedValue({ data: { service_id: 1 } });
  api.updateProduct.mockResolvedValue({});
  api.reviewProductBrand.mockResolvedValue({});
  api.uploadBannerImages.mockResolvedValue({ data: { urls: ['https://x/new.jpg'] } });
  api.getProduct.mockResolvedValue({ data: saved });
};
const fill = async () => {
  type('Product name', 'Cotton kurti'); pick('Category', 'Shoes'); await act(async () => {});
  type('Selling price ₹', '899'); type('MRP ₹', '1299'); type('GST', '5'); type('Stock', '10'); type('About the product', 'Soft cotton'); type('Material', 'Silk');
  await act(async () => { fireEvent.change(document.getElementById('bf-photos'), { target: { files: [new File(['a'], 'a.jpg', { type: 'image/jpeg' })] } }); });
};

test('a new product is saved, its brand approved, and it goes live', async () => {
  formData();
  await open('/admin/products/create?businessId=5');
  await press('Save and make live');
  expect(screen.getByText('Type the name', { selector: 'small' })).toBeInTheDocument();
  expect(api.createProduct).not.toHaveBeenCalled();
  await fill(); type('Brand', 'Navi Brand');
  await press('Save and make live');
  const body = api.createProduct.mock.calls[0][1];
  expect(body).toMatchObject({ userId: 5, productName: 'Cotton kurti', sellingPrice: 899, mrp: 1299, gstRate: 5, stockQuantity: 10, mainCategoryId: 1, categoryId: 2, brandName: 'Navi Brand', dynamicAttributes: { material: 'Silk' }, thumbnailImage: 'https://x/new.jpg', approvalStatus: 'DRAFT' });
  expect(body.sku).toMatch(/^D/);
  expect(api.reviewProductBrand).toHaveBeenCalledWith('t', 1, { userId: 9, action: 'APPROVE' });
  expect(api.answerCatalog).toHaveBeenCalledWith('t', 'PRODUCT', 'APPROVE', [1]);
  expect(screen.getByRole('status')).toHaveTextContent('Cotton kurti is live.');
});

test('a shop without KYC gets a draft only, also without a photo', async () => {
  formData();
  await open('/admin/products/create?businessId=6');
  expect(screen.queryByRole('button', { name: 'Save and make live' })).toBeNull();
  type('Product name', 'X'); pick('Category', 'Bags'); await act(async () => {}); type('Selling price ₹', '10'); type('MRP ₹', '5'); type('GST', '5');
  await press('Save as draft');
  expect(api.createProduct).not.toHaveBeenCalled(); // the price is more than the MRP
  type('MRP ₹', '20');
  fireEvent.click(screen.getByLabelText('Add another after this'));
  await press('Save as draft');
  expect(api.createProduct).toHaveBeenCalledTimes(1);
  expect(api.answerCatalog).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Product name')).toHaveValue('');
  expect(screen.getByRole('status')).toHaveTextContent('X is saved as a draft.');
});

test('an edit sends only what changed and can approve in the same step', async () => {
  formData(); items = [make(1, 'SENT_BACK')];
  await open('/admin/products/1/edit');
  type('Selling price ₹', '90');
  expect(screen.getByText('Was: 100')).toBeInTheDocument();
  await press('Save and approve');
  expect(api.updateProduct).toHaveBeenCalledWith('t', 1, { userId: 9, sellingPrice: 90 });
  expect(api.answerCatalog).toHaveBeenCalledWith('t', 'PRODUCT', 'APPROVE', [1]);
});

test('price and stock of an MPOS product are saved in the MPOS, the rest here', async () => {
  formData(); items = [make(1, 'LIVE')];
  const was = api.fetchCatalogItem.getMockImplementation();
  api.fetchCatalogItem.mockImplementation(async (...args) => { const res = await was(...args); return { ...res, data: { ...res.data, fromErp: true } }; });
  api.updateShopItem.mockResolvedValue({});
  await open('/admin/products/1/edit');
  type('Selling price ₹', '90'); type('Stock', '12');
  await press('Save changes');
  expect(api.updateShopItem).toHaveBeenCalledWith('t', 1, { price: 90, stock: 12 });
  expect(api.updateProduct).not.toHaveBeenCalled();
  api.fetchCatalogItem.mockImplementation(was);
});

test('sizes that are MPOS items: price and stock go to each item, the rest stays here', async () => {
  formData(); items = [make(1, 'LIVE')];
  const was = api.fetchCatalogItem.getMockImplementation();
  const variants = [['7', '1 L', 100, 'APPROVED'], ['8', '5 L', 400, 'DELETED']].map(([variantId, value, sellingPrice, approvalStatus]) => ({ variantId, variantName: value, sellingPrice, mrp: 500, stockQuantity: 5, approvalStatus, fromErp: true, attributes: [{ key: 'size', value }] }));
  api.fetchCatalogItem.mockImplementation(async (...args) => { const res = await was(...args); return { ...res, data: { ...res.data, fromErp: true } }; });
  api.getProduct.mockResolvedValue({ data: { ...full, variants } });
  api.updateShopItem.mockClear(); api.updateShopItem.mockResolvedValue({});
  await open('/admin/products/1/edit');
  expect(screen.getByLabelText('Selling price ₹')).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: /Sizes and colours/ }));
  expect(screen.getByText('Hidden by the shop')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '+ Add a size or colour' })).not.toBeInTheDocument();
  type('Price of row 1', '90'); type('Stock of row 1', '9');
  await press('Save changes');
  expect(api.updateShopItem.mock.calls.map((call) => call.slice(1))).toEqual([[1, { sizeId: '7', price: 90, stock: 9 }]]);
  expect(api.updateProduct).not.toHaveBeenCalled();
  api.fetchCatalogItem.mockImplementation(was);
});

test('many are deleted at once, from every list, after a question', async () => {
  api.deleteProductsBulk.mockResolvedValue({ data: 2 });
  await open('/admin/products?show=all');
  expect(screen.getByRole('button', { name: 'Delete chosen' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Approve chosen' })).toBeNull();
  fireEvent.click(screen.getAllByLabelText('Choose Item 3')[0]); fireEvent.click(screen.getAllByLabelText('Choose Item 7')[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Delete 2' }));
  expect(api.deleteProductsBulk).not.toHaveBeenCalled();
  expect(screen.getByText('Delete 2 products?')).toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: 'Delete 2' }).pop()); });
  expect(api.deleteProductsBulk).toHaveBeenCalledWith('t', [3, 7]);
  expect(screen.getByRole('status')).toHaveTextContent('2 products deleted.');
});

test('services are deleted one by one, and one that fails is named', async () => {
  api.fetchCatalog.mockResolvedValue({ data: [make(1, 'LIVE', { kind: 'SERVICE' }), make(2, 'LIVE', { kind: 'SERVICE' })] });
  api.deleteService.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('Not found'));
  await open('/admin/services?show=all', { kind: 'SERVICE', codes: [...ALL, 'ADMIN_CATALOG_MANAGER_DELETE'] });
  fireEvent.click(screen.getByLabelText('Choose all on this page'));
  fireEvent.click(screen.getByRole('button', { name: 'Delete 2' }));
  await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: 'Delete 2' }).pop()); });
  expect(api.deleteService.mock.calls.map((call) => call[1])).toEqual([1, 2]);
  expect(screen.getByRole('status')).toHaveTextContent('1 service deleted.');
  expect(screen.getByText('Item 2: Not found')).toBeInTheDocument();
});

test('sizes keep their number and barcode, and fields of the old category go away', async () => {
  formData(); items = [make(1, 'LIVE')];
  await open('/admin/products/1/edit');
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: /Sizes and colours/ }));
  fireEvent.click(screen.getByRole('button', { name: '+ Add a size or colour' }));
  type('Size of row 2', 'XL'); type('Stock of row 2', '6');
  expect(document.getElementById('bf-stockQuantity')).toHaveValue('10');
  pick('Category', 'Bags'); await act(async () => {});
  await press('Save changes');
  const body = api.updateProduct.mock.calls[0][2];
  expect(body).toMatchObject({ stockQuantity: 10, categoryId: 3, applyToAllSubCategories: true, dynamicAttributes: { material: null, old_key: null } });
  expect(body.dynamicAttributes).not.toHaveProperty('lead_time');
  expect(body.variants).toHaveLength(2);
  expect(body.variants[0]).toMatchObject({ variantId: 7, variantName: 'L', barcode: '890', attributes: [{ key: 'size', value: 'L' }] });
  expect(body.variants[1]).toMatchObject({ variantName: 'XL', stockQuantity: 6, attributes: [{ key: 'size', value: 'XL' }] });
  expect(api.answerCatalog).not.toHaveBeenCalled();
});

test('a service can have its price on asking', async () => {
  formData(); items = [make(1, 'LIVE', { kind: 'SERVICE' })]; api.getService.mockResolvedValue({ data: {} });
  await open('/admin/services/create?businessId=5', { kind: 'SERVICE', codes: [...ALL, 'ADMIN_CATALOG_MANAGER_CREATE'] });
  type('Service name', 'AC repair'); pick('Category', 'Shoes'); type('How it is charged', 'ASK_QUOTE');
  expect(screen.queryByLabelText('Price ₹')).toBeNull();
  await act(async () => { fireEvent.change(document.getElementById('bf-photos'), { target: { files: [new File(['a'], 'a.jpg', { type: 'image/jpeg' })] } }); });
  await press('Save and make live');
  expect(api.createService.mock.calls[0][1]).toMatchObject({ userId: 5, serviceName: 'AC repair', pricingModel: 'ASK_QUOTE', basePrice: 0, serviceImageLogo: 'https://x/new.jpg', galleryImages: [], categoryId: 2, approvalStatus: 'DRAFT' });
  expect(api.answerCatalog).toHaveBeenCalledWith('t', 'SERVICE', 'APPROVE', [1]);
});
