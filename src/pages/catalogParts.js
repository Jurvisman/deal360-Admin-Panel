// Shared by the Products page and the page of one product or service.
import { useCallback, useEffect, useState } from 'react';
import { SearchableSelect } from '../components';
import { answerCatalog, fetchCatalogItem, fetchCategoryRows, getProduct, getService, updateProduct, updateService } from '../services/adminApi';
import { LEVELS, chainOf, childrenOf } from './categoryLevels';
import { Dialog } from './leadParts';
import { rupees } from './TodayCharts';

export const STATES = {
  CHECK: ['To check', ''], LIVE: ['Live', 'is-green'], SENT_BACK: ['Sent back', ''], REJECTED: ['Rejected', 'is-red'], DRAFT: ['Draft', ''], SHOP_ONLY: ['Only in MPOS', ''],
};
export const needsCheck = (item) => item.state === 'CHECK' || item.changes.length > 0;
/** Our answers that make sense now. We may approve at any time, also what the shop did not send. */
export const answersFor = (item, may) => {
  const list = needsCheck(item) ? ['REJECT', 'REQUEST_CHANGES', 'APPROVE']
    : { LIVE: ['REQUEST_CHANGES'], SENT_BACK: ['REJECT', 'APPROVE'], REJECTED: ['REQUEST_CHANGES', 'APPROVE'], DRAFT: ['REQUEST_CHANGES', 'APPROVE'], SHOP_ONLY: ['APPROVE'] }[item.state];
  return list.filter((answer) => may[answer]);
};
export const answerName = (answer, item) => (answer === 'APPROVE' ? 'Approve' : answer === 'REJECT' ? 'Reject' : item.state === 'LIVE' && !needsCheck(item) ? 'Take off' : 'Send back');
/** Where a thing that stops Approve can be corrected. */
export const fixOf = (item, problems, may) => {
  if (!problems.length) return null;
  if (problems.every((text) => /^KYC/.test(text))) return ['Check KYC', `/admin/businesses/${item.shopId}?tab=kyc`];
  return may.edit ? ['Fill and approve', `${pathOf(item)}/edit`] : null;
};
export const pathOf = (item) => `/admin/${item.kind === 'SERVICE' ? 'services' : 'products'}/${item.id}`;
export const priceText = (value, ask) => (Number(value) > 0 ? rupees(value) : ask ? 'Ask for price' : 'No price');
export const picture = (url) => (/^(https?:|data:|blob:)/i.test(url || '') ? url : '');

/** What this admin may do. One permission covers all of it for services. */
export const mayDo = (kind, codes) => {
  const can = (name) => codes.has(kind === 'SERVICE' ? 'ADMIN_CATALOG_MANAGER_UPDATE' : `ADMIN_PRODUCTS_${name}`);
  return {
    APPROVE: can('APPROVE'), REQUEST_CHANGES: can('REQUEST_CHANGES'), REJECT: can('REJECT'), edit: can('UPDATE'),
    add: codes.has(kind === 'SERVICE' ? 'ADMIN_CATALOG_MANAGER_CREATE' : 'ADMIN_PRODUCTS_CREATE'),
    remove: codes.has(kind === 'SERVICE' ? 'ADMIN_CATALOG_MANAGER_DELETE' : 'ADMIN_PRODUCTS_DELETE'),
  };
};

export const photosOf = (full) => {
  const all = [full?.thumbnailImage || full?.serviceImageLogo, ...(full?.galleryImages || []).map((item) => (typeof item === 'string' ? item : item?.url))];
  return [...new Set(all.map(picture).filter(Boolean))];
};

/** One product or service: our state of it, and all of its details. */
export const useCatalogItem = (token, kind, id) => {
  const [data, setData] = useState(null);
  const [problem, setProblem] = useState('');
  const load = useCallback(async () => {
    const [ours, full] = await Promise.all([fetchCatalogItem(token, kind, id), (kind === 'SERVICE' ? getService : getProduct)(token, id)]);
    return { ...ours.data, full: full?.data?.product || full?.data?.service || full?.data || {} };
  }, [token, kind, id]);
  const reload = useCallback(() => load().then(setData).catch((error) => setProblem(error.message)), [load]);
  useEffect(() => {
    let live = true;
    setData(null); setProblem('');
    if (id) load().then((found) => { if (live) setData(found); }).catch((error) => { if (live) setProblem(error.message || 'Could not be loaded'); });
    return () => { live = false; };
  }, [load, id]);
  return { data, problem, reload };
};

/** The text about what was done, and what could not be done with the reason. */
export const resultText = (answer, result, names) => {
  const word = { APPROVE: 'approved', REQUEST_CHANGES: 'sent back', REJECT: 'rejected' }[answer];
  const done = result.done === 1 && names.length === 1 ? `${names[0]} is ${word}.` : result.done ? `${result.done} ${word}.` : '';
  return { done, failed: result.failed.map((one) => `${one.name || one.id}: ${one.reason}`) };
};

const REASONS = {
  PRODUCT: ['Photo is not clear', 'Wrong category', 'Price looks wrong', 'Details are missing'],
  SERVICE: ['Photo is not clear', 'Wrong category', 'Price looks wrong', 'Details are missing'],
};

/** Send back or Reject: the shop gets this message in the app. */
export const ReplyDialog = ({ token, kind, answer, items, onClose, onDone }) => {
  const [chosen, setChosen] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const reject = answer === 'REJECT';
  const name = items.length === 1 ? items[0].name : `${items.length} items`;
  const message = [chosen.join(', '), text.trim()].filter(Boolean).join('. ');
  const save = async () => {
    setBusy(true); setProblem('');
    try {
      const result = (await answerCatalog(token, kind, answer, items.map((item) => item.id), message)).data;
      onDone(resultText(answer, result, items.map((item) => item.name)), result);
    } catch (error) { setProblem(error.message); setBusy(false); }
  };
  return (
    <Dialog label={reject ? 'Reject' : 'Send back'} className="t20l-box" onClose={onClose}>
      <div className="bf-dialog cg-reply">
        <h2>{`${reject ? 'Reject' : 'Send back'} ${name}?`}</h2>
        <p>{items.some((item) => item.state === 'LIVE') ? 'Buyers will not see it any more.' : reject ? 'Why is it not allowed?' : 'What should the shop correct?'}</p>
        <div>
          {REASONS[kind].map((reason) => (
            <label key={reason}><input type="checkbox" checked={chosen.includes(reason)} onChange={(e) => setChosen(e.target.checked ? [...chosen, reason] : chosen.filter((one) => one !== reason))} />{reason}</label>
          ))}
        </div>
        <label>Message for the shop<textarea rows="3" maxLength={800} value={text} onChange={(e) => setText(e.target.value)} /></label>
        {problem && <p className="bf-bad" role="alert">{problem}</p>}
        <footer><button type="button" className="bf-plain" onClick={onClose}>Cancel</button><button type="button" className="bf-main" disabled={!message || busy} onClick={save}>{busy ? 'Saving…' : reject ? 'Reject' : 'Send back'}</button></footer>
      </div>
    </Dialog>
  );
};

/** The places a product can be put in: the last level of every branch that is on. */
export const categoryChoices = (rows) => rows.filter((row) => ['CATEGORY', 'SUB_CATEGORY'].includes(row.level))
  .map((row) => ({ row, chain: chainOf(rows, row) }))
  .filter(({ row, chain }) => chain.length === LEVELS.findIndex((level) => level.key === row.level) + 1 && chain.every((one) => one.active)
    && !childrenOf(rows, row).some((child) => child.active))
  .map(({ row, chain }) => ({ value: `${row.level}-${row.id}`, label: row.name, subLabel: chain.slice(1, -1).map((one) => one.name).join(' / '), chain }));

export const CategoryDialog = ({ token, kind, item, adminUserId, onClose, onDone }) => {
  const [choices, setChoices] = useState(null);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  useEffect(() => { fetchCategoryRows(token).then((res) => setChoices(categoryChoices(res?.data || []))).catch((error) => { setChoices([]); setProblem(error.message); }); }, [token]);
  const save = async () => {
    setBusy(true); setProblem('');
    const [, main, category, sub] = choices.find((one) => one.value === value).chain;
    try {
      await (kind === 'SERVICE' ? updateService : updateProduct)(token, item.id, { userId: Number(adminUserId), mainCategoryId: main.id, categoryId: category.id, ...(sub ? { subCategoryId: sub.id } : {}) });
      onDone(`The category of ${item.name} is changed.`);
    } catch (error) { setProblem(error.message); setBusy(false); }
  };
  return (
    <Dialog label="Change category" className="t20l-box" onClose={onClose}>
      <div className="bf-dialog cg-cat">
        <h2>Change category</h2>
        <SearchableSelect value={value} onChange={(next) => setValue(typeof next === 'object' && next ? next.value ?? next.target?.value ?? '' : next || '')} options={choices || []} isLoading={!choices} placeholder="Choose a category" searchPlaceholder="Type a name" />
        {problem && <p className="bf-bad" role="alert">{problem}</p>}
        <footer><button type="button" className="bf-plain" onClick={onClose}>Cancel</button><button type="button" className="bf-main" disabled={!value || busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></footer>
      </div>
    </Dialog>
  );
};
