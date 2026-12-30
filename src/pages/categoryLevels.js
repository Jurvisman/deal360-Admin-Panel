import {
  createCategory, createIndustry, createMainCategory, createSubCategory, deleteCategory, deleteIndustry, deleteMainCategory, deleteSubCategory,
  getCategoryDeleteImpact, getIndustryDeleteImpact, getMainCategoryDeleteImpact, getSubCategoryDeleteImpact,
  updateCategory, updateIndustry, updateMainCategory, updateSubCategory,
} from '../services/adminApi';

/** The four levels, from the widest. parent, image, icon and field are the names the server uses. */
export const LEVELS = [
  { key: 'INDUSTRY', label: 'Industry', one: 'industry', image: 'industryImage', icon: 'industryIcon', create: createIndustry, update: updateIndustry, remove: deleteIndustry, impact: getIndustryDeleteImpact },
  { key: 'MAIN_CATEGORY', label: 'Main category', one: 'main category', parent: 'industryId', image: 'imageUrl', icon: 'mainCategoryIcon', field: 'mainCategoryId', create: createMainCategory, update: updateMainCategory, remove: deleteMainCategory, impact: getMainCategoryDeleteImpact },
  { key: 'CATEGORY', label: 'Category', one: 'category', parent: 'mainCategoryId', image: 'imageUrl', icon: 'categoryIcon', field: 'categoryId', create: createCategory, update: updateCategory, remove: deleteCategory, impact: getCategoryDeleteImpact },
  { key: 'SUB_CATEGORY', label: 'Sub-category', one: 'sub-category', parent: 'categoryId', image: 'imageUrl', icon: 'subCategoryIcon', field: 'subCategoryId', create: createSubCategory, update: updateSubCategory, remove: deleteSubCategory, impact: getSubCategoryDeleteImpact },
];

export const levelIndex = (row) => LEVELS.findIndex((level) => level.key === row.level);
export const keyOf = (row) => `${row.level}-${row.id}`;
export const isPicture = (url) => /^https?:\/\//i.test(url || '');
const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

// The app has a "Home" industry that is only a page, not a real industry.
export const isHomePage = (row) => row.level === 'INDUSTRY' && same(row.name, 'home');

/** The rows straight under a parent, in the order of the app. No parent means the industries. */
export const childrenOf = (rows, parent) => {
  if (!parent) return rows.filter((row) => row.level === 'INDUSTRY');
  const next = LEVELS[levelIndex(parent) + 1];
  return next ? rows.filter((row) => row.level === next.key && row.parentId === parent.id) : [];
};

/** The row with everything above it, the industry first. */
export const chainOf = (rows, row) => {
  const chain = [];
  for (let at = row; at; ) {
    chain.unshift(at);
    const above = LEVELS[levelIndex(at) - 1]?.key;
    const parentId = at.parentId;
    at = above && rows.find((item) => item.level === above && item.id === parentId);
  }
  return chain;
};

export const things = (row) => [[row.products, 'product'], [row.services, 'service']]
  .filter(([n]) => n).map(([n, word]) => `${n.toLocaleString('en-IN')} ${word}${n === 1 ? '' : 's'}`).join(', ');

/** The small text at the end of a row. */
export const insideText = (rows, row) => {
  const children = childrenOf(rows, row).filter((item) => item.active).length;
  return children ? String(children) : things(row) || 'Empty';
};

const slug = (text) => String(text || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** The web address of a new row. The same name in two places needs two addresses. */
export const newPath = (rows, level, name, parent) => {
  const taken = new Set(rows.filter((row) => row.level === level).map((row) => String(row.path || '').toLowerCase()));
  const tries = [slug(name), `${slug(name)}-${slug(parent?.name)}`];
  for (let n = 2; n < 50; n += 1) tries.push(`${slug(name)}-${n}`);
  return `/${tries.find((text) => !text.endsWith('-') && !taken.has(`/${text}`))}`;
};

/** What is wrong with a name, or an empty text. */
export const nameMistake = (rows, level, name, parentId, id) => {
  const text = name.trim();
  if (text.length < 2) return 'Write the name';
  if (text.length > 150) return 'The name is too long';
  if (!slug(text)) return 'Write the name in English';
  // A main category name can be used only once in the whole app.
  const twin = rows.find((row) => row.level === level && row.id !== id && same(row.name, text) && (level === 'MAIN_CATEGORY' || row.parentId === parentId));
  if (!twin) return '';
  const where = chainOf(rows, twin).slice(0, -1).map((row) => row.name).join(' / ');
  return `${twin.name} is already there${where ? ` in ${where}` : ''}${twin.active ? '' : ', it is hidden'}`;
};

/** The list after a row is put where another one is. The server does the same with that position. */
export const putAt = (rows, row, target) => {
  const siblings = rows.filter((item) => item.level === row.level && item.parentId === row.parentId);
  const position = siblings.indexOf(target) + 1;
  const order = siblings.filter((item) => item !== row);
  order.splice(position - 1, 0, row);
  let n = 0;
  return { position, rows: rows.map((item) => (siblings.includes(item) ? order[n++] : item)) };
};
