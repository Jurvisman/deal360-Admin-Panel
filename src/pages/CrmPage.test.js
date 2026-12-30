import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import CrmPage from './CrmPage';
import { addCrmLead, fetchNoWhatsApp, fetchPopupCounts, setNoWhatsApp } from '../services/adminApi';
import { MemoryRouter } from 'react-router-dom';
import { announceTop20Winners, fetchCrmLeads, fetchTop20Contest, fetchTop20Leads, fetchTop20VoteCounts, fetchTop20Votes, fetchUnknownLeads, importUnknownLeads, updateCrmLead, updateTop20Lead, updateUnknownLead } from '../services/adminApi';

jest.mock('../services/adminApi', () => ({ addCrmLead: jest.fn(), fetchNoWhatsApp: jest.fn(), fetchPopupCounts: jest.fn(), setNoWhatsApp: jest.fn(), fetchCrmLeads: jest.fn(), updateCrmLead: jest.fn(), importMetaLeads: jest.fn(),
  announceTop20Winners: jest.fn(), fetchTop20Contest: jest.fn(), fetchTop20Leads: jest.fn(), fetchTop20VoteCounts: jest.fn(), fetchTop20Votes: jest.fn(),
  hideTop20Winners: jest.fn(), setTop20VoteCounted: jest.fn(), updateTop20Lead: jest.fn(), fetchUnknownLeads: jest.fn(), importUnknownLeads: jest.fn(), updateUnknownLead: jest.fn() }));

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
  fetchNoWhatsApp.mockResolvedValue({ data: [] });
  setNoWhatsApp.mockResolvedValue({});
  fetchPopupCounts.mockResolvedValue({ data: { today: { SEEN: 12, YES: 2, NOT_NOW: 8, NUMBER: 1 }, total: { SEEN: 340, YES: 41, NOT_NOW: 251, NUMBER: 19 } } });
  fetchUnknownLeads.mockResolvedValue({ data: [] });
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

test('the Website tab shows the counts of the popup, and works without them', async () => {
  const { unmount } = show();
  await screen.findByText('Ganesh Kirana');
  expect(screen.queryByText('Diva popup')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Website ?1/ }));
  expect((await screen.findByText('Not now')).parentElement.textContent).toBe('Not now2518');
  expect(screen.getByText('Said yes').parentElement.textContent).toBe('Said yes412');
  expect(screen.getByText('No answer').parentElement.textContent).toBe('No answer482');
  unmount();
  fetchPopupCounts.mockRejectedValue(new Error('down'));
  show();
  fireEvent.click(await screen.findByRole('button', { name: /^Website ?1/ }));
  expect(await screen.findByText('Patel Dairy')).toBeTruthy();
  expect(screen.queryByText('Diva popup')).toBeNull();
});

test('a follow-up asks what it is for, and the list can be filtered by it', async () => {
  updateCrmLead.mockImplementation(async (token, phone, changes) => ({ data: { ...LEADS[0], ...changes } }));
  show();
  await screen.findByText('Ganesh Kirana');
  fireEvent.click(screen.getByText('Ganesh Kirana'));
  const box = within(screen.getByRole('dialog'));
  expect(box.queryByText('What is the follow-up for?')).toBeNull();
  fireEvent.change(box.getByLabelText('Status'), { target: { value: 'FOLLOW_UP' } });
  updateCrmLead.mockClear();
  fireEvent.click(box.getByRole('button', { name: 'Save' }));
  expect(box.getByRole('alert').textContent).toBe('Choose what the follow-up is for');
  expect(updateCrmLead).not.toHaveBeenCalled();
  fireEvent.click(box.getByRole('button', { name: 'Get photos' }));
  fireEvent.click(box.getByRole('button', { name: 'MPOS' }));
  fireEvent.click(box.getByRole('button', { name: 'Other' }));
  fireEvent.change(box.getByLabelText('Write what it is for'), { target: { value: 'Price, and offer' } });
  await act(async () => { fireEvent.click(box.getByRole('button', { name: 'Save' })); });
  expect(updateCrmLead).toHaveBeenCalledWith('t', '9800000001', expect.objectContaining({ status: 'FOLLOW_UP', followUpFor: 'MPOS, Get photos, Price, and offer' }));
  expect(screen.getByText('MPOS, Get photos, Price, and offer')).toBeTruthy();
  const filter = (value) => fireEvent.change(screen.getByLabelText('Filter by status'), { target: { value } });
  filter('FOR:ERP');
  expect(screen.queryByText('Ganesh Kirana')).toBeNull();
  filter('FOR:MPOS');
  expect(screen.getByText('Ganesh Kirana')).toBeTruthy();
  expect(screen.queryByText('Patel Dairy')).toBeNull();
});

test('the order can be chosen in one list or on the column, and stays', async () => {
  localStorage.removeItem('deal360_crm_sort_known');
  const { container, unmount } = show();
  await screen.findByText('Ganesh Kirana');
  const names = () => [...container.querySelectorAll('.ml-name b')].map((b) => b.textContent);
  expect(names()).toEqual(['Ganesh Kirana', 'Patel Dairy']);
  fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'name:desc' } });
  expect(names()).toEqual(['Patel Dairy', 'Ganesh Kirana']);
  fireEvent.click(screen.getByText('Last came'));
  expect(screen.getByLabelText('Sort by').value).toBe('lastCameAt:desc');
  fireEvent.click(screen.getByText('Last came'));
  expect(names()).toEqual(['Patel Dairy', 'Ganesh Kirana']);
  unmount();
  show();
  await screen.findByText('Ganesh Kirana');
  expect(screen.getByLabelText('Sort by').value).toBe('lastCameAt:asc');
  localStorage.removeItem('deal360_crm_sort_known');
});

test('a lead can be added by hand, but not twice', async () => {
  addCrmLead.mockImplementation(async (token, lead) => ({ data: { ...lead, lastCameAt: '2026-12-30T10:00:00', visits: [visit('MANUAL', 'Added by our team')] } }));
  show();
  await screen.findByText('Ganesh Kirana');
  fireEvent.click(screen.getByRole('button', { name: '+ Add lead' }));
  const box = within(screen.getByRole('dialog'));
  const type = (label, value) => fireEvent.change(box.getByLabelText(label), { target: { value } });
  const save = () => act(async () => { fireEvent.click(box.getByRole('button', { name: 'Save lead' })); });
  await save();
  expect(box.getByRole('alert').textContent).toMatch(/10-digit/);
  type('Mobile number', '+91 98000 00001');
  expect(box.getByRole('status').textContent).toMatch(/Already in the CRM: Ganesh Kirana/);
  expect(box.getByRole('button', { name: 'Save lead' }).disabled).toBe(true);
  type('Mobile number', '098000 00077');
  await save();
  expect(box.getByRole('alert').textContent).toMatch(/shop name/);
  expect(addCrmLead).not.toHaveBeenCalled();
  type('Shop name', 'Maa Hardware');
  expect(box.queryByLabelText('Write how they came')).toBeNull();
  type('How they came', 'Other');
  type('Write how they came', ' Exhibition in Surat ');
  await save();
  expect(addCrmLead).toHaveBeenCalledWith('t', expect.objectContaining({ phone: '9800000077', shopName: 'Maa Hardware', cameBy: 'Exhibition in Surat', status: 'NEW' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByText('Maa Hardware is added.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /^Manual ?1/ }));
  expect(screen.getByText('Maa Hardware')).toBeTruthy();
  expect(screen.queryByText('Ganesh Kirana')).toBeNull();
});

test('saves what happened, by mobile number', async () => {
  show();
  fireEvent.click(await screen.findByText('Ganesh Kirana'));
  const box = within(screen.getByRole('dialog'));
  expect(box.queryByText(/leads center id/)).toBeNull();
  fireEvent.change(box.getByLabelText('Status'), { target: { value: 'DEMO_SCHEDULED' } });
  fireEvent.change(box.getByLabelText('Notes'), { target: { value: 'Demo on Monday' } });
  await act(async () => { fireEvent.click(box.getByRole('button', { name: 'Save' })); });
  expect(updateCrmLead).toHaveBeenCalledWith('t', '9800000001', { status: 'DEMO_SCHEDULED', nextFollowUpOn: '', followUpFor: '', assignedTo: '', notes: 'Demo on Monday' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByText('Demo fixed', { selector: '.t20l-chip' })).toBeTruthy();
});

test('a warning is shown before writing to someone who bought', async () => {
  show({ canEdit: false, canUpload: false, canEditContest: false });
  await screen.findByText('Patel Dairy');
  fireEvent.click(screen.getByRole('button', { name: 'WhatsApp Patel Dairy' }));
  expect(screen.getByText(/already bought a plan/)).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Open' }).getAttribute('href')).toBe('https://web.whatsapp.com/send?phone=919800000002&text=');
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  fireEvent.click(screen.getByText('Patel Dairy'));
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  expect(screen.queryByText('Upload CSV')).toBeNull();
});

test('one tap marks a number that is not on WhatsApp, and undo brings it back', async () => {
  fetchCrmLeads.mockResolvedValue({ data: [{ ...LEADS[0], status: 'WHATSAPP_SENT' }] });
  show();
  fireEvent.click(await screen.findByText('Ganesh Kirana'));
  const box = within(screen.getByRole('dialog'));
  await act(async () => { fireEvent.click(box.getByRole('button', { name: 'No WhatsApp?' })); });
  expect(setNoWhatsApp).toHaveBeenCalledWith('t', '9800000001', true);
  expect(updateCrmLead).toHaveBeenCalledWith('t', '9800000001', { status: 'NEW' });
  expect(screen.queryByRole('button', { name: 'WhatsApp Ganesh Kirana' })).toBeNull();
  await act(async () => { fireEvent.click(box.getByRole('button', { name: 'Undo' })); });
  expect(setNoWhatsApp).toHaveBeenLastCalledWith('t', '9800000001', false);
  expect(screen.getAllByRole('button', { name: 'WhatsApp Ganesh Kirana' }).length).toBeGreaterThan(0);
});

describe('the WhatsApp messages of the team', () => {
  const textOf = (name) => new URL(screen.getByRole('link', { name }).getAttribute('href')).searchParams.get('text');
  beforeEach(() => localStorage.clear());

  test('the WhatsApp button asks which one, and choosing it is remembered', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'WhatsApp Ganesh Kirana' }));
    expect(screen.getByText('Which message?')).toBeTruthy();
    expect(updateCrmLead).not.toHaveBeenCalled();
    expect(textOf('Send: Product details')).toContain('Namaste Ganesh Kirana');
    await act(async () => { fireEvent.click(screen.getByRole('link', { name: 'Send: Product details' })); });
    expect(updateCrmLead).toHaveBeenCalledWith('t', '9800000001', { whatsappOpened: 'true' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('keeps the text that was saved before there were several', async () => {
    localStorage.setItem('deal360_meta_lead_message', 'My own text for {name}');
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'WhatsApp Ganesh Kirana' }));
    expect(textOf('Send: Top 20 and launch')).toBe('My own text for Ganesh Kirana');
  });

  test('can be added, changed and deleted, and stay after a reload', async () => {
    const first = show();
    fireEvent.click(await screen.findByRole('button', { name: 'Messages' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add message' }));
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Demo' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Hi {name}, demo today?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    fireEvent.click(screen.getByRole('button', { name: /^Service details/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete it' }));
    first.unmount();
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'WhatsApp Ganesh Kirana' }));
    expect(textOf('Send: Demo')).toBe('Hi Ganesh Kirana, demo today?');
    expect(screen.queryByText('Service details')).toBeNull();
  });
});

test('a phone opens the WhatsApp app, a computer opens WhatsApp Web', async () => {
  const agent = jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Linux; Android 14) Chrome/140 Mobile');
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'WhatsApp Ganesh Kirana' }));
  expect(screen.getByRole('link', { name: 'Send: Top 20 and launch' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\/919800000001\?text=/);
  agent.mockRestore();
});

test('a call that was not received comes back the next day', async () => {
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
  show();
  fireEvent.click(await screen.findByText('Ganesh Kirana'));
  const box = within(screen.getByRole('dialog'));
  fireEvent.change(box.getByLabelText('Status'), { target: { value: 'NO_ANSWER' } });
  expect(box.getByLabelText('Next follow-up date').value).toBe(day(1));
  fireEvent.change(box.getByLabelText('Next follow-up date'), { target: { value: day(3) } });
  await act(async () => { fireEvent.click(box.getByRole('button', { name: 'Save' })); });
  expect(updateCrmLead).toHaveBeenCalledWith('t', '9800000001', { status: 'NO_ANSWER', nextFollowUpOn: day(3), followUpFor: '', assignedTo: '', notes: '' });
  expect(await screen.findByText('Call not received', { selector: '.t20l-chip' })).toBeTruthy();
});

test('an old server without the marks still shows the leads', async () => {
  fetchNoWhatsApp.mockRejectedValue(new Error('401'));
  show();
  expect(await screen.findByText('Ganesh Kirana')).toBeTruthy();
  expect(await screen.findByText('Top 20, 45 votes')).toBeTruthy();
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
  expect(updateCrmLead).toHaveBeenCalledWith('t', '9800000001', { status: 'DONE', notes: 'Asked for the price', assignedTo: '', nextFollowUpOn: '', followUpFor: '' });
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
    expect(link.getAttribute('href')).toContain('https://web.whatsapp.com/send?phone=919800000001&');
    expect(textOf(link)).toContain('Ganesh Kirana');
    expect(textOf(link)).toContain('/top20/shop/ganesh');
    expect(textOf(link)).not.toMatch(/[{}]/);
    expect(textOf(screen.getByRole('link', { name: 'Send: Top 20 product reminder' }))).toContain('Namaste Ganesh Kirana');
    expect(screen.queryByText('Top 20 and launch')).toBeNull();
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
    fireEvent.click(screen.getByRole('button', { name: 'Change the contest messages' }));
    fireEvent.change(screen.getByLabelText('Vote guide'), { target: { value: 'No link' } });
    expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Vote guide'), { target: { value: 'Vote here {link}' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(textOf(screen.getByRole('link', { name: 'Send: Vote guide' }))).toMatch(/^Vote here https:.*ganesh$/);
    expect(localStorage.getItem('deal360_top20_messages')).toContain('Vote here');
  });
});

describe('unknown leads', () => {
  const LIST = [
    { phone: '9700000001', shopName: 'Om Medical', city: 'Nikol', listName: 'shops.xlsx', status: 'NEW', createdAt: '2026-12-27T10:00:00' },
    { phone: '9700000002', name: 'Said no', listName: 'shops.xlsx', status: 'NOT_INTERESTED', createdAt: '2026-12-27T10:00:00' },
  ];
  const openList = async () => {
    fetchUnknownLeads.mockResolvedValue({ data: LIST });
    show();
    await screen.findByText('Ganesh Kirana');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^Unknown leads/ })); });
  };

  test('are apart from the known ones, with their own message', async () => {
    updateUnknownLead.mockResolvedValue({ data: { ...LIST[0], whatsappAt: '2026-12-27T11:00:00' } });
    await openList();
    expect(screen.queryByText('Ganesh Kirana')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'WhatsApp Om Medical' }));
    const link = screen.getByRole('link', { name: 'Send: Introduction' });
    expect(decodeURIComponent(link.getAttribute('href'))).toContain('નમસ્તે Om Medical');
    expect(decodeURIComponent(link.getAttribute('href'))).toContain('/reels/owners.mp4');
    expect(decodeURIComponent(link.getAttribute('href'))).not.toContain('Top 20');
    await act(async () => { fireEvent.click(link); });
    expect(updateUnknownLead).toHaveBeenCalledWith('t', '9700000001', { whatsappOpened: 'true' });
    expect(updateCrmLead).not.toHaveBeenCalled();
  });

  test('nobody who said no gets a message again', async () => {
    await openList();
    expect(screen.getByText('Do not message')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'WhatsApp Said no' })).toBeNull();
  });

  test('a file is shown first, then saved', async () => {
    importUnknownLeads.mockResolvedValue({ data: { added: 1, alreadyThere: 0, known: 1, unreadable: 0 } });
    global.TextDecoder = require('util').TextDecoder;
    await openList();
    const bytes = Uint8Array.from(Buffer.from('Shop,Mobile\nNew Shop,9700000003\nGanesh,9800000001\n'));
    await act(async () => { fireEvent.change(screen.getByLabelText('Upload Excel'), { target: { files: [{ name: 'new.csv', arrayBuffer: async () => bytes.buffer }] } }); });
    expect(importUnknownLeads).not.toHaveBeenCalled();
    expect(await screen.findByText('2 numbers found')).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Upload' })); });
    expect(importUnknownLeads).toHaveBeenCalledWith('t', 'new.csv', [expect.objectContaining({ phone: '9700000003', shopName: 'New Shop' }), expect.objectContaining({ phone: '9800000001' })]);
    expect(await screen.findByText('1 new number added. 1 left out: they already know Deal360.')).toBeTruthy();
  });

  test('an old server without this list does not stop the known leads', async () => {
    fetchUnknownLeads.mockRejectedValue(new Error('down'));
    show();
    expect(await screen.findByText('Ganesh Kirana')).toBeTruthy();
    expect(screen.queryByText('down')).toBeNull();
  });
});
