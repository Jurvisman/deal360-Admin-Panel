import { cleanAnswers, indiaTime, indianMobile, isAdReport, readLeads, shortAnswers } from './metaLeadFile';

const NOW = new Date(2026, 11, 26, 12);

test('reads the Ads Manager file: tabs, "p:" numbers and a question in Gujarati', () => {
  const file = '\uFEFFid\tcreated_time\tad_id\tad_name\tcampaign_name\tform_name\tis_organic\tplatform\tતમારી_પોતાની_દુકાન_છે?\tfull_name\tphone_number\tlead_status\n'
    + 'l:123\t2026-12-25T06:33:12-06:00\tag:1\tDemo Reel\tTop20\tTop20 Form\tfalse\tig\tહા\tRavi "Test"\tp:+919876543210\tCREATED\n';
  expect(readLeads(file)).toEqual([{
    phone: '9876543210', name: 'Ravi "Test"', formName: 'Top20 Form', adName: 'Demo Reel', answers: 'તમારી પોતાની દુકાન છે?: હા', receivedAt: '2026-12-25T18:03:12',
  }]);
});

test('reads a Leads Centre file: commas, quotes and a line break in a cell', () => {
  const file = 'Created,Name,Email,Source,Form,Channel,Stage,Owner,Labels,Phone,Secondary Phone Number,WhatsApp Number\r\n'
    + '12/25/2026 6:33pm,"Tiffin, ""Best""\nService",,Paid,Top20 Form,Facebook,Intake,Unassigned,,+91 98765 43210,,\r\n'
    + ',No phone,,Paid,,,,,,,,\r\n';
  const [lead, broken] = readLeads(file);
  expect(lead).toEqual({ phone: '9876543210', name: 'Tiffin, "Best"\nService', formName: 'Top20 Form', adName: '', answers: '', receivedAt: '2026-12-25T18:33:00' });
  expect(broken.phone).toBe('');
});

test('finds the number when its column has another name, and does not take an id for it', () => {
  const [lead] = readLeads('id,Contact,Name\n9876543210123456,9876501234,Asha\n');
  expect(lead.phone).toBe('9876501234');
});

test('mobile numbers', () => {
  expect(indianMobile("'09876543210")).toBe('9876543210');
  expect(indianMobile('9.19877E+11')).toBe('');
  expect(indianMobile('+14155550123')).toBe('');
});

test('dates', () => {
  expect(indiaTime('25/12/2026 18:33', NOW)).toBe('2026-12-25T18:33:00');
  expect(indiaTime('12/11/2026 12:05 am', NOW)).toBe('2026-12-11T00:05:00');
  expect(indiaTime('2026-12-25 18:33:10', NOW)).toBe('2026-12-25T18:33:10');
  expect(indiaTime('yesterday', NOW)).toBe('');
});

test('knows the ad report from a lead file', () => {
  expect(isAdReport('"Reporting starts","Reporting ends","Campaign name",Results,Reach,"Amount spent (INR)"\n2026-11-26,2026-12-25,Top20,25,3741,610.21\n')).toBe(true);
  expect(isAdReport('id\tcreated_time\tcampaign_name\tfull_name\tphone_number\n')).toBe(false);
});

test("leaves out Meta's own id and shortens the answers", () => {
  const [lead] = readLeads('Leads Center ID,Name,Phone,તમારી દુકાન છે?\n1726425265503504,Asha,9876543210,ઘરેથી કરું છું\n');
  expect(lead.answers).toBe('તમારી દુકાન છે?: ઘરેથી કરું છું');
  const old = `leads center id: 1726425265503504\n${lead.answers}\ncity: Surat`;
  expect(cleanAnswers(old)).toBe(`${lead.answers}\ncity: Surat`);
  expect(shortAnswers(old)).toBe('ઘરેથી કરું છું · Surat');
  expect(shortAnswers(null)).toBe('');
});
