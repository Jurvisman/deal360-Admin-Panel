import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import AdminShell from './AdminShell';

const nav = [{ title: 'Menu', items: [
  { key: 'today', path: '/admin/dashboard', label: 'Today', icon: 'home' },
  { key: 'crm', path: '/admin/crm', label: 'CRM', icon: 'users' },
  { key: 'merchants', label: 'Merchants', icon: 'shop', children: [{ path: '/admin/businesses', label: 'Businesses' }, { path: '/admin/support/kyc-assistance', label: 'KYC help' }] },
  { key: 'support', path: '/admin/support', label: 'Support', icon: 'help' },
] }];
const Where = () => { const at = useLocation(); return <p data-testid="at">{at.pathname + at.search}</p>; };
const open = (path, width, items = nav) => {
  window.innerWidth = width;
  return render(<MemoryRouter initialEntries={[path]}><AdminShell navItems={items} onLogout={() => {}} pageTitle="Old"><Where /></AdminShell></MemoryRouter>);
};

test('a page is active only in its own group', () => {
  open('/admin/support/kyc-assistance', 1440);
  const menu = within(screen.getByRole('navigation', { name: 'Admin menu' }));
  expect(menu.getByRole('button', { name: 'Merchants' })).toHaveClass('active');
  expect(menu.getByRole('link', { name: 'KYC help' })).toHaveClass('active');
  expect(menu.getByRole('link', { name: 'Support' })).not.toHaveClass('active');
});

test('search opens a page, and looks up a number in the CRM', () => {
  open('/admin/dashboard', 1440);
  const box = screen.getByRole('searchbox');
  fireEvent.change(box, { target: { value: 'kyc' } });
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(screen.getByTestId('at')).toHaveTextContent('/admin/support/kyc-assistance');
  fireEvent.change(box, { target: { value: '98000 00001' } });
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(screen.getByTestId('at')).toHaveTextContent('/admin/crm?q=98000%2000001');
});

test('on a phone the main pages are at the bottom and the rest is in More', () => {
  open('/admin/dashboard', 390);
  const bar = within(screen.getByRole('navigation', { name: 'Main pages' }));
  expect(bar.getAllByRole('link').map((a) => a.textContent)).toEqual(['Today', 'CRM', 'Merchants']);
  fireEvent.click(bar.getByRole('button', { name: 'More' }));
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Admin menu' })).getByRole('link', { name: 'Support' }));
  expect(screen.getByTestId('at')).toHaveTextContent('/admin/support');
  expect(screen.queryByRole('navigation', { name: 'Admin menu' })).toBeNull();
});

test('a person without permission for a page does not see it', () => {
  open('/admin/crm', 390, [{ title: 'Menu', items: [nav[0].items[1]] }]);
  expect(within(screen.getByRole('navigation', { name: 'Main pages' })).getAllByRole('link')).toHaveLength(1);
});
