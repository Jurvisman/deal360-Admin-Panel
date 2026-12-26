import { fireEvent, render, screen } from '@testing-library/react';
import DataTableCards, { cardLayout } from './DataTableCards';

const cols = (...headers) => headers.map((header) => ({ key: header.toLowerCase().replace(/\W/g, ''), header }));

test('puts each column in its place', () => {
  const layout = cardLayout([{ key: 'select', header: <input type="checkbox" readOnly /> }, ...cols('Sr. No.', 'Image', 'Code', 'Name', 'Price', 'Status', 'Actions')]);
  expect([layout.check.key, layout.image.key, layout.title.key, layout.actions.key]).toEqual(['select', 'image', 'name', 'actions']);
  expect(layout.rest.map((c) => c.header)).toEqual(['Status', 'Code', 'Price']);
});

test('uses the first column when there is no name', () => {
  expect(cardLayout(cols('Return ID', 'Order ID', 'Buyer')).title.header).toBe('Return ID');
});

test('hides the extra details, and opening them does not open the row', () => {
  const onRowClick = jest.fn();
  const columns = cols('Name', 'A', 'B', 'C', 'D', 'E', 'F');
  const row = { id: 1, name: 'Shree Kirana', a: 'one', b: 'two', c: 'three', d: 'four', e: 'five', f: 'six' };
  render(<DataTableCards columns={columns} rows={[row]} keyExtractor={(r) => r.id} onRowClick={onRowClick} onSort={() => {}} />);
  expect(screen.queryByText('six')).toBeNull();
  fireEvent.click(screen.getByText('Show 2 more'));
  expect(screen.getByText('six')).toBeTruthy();
  expect(onRowClick).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Shree Kirana'));
  expect(onRowClick).toHaveBeenCalledWith(row);
});
