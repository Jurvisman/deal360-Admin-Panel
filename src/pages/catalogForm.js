// Rules of the Add and Edit pages of products and services: fields, checks, and what is sent to the server.
import { photosOf } from './catalogParts';

const UNITS = ['Visit', 'Hour', 'Day', 'Project', 'Piece', 'Kg'].map((unit) => [unit, `One ${unit.toLowerCase()}`]);
export const PRICING = [['FIXED', 'Fixed price'], ['STARTING_FROM', 'Starting from'], ['PER_HOUR', 'Per hour'], ['PER_DAY', 'Per day'], ['PER_VISIT', 'Per visit'], ['PER_PIECE', 'Per piece'], ['PER_KG', 'Per kg'], ['ASK_QUOTE', 'Price on asking']];
export const UNIT_OF = { PER_HOUR: 'Hour', PER_DAY: 'Day', PER_VISIT: 'Visit', PER_PIECE: 'Piece', PER_KG: 'Kg' };
const GST = ['0', '3', '5', '12', '18', '28', '40'].map((rate) => [rate, `${rate}%`]);
const YES_NO = 'tick';

// [key, label, type, more]. Types: text, area, number, tick, select. `empty` is sent when a number is removed.
export const FIELDS = {
  PRODUCT: {
    name: ['productName', 'Product name', 'text', { max: 200, span: true }],
    about: ['shortDescription', 'About the product', 'area', { max: 500 }],
    price: [
      ['sellingPrice', 'Selling price ₹', 'number'], ['mrp', 'MRP ₹', 'number'], ['gstRate', 'GST', 'select', { options: GST }],
      ['stockQuantity', 'Stock', 'number', { whole: true, empty: 0 }], ['weight', 'Weight in kg', 'number', { empty: 0, start: '0.5' }],
    ],
    folds: [
      ['Wholesale and tax', 'For shops that buy many pieces', [
        ['b2bPrice', 'Wholesale price ₹', 'number'], ['minimumOrderQuantity', 'Smallest order', 'number', { whole: true, empty: 1 }], ['purchasePrice', 'Buying price ₹', 'number', { empty: 0 }],
        ['taxInclusive', 'GST is inside the price', YES_NO, { start: true }],
      ]],
      ['Delivery and return', 'Return rule, warranty and stock alert', [
        ['returnPolicy', 'Return rule', 'text'], ['warrantyPeriod', 'Warranty', 'text'], ['lowStockAlert', 'Alert when stock is below', 'number', { whole: true, empty: 0 }],
        ['shippingAvailable', 'Can be delivered', YES_NO, { start: true }], ['isReturnable', 'Can be returned', YES_NO, { start: true }], ['isBulky', 'Big or heavy', YES_NO],
      ]],
      ['More details', 'HSN, item code, unit and search words', [
        ['hsnCode', 'HSN', 'text', { max: 8 }], ['sku', 'Item code', 'text', { hint: 'Made by itself when empty' }], ['modelVariant', 'Model', 'text'],
        ['baseUomId', 'Unit', 'unit'], ['countryOfOrigin', 'Made in', 'text'], ['videoLink', 'Video link', 'text'],
        ['keywords', 'Search words', 'text', { wide: true }], ['longDescription', 'Long description', 'area'], ['internalNotes', 'Our own note, the shop does not see it', 'area'],
      ]],
    ],
  },
  SERVICE: {
    name: ['serviceName', 'Service name', 'text', { max: 200, span: true }],
    about: ['fullDescription', 'About the service', 'area'],
    price: [
      ['pricingModel', 'How it is charged', 'select', { options: PRICING, start: 'FIXED' }], ['basePrice', 'Price ₹', 'number'], ['priceUnit', 'Price for', 'select', { options: UNITS, start: 'Visit' }],
      ['taxRate', 'GST', 'select', { options: GST }], ['serviceDuration', 'Time taken', 'text', { hold: 'Like 2 hours' }],
      ['serviceLocationType', 'Where', 'select', { options: [['CUSTOMER_LOCATION', 'At the customer'], ['PROVIDER_LOCATION', 'At the shop'], ['REMOTE', 'Online'], ['BOTH', 'At both']], start: 'CUSTOMER_LOCATION' }],
      ['coverageArea', 'Area', 'text', { hold: 'Like Ahmedabad, Gandhinagar', span: true }],
    ],
    folds: [
      ['What the customer gets', 'Included, not included and good points', [
        ['includedItems', 'Included', 'area'], ['excludedItems', 'Not included', 'area'], ['customerRequirements', 'Customer should keep ready', 'area'], ['keyFeatures', 'Good points', 'area'],
      ]],
      ['More details', 'Type, start time, distance and tax', [
        ['serviceType', 'Service type', 'select', { options: [['ONSITE', 'At the customer'], ['WORKSHOP', 'At the workshop'], ['REMOTE', 'Online or by call'], ['PICKUP_DROP', 'Pickup and drop'], ['JOB_WORK', 'Labour or job work'], ['CONTRACT', 'Contract or yearly']] }],
        ['leadTime', 'Starts in', 'text', { hold: 'Like 1 day' }], ['serviceRadiusKm', 'Distance in km', 'number', { whole: true, empty: 0 }],
        ['minimumOrderQuantity', 'Smallest order', 'number', { empty: 1 }], ['additionalCharges', 'Extra charges ₹', 'number', { empty: 0 }], ['serviceAvailability', 'Open', 'text', { hold: 'Like 9 am to 8 pm' }],
        ['taxInclusive', 'GST is inside the price', YES_NO, { start: true }], ['emergencyAvailable', 'Urgent service', YES_NO], ['pickupDropAvailable', 'Pickup and drop', YES_NO],
        ['shortDescription', 'Short line', 'text', { wide: true }], ['whyChoose', 'Why choose this', 'area'], ['toolsUsed', 'Tools used', 'area'],
      ]],
    ],
  },
};
export const fieldsOf = (kind) => { const all = FIELDS[kind]; return [all.name, all.about, ...all.price, ...all.folds.flatMap((fold) => fold[2])]; };
export const priceKey = (kind) => (kind === 'SERVICE' ? 'basePrice' : 'sellingPrice');

/* ------------------------------- category fields ------------------------------- */

// The server keeps these beside the category fields. The app writes them, so they are left alone here.
const SYSTEM = ['_legacy', 'selling_style', 'selling_model', 'selling_unit', 'quantity_step', 'pack_quantity', 'pack_base_unit', 'pack_quantity_varies', 'lead_time', 'delivery_available', 'pickup_available',
  'is_retail_enabled', 'is_bulk_enabled', 'variant_listing_mode', 'variantListingMode', 'min_price', 'max_price', 'minPrice', 'maxPrice', 'price_range', 'priceRange'];
const asText = (value) => (value === null || value === undefined ? '' : Array.isArray(value) ? value.join(', ') : typeof value === 'object' ? JSON.stringify(value) : String(value));
const asValue = (text, type) => {
  if (type === 'NUMBER') return Number(text);
  if (type === 'BOOLEAN') return text === 'true';
  if (type === 'LIST') return text.split(',').map((one) => one.trim()).filter(Boolean);
  if (type === 'OBJECT') return JSON.parse(text);
  return text.trim();
};
/** The fields of one category, from the maps of its three levels. The lower level wins. */
export const categoryFields = (lists, definitions) => {
  const found = new Map();
  lists.flat().forEach((map) => { if (map?.attributeKey && map.active !== false) found.set(map.attributeKey, map); });
  return [...found.values()].map((map) => {
    const about = definitions.find((one) => one.id === map.attributeId) || {};
    const values = Array.isArray(about.options) ? about.options : about.options?.values;
    return { key: map.attributeKey, label: map.label || map.attributeKey, type: map.dataType || 'STRING', must: !!map.required, order: map.sortOrder || 0, options: (values || []).map(String), unit: about.unit };
  }).sort((a, b) => a.order - b.order);
};

/* ------------------------------- sizes ------------------------------- */

const lower = (text) => String(text || '').trim().toLowerCase();
/** Names of the size columns: the ones in use, and always Size and Color. */
export const sizeColumns = (sizes) => {
  const keys = [];
  sizes.forEach((size) => Object.keys(size.about).forEach((key) => { if (!keys.some((one) => lower(one) === lower(key))) keys.push(key); }));
  if (!keys.some((key) => lower(key) === 'size')) keys.unshift('Size');
  if (!keys.some((key) => /^colou?r$/.test(lower(key)))) keys.push('Color');
  return keys;
};
export const sizeValue = (size, column) => Object.entries(size.about).find(([key]) => lower(key) === lower(column))?.[1] || '';
export const newSize = (like) => ({ about: {}, name: '', price: like?.price || '', mrp: like?.mrp || '', stock: '', sku: '', photo: '' });
const sizeText = (size) => Object.values(size.about).map((one) => one.trim()).filter(Boolean).join(' / ');
const toSize = (size) => {
  const about = Object.fromEntries((size.attributes || []).filter((one) => one.key && one.value).map((one) => [one.key, String(one.value)]));
  return {
    id: size.variantId, name: size.variantName || '', about: Object.keys(about).length || !size.variantName ? about : { Size: size.variantName }, was: JSON.stringify(about),
    price: asText(size.sellingPrice), mrp: asText(size.mrp), stock: asText(size.stockQuantity), sku: size.sku || '', photo: size.thumbnailImage || '',
    ...(size.fromErp ? { inMpos: true, hidden: size.approvalStatus === 'DELETED' } : {}),
    barcode: size.barcode, lowStockAlert: size.lowStockAlert, photos: (size.images || []).map((one) => one.url).filter(Boolean),
  };
};
const sendSize = (size) => {
  const changed = size.was !== JSON.stringify(size.about);
  return {
    variantId: size.id, variantName: size.name && !changed ? size.name : sizeText(size), sku: size.sku.trim() || undefined, barcode: size.barcode || undefined, lowStockAlert: size.lowStockAlert ?? undefined,
    sellingPrice: size.price === '' ? undefined : Number(size.price), mrp: size.mrp === '' ? undefined : Number(size.mrp), stockQuantity: Number(size.stock || 0),
    thumbnailImage: size.photo || undefined, galleryImages: size.photo ? [...new Set([size.photo, ...(size.photos || [])])] : size.photos || [],
    attributes: Object.entries(size.about).filter(([, value]) => value.trim()).map(([key, value]) => ({ key, value: value.trim() })),
  };
};

/* ------------------------------- the form ------------------------------- */

/** What the form shows for a saved one, or an empty form. */
export const toForm = (kind, full) => {
  const form = Object.fromEntries(fieldsOf(kind).map(([key, , type, more = {}]) => {
    if (type === YES_NO) return [key, full ? full[key] ?? !!more.start : !!more.start];
    return [key, full ? asText(full[key]) : more.start || ''];
  }));
  const at = full?.category || {};
  form.category = at.subCategoryId ? `SUB_CATEGORY-${at.subCategoryId}` : at.categoryId ? `CATEGORY-${at.categoryId}` : '';
  form.photos = photosOf(full);
  if (kind === 'PRODUCT') {
    form.brandName = full?.brandName || '';
    form.more = Object.fromEntries(Object.entries(full?.dynamicAttributes || {}).filter(([key]) => !SYSTEM.includes(key)).map(([key, value]) => [key, asText(value)]));
    form.sizes = (full?.variants || []).map(toSize);
  }
  return form;
};
/** The same one again for a new product: without the codes that belong to the old one. */
export const copyOf = (kind, full) => {
  const form = toForm(kind, full);
  if (kind === 'PRODUCT') { form.sku = ''; form.sizes = form.sizes.map(({ inMpos, hidden, ...size }) => ({ ...size, id: undefined, barcode: undefined, sku: '' })); }
  return form;
};

const same = (a, b) => (typeof a === 'object' ? JSON.stringify(a) === JSON.stringify(b) : String(a ?? '').trim() === String(b ?? '').trim());
export const changedKeys = (before, form) => Object.keys(form).filter((key) => !same(before[key], form[key]));

/** The sizes that live in the MPOS of the shop and have another price or stock now, ready for the server. */
export const sizesInMpos = (before, form) => (form.sizes || []).filter((size) => size.inMpos).map((size) => {
  const old = before.sizes.find((one) => one.id === size.id) || {};
  const changed = ['price', 'mrp', 'stock'].filter((key) => size[key] !== '' && Number(size[key]) !== Number(old[key]));
  return changed.length ? { sizeId: size.id, ...Object.fromEntries(changed.map((key) => [key, Number(size[key])])) } : null;
}).filter(Boolean);
/** What of the sizes is not in MPOS: the words, the photo, the rows. */
export const sizesHere = (form) => (form.sizes || []).map(({ price, mrp, stock, ...size }) => (size.inMpos ? size : { ...size, price, mrp, stock }));

/** What is wrong or missing: { key: text }. Category fields are "more.key", sizes are "sizes". */
export const mistakes = (kind, form, fields = []) => {
  const found = {};
  const all = FIELDS[kind];
  const [price, asking] = [priceKey(kind), form.pricingModel === 'ASK_QUOTE'];
  if (!form[all.name[0]].trim()) found[all.name[0]] = 'Type the name';
  if (!form.category) found.category = 'Choose a category';
  if (!form.photos.length) found.photos = 'Add a photo';
  if (!(Number(form[price]) > 0) && !asking) found[price] = 'Type the price';
  if (kind === 'PRODUCT') {
    if (!(Number(form.mrp) > 0)) found.mrp = 'Type the MRP';
    else if (Number(form.sellingPrice) > Number(form.mrp)) found.sellingPrice = 'Price is more than the MRP';
    if (form.gstRate === '') found.gstRate = 'Choose the GST';
    if (form.stockQuantity === '') found.stockQuantity = 'Type the stock';
    if (!form.shortDescription.trim() && !form.longDescription.trim()) found.shortDescription = 'Write one line about it';
    if (form.b2bPrice && Number(form.b2bPrice) > Number(form.mrp)) found.b2bPrice = 'Wholesale price is more than the MRP';
    fields.forEach((field) => {
      const value = form.more[field.key] || '';
      if (field.must && !value.trim()) found[`more.${field.key}`] = `Fill in ${field.label}`;
      if (value && field.type === 'NUMBER' && Number.isNaN(Number(value))) found[`more.${field.key}`] = 'Type a number';
      if (value && field.type === 'OBJECT') { try { JSON.parse(value); } catch { found[`more.${field.key}`] = 'This text cannot be read'; } }
    });
    const seen = form.sizes.map((size) => lower(sizeText(size)));
    if (seen.some((text) => !text)) found.sizes = 'Each row needs a size or a colour';
    else if (new Set(seen).size < seen.length) found.sizes = 'Two rows are the same';
    else if (form.sizes.some((size) => Number(size.price || form.sellingPrice) > Number(size.mrp || form.mrp))) found.sizes = 'A price is more than its MRP';
  }
  return found;
};
/** A draft may miss these. The server needs the rest to save it. */
export const mayWait = (key) => ['photos', 'stockQuantity', 'shortDescription'].includes(key) || key.startsWith('more.');
/** On an edit only what was changed can stop the save. */
export const touched = (key, changed) => {
  if (key.startsWith('more.')) return changed.includes('more') || changed.includes('category');
  if (key === 'sellingPrice') return changed.includes('sellingPrice') || changed.includes('mrp');
  return changed.includes(key);
};

/** Only the given keys, ready for the server. */
export const toPayload = (kind, form, keys, { fields = [], chain, saved, full } = {}) => {
  const body = {};
  fieldsOf(kind).forEach(([key, , type, more = {}]) => {
    if (!keys.includes(key)) return;
    const value = form[key];
    if (type === YES_NO) body[key] = value;
    else if (type === 'number' || type === 'unit' || /^(gst|tax)Rate$/.test(key)) { if (value !== '') body[key] = Number(value); else if (more.empty !== undefined && saved) body[key] = more.empty; } else if (value.trim() || saved) body[key] = value.trim();
  });
  if (keys.includes('b2bPrice') && !Number(form.b2bPrice)) { delete body.b2bPrice; body.isBulkEnabled = false; }
  if (keys.includes('priceUnit')) body.billingUnit = form.priceUnit;
  if (form.pricingModel === 'ASK_QUOTE' && (keys.includes('pricingModel') || keys.includes('basePrice'))) body.basePrice = Number(form.basePrice || 0);
  if (keys.includes('photos')) { body[kind === 'SERVICE' ? 'serviceImageLogo' : 'thumbnailImage'] = form.photos[0] || ''; body.galleryImages = kind === 'SERVICE' ? form.photos.slice(1) : form.photos; }
  if (keys.includes('category') && chain) {
    const [, main, category, sub] = chain;
    Object.assign(body, { mainCategoryId: main.id, categoryId: category.id }, sub ? { subCategoryId: sub.id } : kind === 'PRODUCT' ? { applyToAllSubCategories: true } : {});
  }
  if (kind !== 'PRODUCT') return body;
  if (keys.includes('brandName') && (form.brandName.trim() || saved)) body.brandName = form.brandName.trim();
  if (keys.includes('more') || keys.includes('category')) {
    const more = {};
    fields.forEach(({ key, type }) => { const value = form.more[key] || ''; if (value.trim()) more[key] = asValue(value, type); else if (saved) more[key] = null; });
    // Fields of the old category are refused by the server, so they are taken away.
    if (saved) Object.keys(full?.dynamicAttributes || {}).forEach((key) => { if (!SYSTEM.includes(key) && !(key in more)) more[key] = null; });
    if (Object.keys(more).length) body.dynamicAttributes = more;
  }
  if (keys.includes('sizes') && (form.sizes.length || saved)) body.variants = form.sizes.map(sendSize);
  return body;
};
export const newCode = () => `D${Date.now().toString(36).toUpperCase()}`;
