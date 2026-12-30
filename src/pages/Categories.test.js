import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import * as api from '../services/adminApi';
import CategoriesPage from './CategoriesPage';
import { childrenOf, nameMistake, newPath, putAt } from './categoryLevels';

jest.mock('../services/adminApi');
const LEVELS = ['INDUSTRY', 'MAIN_CATEGORY', 'CATEGORY', 'SUB_CATEGORY'];
const ALL = [...LEVELS.flatMap((level) => ['CREATE', 'READ', 'UPDATE', 'DELETE'].map((action) => `ADMIN_${level}_${action}`)), 'ADMIN_DYNAMIC_FIELDS_UPDATE'];
const row = (n, id, parentId, name, more) => ({ level: LEVELS[n], id, parentId, name, image: '', icon: 'shirt', path: `/${name.toLowerCase()}`, active: true, products: 0, services: 0, fields: 0, ...more });
const rows = [
  row(0, 1, null, 'Home'), row(0, 2, null, 'Fashion', { products: 42 }), row(0, 3, null, 'Grocery'),
  row(1, 1, 2, 'Footwear', { products: 42 }), row(1, 2, 2, 'Men'), row(1, 3, 2, 'Jewellery', { active: false }),
  row(2, 1, 1, 'Sports', { products: 42, path: '/old-sports' }), row(2, 2, 1, 'Boots'), row(2, 3, 2, 'Boots', { path: '/boots-men' }),
  row(3, 1, 1, 'Running', { products: 42, services: 1 }),
];
const open = async (at, { codes = ALL } = {}) => {
  render(<MemoryRouter initialEntries={[at ? `/?at=${at}` : '/']}><CategoriesPage token="t" canSee={() => true} allowedActions={new Set(codes)} /></MemoryRouter>);
  await act(async () => {});
};
const list = (name) => within(screen.getByRole('region', { name }));

beforeEach(() => {
  jest.resetAllMocks();
  api.fetchCategoryRows.mockResolvedValue({ data: rows });
  api.listAttributeMappings.mockImplementation((_, by) => Promise.resolve({ data: { mappings: by.categoryId ? [{ id: 9, attributeId: 5, label: 'Size', required: false, filterable: true, active: true }] : [] } }));
  ['updateCategory', 'createCategory', 'placeCategory', 'updateAttributeMapping', 'deleteCategory'].forEach((name) => api[name].mockResolvedValue({ data: { id: 77 } }));
  api.getCategoryDeleteImpact.mockResolvedValue({ data: { counts: {} } });
});

test('nothing is chosen at first, and a tap opens what is inside', async () => {
  await open();
  expect(screen.queryByText('Home')).not.toBeInTheDocument();
  expect(document.querySelector('[aria-current]')).toBeNull();
  expect(screen.getByText('Choose an industry')).toBeInTheDocument();
  fireEvent.click(list('Industry').getByText('Fashion'));
  expect(list('Main category').getByText('Footwear')).toBeInTheDocument();
  expect(screen.queryByText('Jewellery')).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Show hidden (1)'));
  expect(list('Main category').getByText('Jewellery')).toBeInTheDocument();
  fireEvent.click(list('Main category').getByText('Footwear'));
  fireEvent.click(list('Category').getByText('Sports'));
  await act(async () => {});
  expect(list('Sub-category').getByText('42 products, 1 service')).toBeInTheDocument();
});

test('saving keeps the web address, the place and the parent', async () => {
  await open('CATEGORY-1');
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sports shoes' } });
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(api.updateCategory).toHaveBeenCalled());
  expect(api.updateCategory).toHaveBeenCalledWith('t', 1, { name: 'Sports shoes', imageUrl: '', categoryIcon: 'shirt', active: 1, path: '/old-sports', mainCategoryId: 1 });
});

test('a new category goes under the chosen place, with its own web address', async () => {
  await open('MAIN_CATEGORY-2');
  fireEvent.click(screen.getByText('Add in Men'));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'boots' } });
  fireEvent.click(screen.getByText('Add category'));
  expect(screen.getByRole('alert')).toHaveTextContent('Boots is already there in Fashion / Men');
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Running' } });
  fireEvent.click(screen.getByText('Add category'));
  await waitFor(() => expect(api.createCategory).toHaveBeenCalledWith('t', { name: 'Running', imageUrl: '', categoryIcon: '', active: 1, path: '/running', mainCategoryId: 2, hasSubCategory: 1 }));
});

test('moving goes through the safe way, and a used one cannot be deleted', async () => {
  await open('CATEGORY-1');
  fireEvent.click(screen.getByText('Move'));
  const box = within(screen.getByRole('dialog'));
  expect(box.getByText('Everything inside goes with it: 1 sub-category, 42 products.')).toBeInTheDocument();
  fireEvent.change(box.getByRole('combobox'), { target: { value: '2' } });
  fireEvent.click(box.getByText('Move'));
  await waitFor(() => expect(api.placeCategory).toHaveBeenCalledWith('t', 'CATEGORY', 1, { parentId: 2 }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  fireEvent.click(screen.getByText('Delete'));
  await act(async () => {});
  const ask = within(screen.getByRole('dialog'));
  expect(ask.getByText('Sports cannot be deleted')).toBeInTheDocument();
  expect(ask.queryByText('Delete')).not.toBeInTheDocument();
  fireEvent.click(ask.getByText('Hide it'));
  await waitFor(() => expect(api.updateCategory.mock.calls[0][2].active).toBe(0));
  expect(api.deleteCategory).not.toHaveBeenCalled();
});

test('an empty one is deleted only after the check', async () => {
  await open('CATEGORY-2');
  fireEvent.click(screen.getByText('Delete'));
  expect(within(screen.getByRole('dialog')).getByText('Delete', { selector: 'button' })).toBeDisabled();
  await act(async () => {});
  fireEvent.click(within(screen.getByRole('dialog')).getByText('Delete', { selector: 'button' }));
  await waitFor(() => expect(api.deleteCategory).toHaveBeenCalledWith('t', 2));
});

test('seller fields can be changed, and what was typed is not lost by a wrong tap', async () => {
  await open('CATEGORY-1');
  fireEvent.click(await screen.findByText('Size'));
  fireEvent.click(screen.getByLabelText('Must fill'));
  await waitFor(() => expect(api.updateAttributeMapping).toHaveBeenCalledWith('t', 9, { required: true }));
  await act(async () => {});
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sport' } });
  const ask = jest.spyOn(window, 'confirm').mockReturnValue(false);
  fireEvent.click(list('Category').getByText('Boots'));
  expect(ask).toHaveBeenCalled();
  expect(screen.getByLabelText('Name')).toHaveValue('Sport');
  ask.mockRestore();
});

test('someone who may only look gets no buttons', async () => {
  await open('CATEGORY-1', { codes: ['ADMIN_CATEGORY_READ'] });
  ['Save', 'Move', 'Delete', 'Add in Footwear', 'Bulk import', 'Add'].forEach((text) => expect(screen.queryByText(text)).not.toBeInTheDocument());
});

test('order, names and addresses', () => {
  const [, fashion, grocery] = rows;
  const next = putAt(rows, grocery, fashion);
  expect(next.position).toBe(2); // Home is still number 1
  expect(childrenOf(next.rows).map((item) => item.name)).toEqual(['Home', 'Grocery', 'Fashion']);
  expect(putAt(rows, fashion, grocery).position).toBe(3);
  expect(newPath(rows, 'CATEGORY', 'Boots', { name: 'Kids' })).toBe('/boots-kids');
  expect(nameMistake(rows, 'MAIN_CATEGORY', 'jewellery', 3)).toBe('Jewellery is already there in Fashion, it is hidden');
  expect(nameMistake(rows, 'CATEGORY', 'Boots', 1, 2)).toBe('');
  expect(nameMistake(rows, 'CATEGORY', 'જૂતા', 1)).toBe('Write the name in English');
});
