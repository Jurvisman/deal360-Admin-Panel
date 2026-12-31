import { TextDecoder, TextEncoder } from 'util';
import { DecompressionStream } from 'stream/web';
import fs from 'fs';
import { countOf, excelFile, findPlace, inGroups, leavesOf, newLine, photoName, placesOf, readExcel, readText, splitSizes, toServer, wrongIn } from './quickAdd';

beforeAll(() => { Object.assign(global, { TextDecoder, TextEncoder, DecompressionStream }); });

const P = (industry, main, category, sub, m, c, s) => ({ industry, main, category, sub: sub || null, mainCategoryId: m, categoryId: c, subCategoryId: s || null });
const RICE = P('Grocery', 'Staples', 'Atta, Rice & Dal', 'Rice', 1, 2, 3);
const ALL = [P('Grocery', 'Staples', 'Atta, Rice & Dal', null, 1, 2), RICE, P('Grocery', 'Staples', 'Atta, Rice & Dal', 'Dal', 1, 2, 4), P('Grocery', 'Staples', 'Honey', null, 1, 5), P('Beauty', 'Skin care', 'Honey', null, 6, 7)];

test.each([
  ['Basmati Rice 1 kg 120 mrp 135', 'Basmati Rice 1 kg', '120', '135', ''],
  ['Wagh Bakri Tea 250 g - ₹140/-', 'Wagh Bakri Tea 250 g', '140', '', ''],
  ['[30/12/26, 10:11:05 AM] Sanjay Parmar: Bath Soap, pack of 4 = 115 (MRP 130)', 'Bath Soap, pack of 4', '115', '130', ''],
  ['30/12/2026, 10:11 am - Sanjay: *Honey 500g* Rs. 1,210', 'Honey 500g', '1210', '', ''],
  ['3) Loose Salt 1kg 18 rs stock 40', 'Loose Salt 1kg', '18', '', '40'],
  ['બાસમતી ચોખા 1 કિલો ૧૨૦', 'બાસમતી ચોખા 1 કિલો', '120', '', ''],
  ['MRP 60 Price 55 Cookies 200 gm', 'Cookies 200 gm', '55', '60', ''],
  ['Soap pack of 4', 'Soap pack of 4', '', '', ''],
  ['LED Bulb 9W 85.50', 'LED Bulb 9W', '85.50', '', ''],
])('reads %s', (text, name, price, mrp, stock) => {
  expect(readText(text)).toEqual([expect.objectContaining({ name, price, mrp, stock })]);
});

test('skips what is not a product, and takes a price from the line below', () => {
  expect(readText('<Media omitted>\nimage omitted\n9825011234\n\nhttps://x.in/a\nToor Dal\n₹160\nGhee 1 L\n600\nmrp 640').map((l) => [l.name, l.price, l.mrp])).toEqual([['Toor Dal', '160', ''], ['Ghee 1 L', '600', '640']]);
});

test('finds a category only when it is sure', () => {
  const places = leavesOf(ALL);
  expect(places).toHaveLength(4);
  expect(findPlace(' RICE ', places).place).toBe(RICE);
  expect(findPlace('Staples > Atta, Rice & Dal > Rice', places).place).toBe(RICE);
  expect(findPlace('honey', places).choices).toHaveLength(2);
  expect(findPlace('honey', placesOf(places, 'Grocery, Dairy')).place.main).toBe('Staples');
  expect(findPlace('Atta, Rice & Dal', places).choices.map((p) => p.sub)).toEqual(['Rice', 'Dal']);
  expect(findPlace('Chokha', places)).toEqual({});
  expect(findPlace('Chokha', places, { chokha: RICE }).place).toBe(RICE);
  expect(placesOf(places, 'Steel')).toHaveLength(4);
});

test('reads the file we make, and says when a file is not ours', async () => {
  const made = excelFile(leavesOf(ALL));
  if (process.env.XLSX_OUT) fs.writeFileSync(process.env.XLSX_OUT, made);
  expect(await readExcel(made.buffer)).toEqual({ lines: [], problems: [] });
  await expect(readExcel(new ArrayBuffer(4))).rejects.toThrow('could not be read');
  if (!process.env.XLSX_DEMO) return;
  const bytes = fs.readFileSync(process.env.XLSX_DEMO);
  const { lines, problems } = await readExcel(new Uint8Array(bytes).buffer);
  expect(problems).toEqual([]);
  expect(lines).toHaveLength(6);
  expect(lines[0]).toMatchObject({ name: 'Basmati Rice 1 kg', price: '120', mrp: '135', gst: '5', categoryText: 'Rice', marketplace: true });
  expect(photoName(lines[0].photoName)).toBe('rice');
  expect(lines[5].price).toBe('');
});

test('says what is missing', () => {
  expect(wrongIn(newLine({ name: 'A', price: '10', mrp: '9' }), '')).toEqual({ mrp: 'Less than the price', gst: 'Choose' });
  expect(wrongIn(newLine({ name: 'A', price: '10' }), '5')).toEqual({});
});

test('sizes at the end of the name make one product, a size alone stays in the name', () => {
  const lines = splitSizes(readText('Foam Shampoo 100 ml 110\nBasmati Rice 5 kg 600\nfoam shampoo 5 L 1800\nTea (250 g) 140\nTea 1 kg 500\nLED Bulb 9 W 80'));
  expect(lines.map((line) => [line.name, line.size, line.price])).toEqual([
    ['Foam Shampoo', '100 ml', '110'], ['Basmati Rice 5 kg', '', '600'], ['foam shampoo', '5 L', '1800'], ['Tea', '250 g', '140'], ['Tea', '1 kg', '500'], ['LED Bulb 9 W', '', '80'],
  ]);
  expect(countOf(lines)).toBe(4);
  const place = { mainCategoryId: 1, categoryId: 2 };
  const shown = inGroups([{ ...lines[0], photo: 'a.jpg' }, lines[1], { ...lines[2], place }, newLine({ name: 'Foam Shampoo', size: '100 ML', price: '1' })]);
  expect(shown.map((line) => [line.size, line.follows, line.photo, line.place, line.twice])).toEqual([
    ['100 ml', false, 'a.jpg', place, false], ['5 L', true, 'a.jpg', place, false], ['100 ML', true, 'a.jpg', place, true], ['', undefined, '', null, undefined],
  ]);
  expect(wrongIn(shown[2], '18').size).toBe('This size is there twice');
  expect(toServer(shown[1], '18')).toMatchObject({ name: 'foam shampoo', size: '5 L', photo: 'a.jpg', categoryId: 2 });
  expect(toServer(lines[1], '18').size).toBeNull();
});
