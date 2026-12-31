// Shared rules of the Add business and Edit business pages: fields, checks, and what is sent to the server.
import { createUserAccount, updateBusinessAccount, updateBusinessProfile } from '../services/adminApi';

export const SELLS_TO = [['B2C', 'Customers'], ['B2B', 'Other shops'], ['BOTH', 'Both']];
export const ENTITY = { HOME_BASED: 'Home business', SHOP: 'Shop without GST', MSME: 'MSME / Udyam', GST: 'Business with GST', COMPANY: 'Company' };
export const PAPERS = [
  ['aadhaarFrontDocUrl', 'Aadhaar front'], ['aadhaarBackDocUrl', 'Aadhaar back'], ['panDocUrl', 'PAN card'], ['gstDocUrl', 'GST certificate'],
  ['udyamDocUrl', 'Udyam certificate'], ['businessProofDocUrl', 'Business proof'], ['addressProofDocUrl', 'Address proof'], ['bankProofDocUrl', 'Bank proof'],
];
export const OWNER = ['ownerName', 'email', 'whatsappNumber'];
export const ADDRESS = ['address', 'postalCode', 'stateCode', 'cityCode', 'plotNo', 'area', 'landmark'];
export const KYC = ['businessEntityType', 'gstNumber', 'businessPan', 'aadhaar', 'udyam', ...PAPERS.map(([key]) => key)];
export const BANK = ['accountHolderName', 'bankName', 'accountNumber', 'ifscCode', 'sellerUpiId'];
export const MORE = ['hours', 'description', 'website', 'logo', 'galleryImages'];
export const LABELS = {
  ownerName: 'Owner name', email: 'Email', whatsappNumber: 'WhatsApp number', businessName: 'Shop name', industry: 'Industry', businessSegment: 'Sells to',
  address: 'Address', postalCode: 'Pincode', stateCode: 'State', cityCode: 'City', plotNo: 'Shop or plot number', area: 'Area', landmark: 'Landmark',
  businessEntityType: 'Business type', gstNumber: 'GST number', businessPan: 'PAN', aadhaar: 'Aadhaar number', udyam: 'Udyam number',
  accountHolderName: 'Name in the bank', bankName: 'Bank name', accountNumber: 'Account number', ifscCode: 'IFSC', sellerUpiId: 'UPI ID',
  hours: 'Opening hours', description: 'About the shop', website: 'Website', logo: 'Logo', galleryImages: 'Shop photos', ...Object.fromEntries(PAPERS),
};
export const FIELDS = [...OWNER, 'businessName', 'industry', 'businessSegment', ...ADDRESS, ...KYC, ...BANK, ...MORE];

// The server empties these when they are missing in a save, so every save sends them again.
const ALWAYS = [
  'businessName', 'businessSegment', 'businessType', 'udyam', 'address', 'formattedAddress', 'postalCode', 'countryCode', 'stateCode', 'cityCode',
  'placeId', 'plotNo', 'landmark', 'area', 'timeZone', 'mapLink', 'latitude', 'longitude', 'logo', 'website', 'nature', 'branchAddress', 'description', 'experience',
  'hours', 'serviceArea', 'serviceRadius', 'modeOfService', 'paymentMethods', 'refundPolicy', 'serviceHighlights', 'languagesSupported', 'licenseNumber',
  'accountHolderName', 'bankName', 'accountNumber', 'ifscCode', 'razorpayKey', 'sellerUpiId', 'operatingAddressSameAsRegistered',
];

export const segmentOf = (value) => {
  const text = String(value || '').toUpperCase();
  if (/BOTH/.test(text) || (/B2B/.test(text) && /B2C/.test(text))) return 'BOTH';
  return /B2B/.test(text) ? 'B2B' : /B2C/.test(text) ? 'B2C' : '';
};

/** What the form shows for a saved profile, or an empty form. */
export const toForm = (profile = {}) => Object.fromEntries(FIELDS.map((key) => {
  if (key === 'galleryImages') return [key, profile.galleryImages || []];
  return [key, key === 'businessSegment' ? segmentOf(profile.businessSegment) : String(profile[key] ?? '')];
}));

const same = (a, b) => (Array.isArray(a) ? JSON.stringify(a) === JSON.stringify(b) : String(a).trim() === String(b).trim());
export const changedKeys = (before, form) => FIELDS.filter((key) => !same(before[key], form[key]));

const PATTERNS = {
  email: [/^\S+@\S+\.\S+$/, 'This email is not complete'],
  whatsappNumber: [/^[6-9]\d{9}$/, 'Type 10 digits, starting with 6, 7, 8 or 9'],
  postalCode: [/^[1-9]\d{5}$/, 'A pincode has 6 digits'],
  gstNumber: [/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[\dA-Z]$/, 'This is not a right GST number (15 letters and digits)'],
  businessPan: [/^[A-Z]{5}\d{4}[A-Z]$/, 'This is not a right PAN, like ABCDE1234F'],
  aadhaar: [/^\d{12}$/, 'An Aadhaar number has 12 digits'],
  ifscCode: [/^[A-Z]{4}0[A-Z\d]{6}$/, 'This is not a right IFSC, like SBIN0001234'],
  accountNumber: [/^\d{9,18}$/, 'A bank account number has 9 to 18 digits'],
  sellerUpiId: [/^[\w.-]+@[\w.-]+$/, 'A UPI ID looks like name@bank'],
};
export const PHONE = /^[6-9]\d{9}$/;
const CAPITALS = ['gstNumber', 'businessPan', 'ifscCode'];
const DIGITS = { whatsappNumber: 10, postalCode: 6, aadhaar: 12, accountNumber: 18 };

/** Cleans a typed value: capitals for GST, PAN and IFSC, digits only for numbers. */
export const cleaned = (key, value) => {
  if (CAPITALS.includes(key)) return value.toUpperCase().replace(/\s/g, '');
  return DIGITS[key] ? value.replace(/\D/g, '').slice(0, DIGITS[key]) : value;
};

/** Mistakes in the given fields. Old saved values that nobody touched never stop a save. */
export const mistakes = (form, keys, before) => {
  const found = {};
  if (!form.businessName.trim()) found.businessName = 'Type the shop name';
  if (keys.includes('ownerName') && !form.ownerName.trim()) found.ownerName = 'Type the owner name';
  // The server keeps the old number when it gets an empty one, so do not pretend that it was removed.
  if (before) ['gstNumber', 'businessPan'].forEach((key) => { if (before[key] && !form[key].trim()) found[key] = 'It can be changed, but not removed'; });
  keys.forEach((key) => {
    const [pattern, text] = PATTERNS[key] || [];
    if (pattern && form[key].trim() && !pattern.test(form[key].trim())) found[key] = text;
  });
  return found;
};

/** The whole profile with the changes in it, ready for the server. */
export const toPayload = (profile, form, changed) => {
  const payload = {};
  ALWAYS.forEach((key) => { if (profile?.[key] !== undefined) payload[key] = profile[key]; });
  changed.forEach((key) => {
    const value = form[key];
    payload[key] = typeof value === 'string' ? value.trim() : value;
  });
  payload.businessName = form.businessName.trim();
  payload.businessSegment = form.businessSegment || undefined; // the server refuses the old spellings
  payload.countryCode = payload.countryCode || 'IN';
  if (['address', 'stateCode', 'cityCode'].some((key) => changed.includes(key))) {
    // The old point on the map belongs to the old address. The server finds the new one.
    ['placeId', 'latitude', 'longitude', 'mapLink'].forEach((key) => delete payload[key]);
    payload.formattedAddress = payload.address;
  }
  if (changed.includes('businessSegment')) delete payload.businessType; // it was a type of the old group
  return payload;
};

const save = async (token, userId, payload) => {
  try {
    await updateBusinessProfile(token, userId, payload);
  } catch (error) {
    if (!payload.businessType || !/businessType|business type/i.test(error.message)) throw error;
    // An old type that is no longer in the list. The rest must still be saved.
    await updateBusinessProfile(token, userId, { ...payload, businessType: undefined });
  }
};

/** Saves the changes. The login name follows the owner name, when this admin may change accounts. */
export const saveBusiness = async (token, userId, profile, form, changed, canRename) => {
  await save(token, userId, toPayload(profile, form, changed));
  if (canRename && changed.includes('ownerName')) await updateBusinessAccount(token, userId, { name: form.ownerName.trim() });
};

/** How long a plan can be given for: [months, text] of each choice, or null when the plan has its own fixed length. */
/** Plans the team can give. "Can be bought in the app" is about the app only: the plan of the Plans page stays here when it is off. */
export const canGivePlan = (plan) => plan.user_type === 'BUSINESS'
  && (Number(plan.is_active) === 1 || (plan.created_by === 'Plans page' && plan.plan_name === 'Marketplace + MPOS'));

export const planTimes = (plan) => {
  const offers = !!plan?.duration_pricing_enabled;
  if (!plan || (!offers && Number(plan.duration_months) > 1)) return null;
  return [1, 3, 6, 12].map((n) => {
    const off = offers ? Number(plan[`duration_${n}m_discount_percent`]) || 0 : 0;
    const free = offers ? Number(plan[`duration_${n}m_bonus_months`]) || 0 : 0;
    const fixed = offers ? Number(plan[`duration_${n}m_price`]) : n === 12 && Number(plan.yearly_price);
    const amount = fixed || Number(plan.price) * n * (1 - off / 100);
    return [n, `${n} ${n === 1 ? 'month' : 'months'}${free && !fixed ? ` + ${free} free` : ''}, ₹${Math.round(amount).toLocaleString('en-IN')}`];
  });
};

/** Makes the login account. The profile is saved after it, with saveBusiness. */
/** withoutOtp: the owner is not there. They accept the terms themselves when they confirm the shop in the app. */
export const createAccount = async (token, phone, form, withoutOtp = false) => {
  const response = await createUserAccount(token, {
    name: form.ownerName.trim(), number: phone, userType: 'BUSINESS', role: 'BUSINESS', ...(withoutOtp ? { withoutOtp: true } : { termsAccepted: true }), timeZone: 'Asia/Kolkata',
    businessGeneral: { businessName: form.businessName.trim(), phoneNumber: phone, industry: form.industry || undefined, type: form.businessSegment || undefined },
  });
  const id = response?.data?.id;
  if (!id) throw new Error('The account was not made. Try again.');
  return id;
};

const letters = (text) => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** Two names count as the same when one is a part of the other: "Radhe Fashion" and "RADHE FASHION PVT LTD". */
export const sameName = (a, b) => {
  const [x, y] = [letters(a), letters(b)];
  return !!x && !!y && (x.includes(y) || y.includes(x));
};
export const lastFour = (value) => (value ? `ending ${String(value).slice(-4)}` : '');
export const initialsOf = (name) => String(name || '').trim().split(/\s+/).map((word) => word[0] || '').slice(0, 2).join('').toUpperCase();
export const isPdf = (url) => /\.pdf(\?|$)/i.test(url || '');
