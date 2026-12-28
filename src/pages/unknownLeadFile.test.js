import { deflateRawSync } from 'zlib';
import { DecompressionStream } from 'stream/web';
import { TextDecoder } from 'util';
import { readUnknownLeads } from './unknownLeadFile';

beforeAll(() => { Object.assign(global, { DecompressionStream, TextDecoder }); });

// A small .xlsx, packed the way Excel does it.
const xlsx = (files) => {
  const parts = [];
  const list = [];
  let at = 0;
  Object.entries(files).forEach(([name, text]) => {
    const data = deflateRawSync(Buffer.from(text));
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(at, 42);
    parts.push(head, Buffer.from(name), data);
    list.push(entry, Buffer.from(name));
    at += 30 + name.length + data.length;
  });
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, ...list, end]);
};
const fileOf = (name, content) => {
  const bytes = Uint8Array.from(Buffer.from(content));
  return { name, arrayBuffer: async () => bytes.buffer };
};
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';

test('reads Excel: a title on top, an empty cell, numbers saved as numbers, and two sheets', async () => {
  const file = xlsx({
    'xl/sharedStrings.xml': `<sst ${NS}><si><t>Shop list 2026</t></si><si><t>Sr No</t></si><si><t>Shop Name</t></si><si><t>Owner Name</t></si><si><t>Mobile No.</t></si><si><t>City</t></si><si><r><t>શ્રી </t></r><r><t>કિરાણા</t></r></si><si><t>Ravi</t></si><si><t>Shop Type</t></si><si><t>Kirana</t></si></sst>`,
    'xl/worksheets/sheet1.xml': `<worksheet ${NS}><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c></row>`
      + '<row r="3"><c r="A3" t="s"><v>1</v></c><c r="B3" t="s"><v>2</v></c><c r="C3" t="s"><v>3</v></c><c r="D3" t="s"><v>4</v></c><c r="E3" t="s"><v>5</v></c><c r="F3" t="s"><v>8</v></c></row>'
      + '<row r="4"><c r="A4"><v>1</v></c><c r="B4" t="s"><v>6</v></c><c r="D4"><v>9.8765432099999998E9</v></c><c r="E4" t="inlineStr"><is><t>Surat</t></is></c><c r="F4" t="s"><v>9</v></c></row>'
      + '<row r="5"><c r="A5"><v>2</v></c><c r="C5" t="s"><v>7</v></c><c r="D5" t="str"><v>079-26580000</v></c></row></sheetData></worksheet>',
    'xl/worksheets/sheet2.xml': `<worksheet ${NS}><sheetData><row r="1"><c r="A1" t="s"><v>7</v></c><c r="B1"><v>9123456789</v></c></row></sheetData></worksheet>`,
  });
  expect(await readUnknownLeads(fileOf('shops.xlsx', file))).toEqual({
    leads: [
      { phone: '9876543210', name: '', shopName: 'શ્રી કિરાણા', city: 'Surat', details: 'Shop Type: Kirana' },
      { phone: '9123456789', name: 'Ravi', shopName: '', city: '', details: '' },
    ],
    unreadable: 1,
    repeated: 0,
  });
});

test('reads CSV: two numbers in a cell, a repeated number, and a GST number that is not a mobile', async () => {
  const csv = 'GST Number,Business,Contact Person,Contact Number,Area\n24ABCDE1234F1Z5,Om Medical,Meena,98765 43210 / 9123456789,Nikol\n,Again,Meena,+91-9876543210,\n';
  const { leads, repeated } = await readUnknownLeads(fileOf('a.csv', csv));
  expect(leads).toEqual([{ phone: '9876543210', name: 'Meena', shopName: 'Om Medical', city: 'Nikol', details: 'GST Number: 24ABCDE1234F1Z5' }]);
  expect(repeated).toBe(1);
});

test('leaves out landlines and keeps mobiles written in many ways', async () => {
  const csv = 'Name,Phone\nA,079-26580000\nB,(0261) 2345678\nC,07926580000\nD,+91 79 2658 0000\nE,09876543211\nF,098765 43212\nG,+91 98765 43213\nH,7926 512345\n';
  const { leads, unreadable } = await readUnknownLeads(fileOf('a.csv', csv));
  expect(leads.map((lead) => lead.phone)).toEqual(['9876543211', '9876543212', '9876543213', '7926512345']);
  expect(unreadable).toBe(4);
});

test('says what is wrong with the file', async () => {
  await expect(readUnknownLeads(fileOf('a.csv', 'Name,Phone\nRavi,12345\n'))).rejects.toThrow('No mobile number');
  await expect(readUnknownLeads(fileOf('a.xlsx', 'not excel'))).rejects.toThrow('could not be opened');
  await expect(readUnknownLeads(fileOf('a.xls', ''))).rejects.toThrow('old Excel');
});
