// Every detail of a product or service, in groups, for the view page. An empty one has no value.
import { dateTimeText } from './leadParts';
import { rupees } from './TodayCharts';

const isEmpty = (value) => value === null || value === undefined || String(value).trim() === '' || (Array.isArray(value) && !value.length);
export const words = (code) => { const text = String(code || '').replace(/_/g, ' ').trim(); const low = text === text.toUpperCase() ? text.toLowerCase() : text; return low.charAt(0).toUpperCase() + low.slice(1); };
const yes = (value) => (isEmpty(value) ? '' : value === true || /^(true|yes|1)$/i.test(value) ? 'Yes' : 'No');
const money = (value) => (Number(value) > 0 ? rupees(value) : '');
const some = (value, unit = '') => (Number(value) > 0 ? `${Number(value)}${unit}` : '');
const time = (value) => (value ? dateTimeText(/T[\d:.]+$/.test(value) ? `${value}Z` : value) : '');
const weight = (kg) => (Number(kg) > 0 ? (Number(kg) < 1 ? `${Math.round(kg * 1000)} g` : `${Number(kg)} kg`) : '');
const list = (value) => (Array.isArray(value) ? value.filter((one) => !isEmpty(one)).map((one) => (typeof one === 'object' ? JSON.stringify(one) : one)).join(', ') : value && typeof value === 'object' ? Object.entries(value).map(([key, one]) => `${words(key)}: ${one}`).join(', ') : typeof value === 'boolean' ? yes(value) : value);
const units = (all) => (all || []).map((one) => `${one.uomName || one.uomCode}${Number(one.conversionFactor) > 1 ? ` of ${Number(one.conversionFactor)}` : ''}${Number(one.pricePerUom) > 0 ? `, ${rupees(one.pricePerUom)}` : ''}`).join('; ');
/** Old products have these as JSON or as plain text. */
const parsed = (text) => { try { return list(JSON.parse(text)); } catch { return text; } };

const KNOWN = ['selling_style', 'selling_model', 'selling_unit', 'quantity_step', 'pack_quantity', 'pack_base_unit', 'pack_quantity_varies', 'lead_time', 'delivery_available', 'pickup_available', 'price_range', 'min_price', 'max_price', 'min', 'max', '_legacy'];

export const priceRange = (full) => {
  const more = full.dynamicAttributes || {};
  const range = more.price_range && typeof more.price_range === 'object' ? more.price_range : more;
  const low = Number(range.min_price ?? range.min); const high = Number(range.max_price ?? range.max);
  return low > 0 && high > 0 ? [low, high] : null;
};

const productGroups = (p, labels) => {
  const more = p.dynamicAttributes || {};
  const range = priceRange(p);
  return [
    ['Details', [
      ...Object.entries(more).filter(([key]) => !KNOWN.includes(key)).map(([key, value]) => [labels[key] || words(key), list(value)]),
      ['Model', p.modelVariant], ['Type', p.productType], ['Unit', p.baseUomName], ['HSN', p.hsnCode], ['Made in', p.countryOfOrigin], ['Warranty', p.warrantyPeriod],
      ['Certificates', parsed(p.certifications)], ['More details', parsed(p.attributes)], ['Specifications', parsed(p.specifications)],
    ]],
    ['Price', [
      ['Price from', range && rupees(range[0])], ['Price up to', range && rupees(range[1])], ['Wholesale price', money(p.b2bPrice)], ['Smallest order', some(p.minimumOrderQuantity)], ['Discount', some(p.discountPercent, '%')],
      ['Buying price', money(p.purchasePrice)], ['Cost price', money(p.costPrice)], ['Profit', some(p.profitMargin, '%')], ['Currency', p.currency === 'INR' ? 'Rupees' : p.currency],
      ['Sold how', words(more.selling_style)], ['Price type', words(more.selling_model)], ['Sold in', words(more.selling_unit)], ['Sold in steps of', list(more.quantity_step)],
      ['In one pack', [more.pack_quantity, more.pack_base_unit].filter(Boolean).join(' ')], ['Pack size changes', yes(more.pack_quantity_varies)], ['Units for buying', units(p.purchaseUoms)], ['Units for selling', units(p.salesUoms)],
    ]],
    ['Delivery and stock', [
      ['Delivery', yes(more.delivery_available ?? p.shippingAvailable)], ['Delivery type', words(p.shippingType)], ['Pickup from shop', yes(more.pickup_available)], ['Weight', weight(p.weight)], ['Big or heavy', yes(p.isBulky)],
      ['Ready in', list(more.lead_time)], ['Can be returned', yes(p.isReturnable)], ['Return rule', p.returnPolicy], ['Low stock alert', some(p.lowStockAlert)], ['Order again at', some(p.reorderLevel)], ['Order again how many', some(p.reorderQuantity)],
      ['Item code', p.sku], ['Rack', p.rackBinNumber], ['Godown', p.warehouseLocation],
    ]],
    ['Other', [
      ['Shown on the shop website', yes(p.websiteVisible)], ['Website category', [p.websiteCategoryName || p.merchantCategoryName, p.websiteSubcategoryName || p.merchantSubcategoryName].filter(Boolean).join(' / ')],
      ['Search words', p.keywords], ['Label', p.productLabel], ['Video', p.videoLink], ['Licence number', p.licenseCertificateId], ['Licence papers', list(p.licenseDocuments)], ['Account code', p.accountCode],
      ['Our note', p.internalNotes], ['Message to the shop', p.reviewRemarks || p.appListingRejectionReason], ['Sent to us', time(p.appListingRequestedAt)], ['Made on', time(p.createdOn)], ['Last change', time(p.updatedOn)], ['Seen by buyers', some(p.viewCount)], ['Product number', p.id],
    ]],
  ];
};

const serviceGroups = (s) => [
  ['Details', [
    ['Service type', words(s.serviceType)], ['Where', words(s.serviceLocationType)], ['Area', s.coverageArea], ['Distance', s.serviceRadiusKm ? `Up to ${s.serviceRadiusKm} km` : ''], ['Starts in', s.leadTime], ['Open', s.serviceAvailability],
    ['Urgent service', yes(s.emergencyAvailable)], ['Pickup and drop', yes(s.pickupDropAvailable)], ['For whom', s.targetAudience], ['Booking', words(s.bookingMode)],
  ]],
  ['Price', [['Price for', s.priceUnit], ['Bill made by', words(s.billingUnit)], ['Smallest order', some(s.minimumOrderQuantity)], ['Unit', s.serviceUom], ['Discount', some(s.discount, '%')], ['Extra charges', money(s.additionalCharges)]]],
  ['What the customer gets', [['Included', s.includedItems], ['Not included', s.excludedItems], ['Customer should keep ready', s.customerRequirements], ['Good points', s.keyFeatures], ['Tools used', s.toolsUsed], ['Why choose', s.whyChoose]]],
  ['Other', [['Papers', s.certificatesBrochures], ['Video', s.demoVideoPresentation], ['Message to the shop', s.reviewRemarks], ['Code', s.serviceCode], ['Made on', time(s.createdOn)], ['Last change', time(s.updatedOn)], ['Seen by buyers', some(s.viewCount)], ['Service number', s.serviceId]]],
];

/** [title, rows][] with the filled rows only, and the names of the empty ones. */
export const groupsOf = (kind, full, labels = {}) => {
  const all = kind === 'SERVICE' ? serviceGroups(full) : productGroups(full, labels);
  return {
    groups: all.map(([title, rows]) => [title, rows.filter((row) => !isEmpty(row[1]))]).filter((group) => group[1].length),
    empty: all.flatMap(([, rows]) => rows.filter((row) => isEmpty(row[1])).map((row) => row[0])),
  };
};
