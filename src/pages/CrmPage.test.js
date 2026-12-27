import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import CrmPage from './CrmPage';
import { MemoryRouter } from 'react-router-dom';
import { announceTop20Winners, fetchCrmLeads, fetchTop20Contest, fetchTop20Leads, fetchTop20VoteCounts, fetchTop20Votes, updateCrmLead, updateTop20Lead } from '../services/adminApi';

jest.mock('../services/adminApi', () => ({ fetchCrmLeads: jest.fn(), updateCrmLead: jest.fn(), importMetaLeads: jest.fn(),
  announceTop20Winners: jest.fn(), fetchTop20Contest: jest.fn(), fetchTop20Leads: jest.fn(), fetchTop20VoteCounts: jest.fn(), fetchTop20Votes: jest.fn(),
  hideTop20Winners: jest.fn(), setTop20VoteCounted: jest.fn(), updateTop20Lead: jest.fn() }));

const visit = (source, what, details = '') => ({ source, what, at: '2026-12-25T10:00:00', details });
const LEADS = [
  { phone: '9800000001', shopName: 'Ganesh Kirana', status: 'NEW', lastCameAt: '2026-12-25T10:00:00', visits: [visit('META', 'Facebook / Instagram ad', 'leads center id: 17\ncity: Surat'), visit('APP', 'Partner form in the app')] },
  { phone: '9800000002', name: 'Patel Dairy', status: 'DONE', paid: true, lastCameAt: '2026-12-20T10:00:00', visits: [visit('WEBSITE', 'Bought a plan', 'Payment: PAID')] },
];

const SHOPS = [
  { id: 5, type: 'SHOP', phone: '9800000001', shopName: 'Ganesh Kirana', shopType: 'Kirana', area: 'Maninagar', slug: 'ganesh', contest: 'APPROVED', status: 'NEW', phoneVerified: true, createdAt: '2026-12-25T10:00:00' },
  { id: 6, type: 'DEMO', phone: '9800000003', name: 'Only a demo', status: 'NEW', createdAt: '2026-12-25T10:00:00' },
];
const show = (props) => render(<MemoryRouter><CrmPage token="t" canEdit canUpload canEditContest {...props} /></MemoryRouter>);

beforeEach(() => {
  fetchTop20Leads.mockResolvedValue({ data: SHOPS });
  fetchTop20VoteCounts.mockResolvedValue({ data: { 5: 45 } });
  fetchTop20Votes.mockResolvedValue({ data: [] });
  fetchTop20Contest.mockResolvedValue({ data: { closesAt: '2026-12-26T00:00:00', closed: true, announced: false, winners: [{ id: 5, shopName: 'Ganesh Kirana', area: 'Maninagar', phone: '9800000001', votes: 45 }] } });
  updateTop20Lead.mockImplementation(async (token, id, changes) => ({ data: { ...SHOPS.find((l) => l.id === id), ...changes } }));
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  fetchCrmLeads.mockResolvedValue({ data: LEADS });
  updateCrmLead.mockImplementation(async (token, phone, changes) => ({ data: { ...LEADS.find((l) => l.phone === phone), ...changes } }));
});

test('the tabs show where people came from', async () => {
  show();
  await screen.findByText('Ganesh Kirana');
  fireEvent.click(screen.getByRole('button', { name: /^App ?1/ }));
  expect(screen.queryByText('Patel Dairy')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Website ?1/ }));
  expect(screen.queryByText('Ganesh Kirana')).toBeNull();
  expect(screen.getByText('Paid')).toBeTruthy();
});

test('saves what happened, by mobile number', async () => {
  show();
  fireEvent.click(await screen.findByText('Ganesh Kirana'));
  const box = within(screen.getByRole('dialog'));
  expect(box.queryByText(/leads center id/)).toBeNull();
  fireEvent.change(box.getByLabelText('Status'), { target: { value: 'DEMO_SCHEDULED' } });
  fireEvent.change(box.getByLabelText('Notes'), { target: { value: 'Demo on Monday' } });
  await act(async () => { fireEvent.click(box.getByRole('button', { name: 'Save' })); });
  expect(updateCrmLead).toHaveBeenCalledWith('t', '9800000001', { status: 'DEMO_SCHEDULED', nextFollowUpOn: '', assignedTo: '', notes: 'Demo on Monday' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByText('Demo fixed', { selector: '.t20l-chip' })).toBeTruthy();
});

test('someone who bought does not get the message that sells the plan', async () => {
  show({ canEdit: false, canUpload: false, canEditContest: false });
  await screen.findByText('Patel Dairy');
  expect(screen.getByRole('link', { name: 'WhatsApp Patel Dairy' }).getAttribute('href')).toBe('https://wa.me/919800000002?text=');
  fireEvent.click(screen.getByText('Patel Dairy'));
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  expect(screen.queryByText('Upload CSV')).toBeNull();
});

test('a contest shop has its votes on the card', async () => {
  show();
  expect(await screen.findByText('Top 20, 45 votes')).toBeTruthy();
});

test('a broken contest list does not stop the leads', async () => {
  fetchTop20Leads.mockRejectedValue(new Error('down'));
  show();
  expect(await screen.findByText('Ganesh Kirana')).toBeTruthy();
});

test('the Top 20 tab has only shops, the CRM status, and saves it for the whole person', async () => {
  fetchCrmLeads.mockResolvedValue({ data: [{ ...LEADS[0], status: 'CALLED', notes: 'Asked for the price' }, LEADS[1]] });
  show();
  await screen.findByText('Top 20, 45 votes');
  fireEvent.click(screen.getByRole('button', { name: /^Top 20 ?1/ }));
  expect(await screen.findByText('45 votes')).toBeTruthy();
  expect(screen.queryByText('Only a demo')).toBeNull();
  expect(screen.queryByText('Demo requests')).toBeNull();
  expect(screen.getByText('Called', { selector: '.t20l-chip' })).toBeTruthy();
  fireEvent.click(screen.getByText('Ganesh Kirana'));
  const box = within(screen.getByRole('dialog'));
  expect(box.getByLabelText('Notes').value).toBe('Asked for the price');
  fireEvent.change(box.getByLabelText('Status'), { target: { value: 'DONE' } });
  await act(async () => { fireEvent.click(box.getByRole('button', { name: 'Save' })); });
  expect(updateTop20Lead).toHaveBeenCalledWith('t', 5, expect.objectContaining({ shopName: 'Ganesh Kirana', status: 'DONE' }));
  expect(updateCrmLead).toHaveBeenCalledWith('t', '9800000001', { status: 'DONE', notes: 'Asked for the price', assignedTo: '', nextFollowUpOn: '' });
});

test('winners are announced from the Top 20 tab', async () => {
  show();
  fireEvent.click(await screen.findByRole('button', { name: /^Top 20/ }));
  fireEvent.click(await screen.findByRole('button', { name: 'Announce winners' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Show on website' })); });
  expect(announceTop20Winners).toHaveBeenCalledWith('t');
});

describe('WhatsApp messages of the Top 20 tab', () => {
  const openTab = async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: /^Top 20/ }));
  };
  const textOf = (link) => new URL(link.getAttribute('href')).searchParams.get('text');
  const voting = (closed) => fetchTop20Contest.mockResolvedValue({ data: { closesAt: '2026-12-31T23:59:59', closed, announced: false, winners: [] } });

  beforeEach(() => localStorage.clear());

  test('the vote guide has the shop link, and opening it is remembered', async () => {
    voting(false);
    updateTop20Lead.mockResolvedValue({ data: { ...SHOPS[0], voteGuideAt: '2026-12-27T10:00:00' } });
    await openTab();
    fireEvent.click(await screen.findByRole('button', { name: 'WhatsApp Ganesh Kirana' }));
    const link = screen.getByRole('link', { name: 'Send: Vote guide' });
    expect(link.getAttribute('href')).toContain('https://wa.me/919800000001?');
    expect(textOf(link)).toContain('Ganesh Kirana');
    expect(textOf(link)).toContain('/top20/shop/ganesh');
    expect(textOf(link)).not.toMatch(/[{}]/);
    await act(async () => { fireEvent.click(link); });
    expect(updateTop20Lead).toHaveBeenCalledWith('t', 5, { whatsappOpened: 'VOTE_GUIDE' });
    expect(screen.getByRole('link', { name: 'Send again: Vote guide' })).toBeTruthy();
  });

  test('no voting link before the OTP or after voting', async () => {
    voting(false);
    fetchTop20Leads.mockResolvedValue({ data: [{ ...SHOPS[0], contest: null, slug: null }] });
    await openTab();
    fireEvent.click(await screen.findByRole('button', { name: 'WhatsApp Ganesh Kirana' }));
    expect(screen.queryByRole('link', { name: /Vote guide/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Send: Thank you' })).toBeTruthy();
  });

  test('a winner gets the right prize, and no vote guide', async () => {
    voting(true);
    fetchTop20Leads.mockResolvedValue({ data: [{ ...SHOPS[0], winnerRank: 1 }] });
    await openTab();
    fireEvent.click(await screen.findByRole('button', { name: 'WhatsApp Ganesh Kirana' }));
    expect(textOf(screen.getByRole('link', { name: 'Send: Winner' }))).toContain('Marketplace + MPOS free for 1 year');
    expect(screen.queryByRole('link', { name: /Vote guide/ })).toBeNull();
  });

  test('a changed message is used and kept', async () => {
    voting(false);
    await openTab();
    fireEvent.click(await screen.findByRole('button', { name: 'WhatsApp Ganesh Kirana' }));
    fireEvent.click(screen.getByRole('button', { name: 'Change these messages' }));
    fireEvent.change(screen.getByLabelText('Vote guide'), { target: { value: 'No link' } });
    expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Vote guide'), { target: { value: 'Vote here {link}' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(textOf(screen.getByRole('link', { name: 'Send: Vote guide' }))).toMatch(/^Vote here https:.*ganesh$/);
    expect(localStorage.getItem('deal360_top20_messages')).toContain('Vote here');
  });
});
