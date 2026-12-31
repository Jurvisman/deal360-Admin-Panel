// Add and edit a product or a service. One page: what is always needed is open, the rest opens when wanted.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { SearchableSelect } from '../components';
import NavIcon from '../components/NavIcon';
import {
  answerCatalog, createProduct, createService, fetchCategoryRows, fetchPeople, listAttributeDefinitions, listAttributeMappings, listBrandOptions, listUoms,
  reviewProductBrand, updateProduct, updateService, updateShopItem, uploadBannerImages,
} from '../services/adminApi';
import { useLeaveGuard } from './BusinessAddPage';
import { Choice, Fold } from './BusinessFormCards';
import { Said } from './CatalogPage';
import { FIELDS, UNIT_OF, categoryFields, changedKeys, copyOf, mayWait, mistakes, newCode, newSize, priceKey, sizeColumns, sizeValue, sizesHere, sizesInMpos, toForm, toPayload, touched } from './catalogForm';
import { words } from './catalogDetails';
import { STATES, categoryChoices, mayDo, pathOf, priceText, useCatalogItem } from './catalogParts';
import { rupees } from './TodayCharts';
import './People.css';
import './Business.css';
import './Catalog.css';

const PHOTOS = 8;
/** These live in the MPOS of the shop, so they are saved there: our key, and the name the server uses. */
const IN_MPOS = { productName: 'name', sellingPrice: 'price', mrp: 'mrp', stockQuantity: 'stock' };
const onlyNumber = (text, whole) => { const [first, ...rest] = text.replace(whole ? /\D/g : /[^\d.]/g, '').split('.'); return rest.length ? `${first}.${rest.join('')}` : first; };

/** The label, the box, and one line under it: what is wrong, or what it was before. */
const Box = ({ name, label, error, was, hint, className = '', children }) => {
  const under = error || (was !== undefined ? `Was: ${was || 'empty'}` : hint);
  return (
    <div className={`bf-field ${className}`}>
      <label htmlFor={`bf-${name}`}>{label}</label>
      {children({ id: `bf-${name}`, 'aria-invalid': !!error, 'aria-describedby': under ? `bf-${name}-note` : undefined, className: was !== undefined ? 'is-changed' : '' })}
      {under && <small id={`bf-${name}-note`} className={error ? 'is-bad' : ''} role={error ? 'alert' : undefined}>{under}</small>}
    </div>
  );
};

const One = ({ field: [key, label, type, more = {}], form, before, errors, units, locked = [], onChange }) => {
  const value = form[key];
  if (type === 'tick') return <label className="bf-tick"><input type="checkbox" checked={!!value} onChange={(e) => onChange({ [key]: e.target.checked })} /><span>{label}{before && !!before[key] !== !!value && <small>{`Was: ${before[key] ? 'yes' : 'no'}`}</small>}</span></label>;
  const options = type === 'unit' ? units : more.options;
  const nameOf = (one) => options?.find(([code]) => code === one)?.[1] || one;
  const size = more.span ? 'is-two' : more.wide || type === 'area' ? 'is-wide' : type === 'number' || options ? 'is-half' : '';
  return (
    <Box name={key} label={label} error={errors[key]} was={before && before[key].trim() !== value.trim() ? nameOf(before[key]) : undefined} hint={more.hint} className={size}>
      {(box) => (options ? <select {...box} value={value} onChange={(e) => onChange({ [key]: e.target.value })}><Choice value={value} options={options} /></select>
        : type === 'area' ? <textarea {...box} rows={['shortDescription', 'fullDescription'].includes(key) ? 3 : 2} maxLength={more.max} value={value} onChange={(e) => onChange({ [key]: e.target.value })} />
          : <input {...box} type="text" autoComplete="off" disabled={locked.includes(key)} inputMode={type === 'number' ? (more.whole ? 'numeric' : 'decimal') : undefined} maxLength={more.max} placeholder={more.hold} value={value}
            onChange={(e) => onChange({ [key]: type === 'number' ? onlyNumber(e.target.value, more.whole) : e.target.value })} />)}
    </Box>
  );
};

/** A field that belongs to the chosen category. */
const CategoryField = ({ field, value, was, error, onChange }) => {
  const options = field.type === 'BOOLEAN' ? [['true', 'Yes'], ['false', 'No']] : field.options.length ? field.options.map((one) => [one, one]) : null;
  const label = `${field.label}${field.unit ? ` (${field.unit})` : ''}`;
  return (
    <Box name={`more.${field.key}`} label={label} error={error} was={was} hint={field.type === 'LIST' ? 'Put a comma between two' : ''} className="is-half">
      {(box) => (options && field.type !== 'LIST' ? <select {...box} value={value} onChange={(e) => onChange(e.target.value)}><Choice value={value} options={options} /></select>
        : <input {...box} type={field.type === 'DATE' ? 'date' : 'text'} autoComplete="off" inputMode={field.type === 'NUMBER' ? 'decimal' : undefined} value={value} onChange={(e) => onChange(field.type === 'NUMBER' ? onlyNumber(e.target.value) : e.target.value)} />)}
    </Box>
  );
};

/** Uploads the chosen files and gives back their addresses. */
const usePhotoUpload = (token, onDone) => {
  const [state, setState] = useState('');
  const pick = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    if (files.some((file) => file.size > 10 * 1024 * 1024)) { setState('A photo is bigger than 10 MB'); return; }
    setState('Uploading…');
    try {
      const urls = (await uploadBannerImages(token, files))?.data?.urls || [];
      if (!urls.length) throw new Error('Upload did not work. Try again.');
      onDone(urls);
      setState('');
    } catch (error) { setState(error.message); }
  };
  return { pick, busy: state === 'Uploading…', problem: state === 'Uploading…' ? '' : state };
};

const Photos = ({ token, photos, error, onChange, onBusy }) => {
  const latest = useRef(photos);
  latest.current = photos;
  const { pick, busy, problem } = usePhotoUpload(token, (urls) => onChange([...new Set([...latest.current, ...urls])].slice(0, PHOTOS)));
  useEffect(() => { onBusy(busy); return () => onBusy(false); }, [busy, onBusy]);
  return (
    <section className="bf-card">
      <h2>Photos</h2>
      <div className="cf-photos">
        {photos.map((url, i) => (
          <figure key={url}>
            <img src={url} alt={`${i + 1}`} />
            <button type="button" className="cf-x" aria-label={`Remove photo ${i + 1}`} onClick={() => onChange(photos.filter((one) => one !== url))}>×</button>
            {i === 0 ? <figcaption>Main</figcaption> : <button type="button" className="bf-link" aria-label={`Make photo ${i + 1} the main one`} onClick={() => onChange([url, ...photos.filter((one) => one !== url)])}>Make main</button>}
          </figure>
        ))}
        {photos.length < PHOTOS && <label className={busy ? 'is-off' : ''}><NavIcon name="plus" size={18} />{busy ? 'Uploading…' : 'Add photo'}<input id="bf-photos" type="file" accept="image/*" multiple disabled={busy} onChange={pick} /></label>}
      </div>
      {(problem || error) && <p className="is-bad" role="alert">{problem || error}</p>}
    </section>
  );
};

const SizePhoto = ({ token, url, label, onDone }) => {
  const { pick, busy, problem } = usePhotoUpload(token, (urls) => onDone(urls[0]));
  return <label className={`cf-shot${busy ? ' is-off' : ''}`} title={problem || label}>{url ? <img src={url} alt="" /> : <NavIcon name={problem ? 'ban' : 'plus'} size={16} />}<input type="file" accept="image/*" aria-label={label} disabled={busy} onChange={pick} /></label>;
};

const Sizes = ({ token, form, error, onChange }) => {
  const { sizes } = form;
  const inMpos = sizes.some((size) => size.inMpos); // each is an item of the shop: they are made and hidden there
  const columns = sizeColumns(sizes);
  const set = (at, change) => onChange((old) => old.map((size, i) => (i === at ? { ...size, ...(typeof change === 'function' ? change(size) : change) } : size)));
  const about = (at, column, value) => set(at, (size) => ({ about: { ...Object.fromEntries(Object.entries(size.about).filter(([key]) => key.toLowerCase() !== column.toLowerCase())), ...(value ? { [column]: value } : {}) } }));
  const cell = (at, label, props) => <label key={label}><span>{label}</span><input type="text" autoComplete="off" aria-label={`${label} of row ${at + 1}`} {...props} /></label>;
  return (
    <div className="cf-sizes">
      {sizes.map((size, at) => (
        // The rows have no name of their own, and are only added at the end.
        // eslint-disable-next-line react/no-array-index-key
        <div key={size.id || `new-${at}`} className="cf-size">
          <SizePhoto token={token} url={size.photo} label={`Photo of row ${at + 1}`} onDone={(photo) => set(at, { photo })} />
          {columns.map((column) => cell(at, /^colou?r$/i.test(column) ? 'Colour' : words(column), { value: sizeValue(size, column), onChange: (e) => about(at, column, e.target.value) }))}
          {cell(at, 'Price', { inputMode: 'decimal', placeholder: form.sellingPrice, value: size.price, onChange: (e) => set(at, { price: onlyNumber(e.target.value) }) })}
          {cell(at, 'MRP', { inputMode: 'decimal', placeholder: form.mrp, value: size.mrp, onChange: (e) => set(at, { mrp: onlyNumber(e.target.value) }) })}
          {cell(at, 'Stock', { inputMode: 'numeric', value: size.stock, onChange: (e) => set(at, { stock: onlyNumber(e.target.value, true) }) })}
          {cell(at, 'Item code', { value: size.sku, onChange: (e) => set(at, { sku: e.target.value }) })}
          {size.inMpos ? size.hidden && <small className="cf-hidden">Hidden by the shop</small> : <button type="button" className="cf-x" aria-label={`Remove row ${at + 1}`} onClick={() => onChange((old) => old.filter((_, i) => i !== at))}>×</button>}
        </div>
      ))}
      {error && <p className="is-bad" role="alert">{error}</p>}
      {inMpos ? <p className="bf-small">A new size comes from Quick add, with the same product name.</p> : <button type="button" className="bf-link" onClick={() => onChange((old) => [...old, newSize(old[old.length - 1])])}>+ Add a size or colour</button>}
    </div>
  );
};

const useLists = (token, kind, isNew) => {
  const [lists, setLists] = useState({ choices: null, shops: null, brands: [], units: [], definitions: [] });
  const [problem, setProblem] = useState('');
  useEffect(() => {
    const put = (key) => (rows) => setLists((old) => ({ ...old, [key]: rows }));
    fetchCategoryRows(token).then((res) => put('choices')(categoryChoices(res?.data || []))).catch((error) => { put('choices')([]); setProblem(`Categories: ${error.message}`); });
    if (isNew) fetchPeople(token, 'business').then((res) => put('shops')(res?.data || [])).catch((error) => { put('shops')([]); setProblem(`Shops: ${error.message}`); });
    if (kind !== 'PRODUCT') return;
    listBrandOptions(token).then((res) => put('brands')(res?.data?.brands || [])).catch(() => {}); // a brand can be typed without the list
    listUoms(token).then((res) => put('units')((res?.data?.uoms || []).filter((one) => one.isActive !== false).map((one) => [String(one.id), one.uomName]))).catch(() => {});
    listAttributeDefinitions(token, true).then((res) => put('definitions')(res?.data?.definitions || [])).catch(() => {});
  }, [token, kind, isNew]);
  return [lists, problem];
};

/** The fields of the chosen category. `ready` is false while they are loading. */
const useCategoryFields = (token, kind, chain, definitions) => {
  const [found, setFound] = useState({ for: '', maps: [] });
  const [again, setAgain] = useState(0);
  const ids = kind === 'PRODUCT' && chain ? chain.slice(1).map((one) => one.id).join('/') : '';
  useEffect(() => {
    if (!ids) return undefined;
    let open = true;
    const [mainCategoryId, categoryId, subCategoryId] = ids.split('/');
    Promise.all([{ mainCategoryId }, { categoryId }, subCategoryId && { subCategoryId }].filter(Boolean).map((filter) => listAttributeMappings(token, { ...filter, active: true })))
      .then((all) => { if (open) setFound({ for: ids, maps: all.map((res) => res?.data?.mappings || res?.data || []) }); })
      .catch((error) => { if (open) setFound({ for: '', maps: [], problem: error.message }); });
    return () => { open = false; };
  }, [token, ids, again]);
  const ready = !ids || found.for === ids;
  const fields = useMemo(() => (ids && found.for === ids ? categoryFields(found.maps, definitions) : []), [ids, found, definitions]);
  return { fields, ready, problem: ready ? '' : found.problem, retry: () => setAgain((old) => old + 1) };
};

const Form = ({ kind, token, adminUserId, allowedActions, saved, copied }) => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const service = kind === 'SERVICE';
  const [one, All] = service ? ['service', 'Service'] : ['product', 'Product'];
  const isNew = !saved;
  const may = mayDo(kind, allowedActions);
  const [lists, listProblem] = useLists(token, kind, isNew);
  const [before, setBefore] = useState(() => (copied ? copyOf(kind, copied.full) : toForm(kind, saved?.full)));
  const [form, setForm] = useState(before);
  const [shopId, setShopId] = useState(params.get('businessId') || (copied ? String(copied.item.shopId) : ''));
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState('');
  const [said, setSaid] = useState(null);
  const [busy, setBusy] = useState('');
  const [uploading, setUploading] = useState(false);
  const [another, setAnother] = useState(false);

  // A saved category that is switched off now, or has levels under it, is not in the list but stays as it is.
  const at = (saved || copied)?.full.category;
  const choices = useMemo(() => {
    const list = lists.choices || [];
    const old = (saved || copied) && toForm(kind, { category: at }).category;
    if (!old || list.some((choice) => choice.value === old)) return list;
    const chain = [null, { id: at.mainCategoryId }, { id: at.categoryId }, at.subCategoryId && { id: at.subCategoryId }].filter((level, i) => !i || level);
    return [{ value: old, label: at.subCategoryName || at.categoryName, subLabel: at.mainCategoryName, chain }, ...list];
  }, [lists.choices, saved, copied, at, kind]);
  const choice = choices.find((option) => option.value === form.category);
  const { fields, ready, problem: fieldProblem, retry } = useCategoryFields(token, kind, choice?.chain, lists.definitions);
  const changed = changedKeys(before, form);
  useLeaveGuard((changed.length > 0 || (isNew && !!copied)) && !busy);

  const shop = isNew ? lists.shops?.find((row) => String(row.userId) === shopId) : null;
  const noKyc = isNew ? shop?.stage === 'KYC' : !saved.shop.verified;
  const state = saved?.item.state;
  const live = state === 'LIVE';
  const bySize = !!saved?.fromErp && form.sizes.some((size) => size.inMpos); // price and stock are those of the sizes
  const missing = mistakes(kind, form, fields);
  if (!isNew && !changed.includes('sizes')) delete missing.sizes; // old rows that nobody touched do not stop a save
  const canApprove = may.APPROVE && !noKyc;

  const change = (changes) => {
    setForm((old) => ({ ...old, ...changes, ...(changes.pricingModel && UNIT_OF[changes.pricingModel] ? { priceUnit: UNIT_OF[changes.pricingModel] } : {}) }));
    setErrors((old) => ({ ...old, ...Object.fromEntries(Object.keys(changes).map((key) => [key, undefined])) }));
  };
  const changeMore = (key, value) => { setForm((old) => ({ ...old, more: { ...old.more, [key]: value } })); setErrors((old) => ({ ...old, [`more.${key}`]: undefined })); };
  const changeSizes = (make) => {
    setForm((old) => { const sizes = make(old.sizes); return { ...old, sizes, ...(sizes.length ? { stockQuantity: String(sizes.reduce((sum, size) => sum + (size.hidden ? 0 : Number(size.stock || 0)), 0)) } : {}) }; });
    setErrors((old) => ({ ...old, sizes: undefined, stockQuantity: undefined }));
  };

  // A brand typed here is new for everybody until our team approves it, and that is us.
  const approveBrand = async (id) => {
    const name = form.brandName?.trim().toLowerCase();
    if (service || !name || !(may.APPROVE || may.edit)) return;
    const known = lists.brands.find((brand) => brand.brandName?.trim().toLowerCase() === name);
    const waiting = saved?.full.brandApprovalStatus === 'PENDING_REVIEW' && !changed.includes('brandName');
    if (waiting || !known || (known.approvalStatus && known.approvalStatus !== 'APPROVED')) await reviewProductBrand(token, id, { userId: Number(adminUserId), action: 'APPROVE' });
  };

  const save = async (approve) => {
    if (busy || uploading) return;
    const wrong = Object.fromEntries(Object.entries(missing).filter(([key]) => (approve ? true : isNew ? !mayWait(key) : touched(key, changed))));
    if (isNew && !shopId) wrong.shop = 'Choose the shop';
    setErrors(wrong); setProblem(''); setSaid(null);
    const first = Object.keys(wrong)[0];
    if (first) {
      setProblem(Object.keys(wrong).length === 1 ? wrong[first] : `${Object.keys(wrong).length} fields to correct. First: ${wrong[first]}`);
      setTimeout(() => { const box = document.getElementById(`bf-${first}`); box?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }); box?.focus?.({ preventScroll: true }); });
      return;
    }
    if (!ready && (isNew || changed.includes('category') || changed.includes('more'))) { setProblem('The fields of this category are not loaded yet. Try again.'); return; }
    setBusy(approve ? 'live' : 'save');
    const name = form[FIELDS[kind].name[0]].trim();
    let id = saved?.item.id;
    try {
      if (isNew) {
        const body = { userId: Number(shopId), ...toPayload(kind, form, Object.keys(form), { fields, chain: choice.chain }), approvalStatus: 'DRAFT' };
        if (service) body.serviceCode = `SRV-${newCode()}`; else if (!body.sku) body.sku = newCode();
        const made = await (service ? createService : createProduct)(token, body);
        id = made?.data?.[service ? 'service_id' : 'product_id'];
      } else if (changed.length || (approve && !service && !form.sku.trim())) {
        const there = saved.fromErp ? changed.filter((key) => IN_MPOS[key] && !(bySize && key !== 'productName')) : [];
        for (const size of bySize ? sizesInMpos(before, form) : []) {
          // eslint-disable-next-line no-await-in-loop
          await updateShopItem(token, id, size); // one after the other: they change the same product
          setBefore((old) => ({ ...old, sizes: old.sizes.map((one) => (one.id === size.sizeId ? form.sizes.find((now) => now.id === one.id) : one)) }));
        }
        if (there.length) {
          const sent = toPayload(kind, form, there, { saved: true });
          await updateShopItem(token, id, Object.fromEntries(Object.entries(sent).map(([key, value]) => [IN_MPOS[key], value])));
          setBefore((old) => ({ ...old, ...Object.fromEntries(there.map((key) => [key, form[key]])) })); // saved already, also when the rest fails
        }
        const sameSizes = bySize && JSON.stringify(sizesHere(before)) === JSON.stringify(sizesHere(form));
        const here = changed.filter((key) => !there.includes(key) && !(bySize && ['sellingPrice', 'mrp', 'stockQuantity'].includes(key)) && !(sameSizes && key === 'sizes'));
        const body = { userId: Number(adminUserId), ...toPayload(kind, form, here, { fields, chain: choice?.chain, saved: true, full: saved.full }) };
        if (approve && !service && !form.sku.trim()) body.sku = newCode();
        if (Object.keys(body).length > 1) await (service ? updateService : updateProduct)(token, id, body);
      }
    } catch (error) { setProblem(error.message); setBusy(''); return; }

    // From here it is saved. What fails now is told on its own page, so nothing is made twice.
    let text = { done: isNew ? `${name} is saved as a draft.` : `${name} is saved.` };
    try {
      if (approve || (live && changed.includes('brandName'))) await approveBrand(id);
      if (approve) {
        const result = (await answerCatalog(token, kind, 'APPROVE', [id])).data;
        text = result.done ? { done: `${name} is live.` } : { done: `${name} is saved, but it is not live.`, failed: result.failed.map((row) => row.reason) };
      }
    } catch (error) { text = { done: `${name} is saved${approve ? ', but it is not live' : ''}.`, failed: [error.message] }; }
    if (isNew && another) {
      const empty = { ...toForm(kind), category: form.category };
      setBefore(empty); setForm(empty); setErrors({}); setSaid(text); setBusy('');
      window.scrollTo?.({ top: 0 });
      return;
    }
    navigate(pathOf({ kind, id }), { replace: true, state: { said: text } });
  };

  const back = isNew ? (params.get('businessId') ? `/admin/businesses/${params.get('businessId')}` : `/admin/${one}s`) : pathOf(saved.item);
  const cards = { form, before: isNew ? null : before, errors, units: lists.units, locked: bySize ? ['sellingPrice', 'mrp', 'stockQuantity'] : [], onChange: change };
  const all = FIELDS[kind];
  const byUnit = UNIT_OF[form.pricingModel];
  const price = all.price.filter(([key]) => !(key === 'priceUnit' && (byUnit || form.pricingModel === 'ASK_QUOTE')) && !(key === 'basePrice' && form.pricingModel === 'ASK_QUOTE'));
  const tag = (keys) => { const n = isNew ? 0 : keys.filter((key) => changed.includes(key)).length; return n ? `${n} changed` : ''; };
  const showField = (field) => <CategoryField key={field.key} field={field} value={form.more[field.key] || ''} was={!isNew && (before.more[field.key] || '') !== (form.more[field.key] || '') ? before.more[field.key] || '' : undefined} error={errors[`more.${field.key}`]} onChange={(value) => changeMore(field.key, value)} />;
  const must = fields.filter((field) => field.must);
  const extra = fields.filter((field) => !field.must);
  const [sale, mrp] = [Number(form[priceKey(kind)]), Number(form.mrp)];
  const left = [...new Set([isNew && !shopId && 'Choose the shop', ...Object.values(missing), noKyc && 'KYC of the shop is not approved'].filter(Boolean))];
  const mainIsLive = !live && canApprove;
  const saveText = isNew ? 'Save as draft' : mainIsLive ? 'Only save' : 'Save changes';

  return (
    <form className="bf cg cf" onSubmit={(e) => { e.preventDefault(); if (isNew || changed.length || mainIsLive) save(mainIsLive); }} noValidate>
      <Said said={said} />
      <header>
        <h1>{isNew ? `Add ${one}` : `Edit ${one}`}{saved && <em className={`pp-tag ${STATES[state][1]}`}>{STATES[state][0]}</em>}</h1>
        {saved && <p>{[saved.shop.name || saved.shop.owner, saved.item.city].filter(Boolean).join(', ')}</p>}
      </header>
      {listProblem && <p className="bf-bad" role="alert">{listProblem}</p>}
      <div className="bf-two">
        <div className="bf-col">
          <section className="bf-card">
            <h2>{All}</h2>
            <div className="bf-grid">
              {isNew && (
                <Box name="shop" label="Shop" error={errors.shop} hint={noKyc ? 'KYC is not approved yet, so it can only be a draft' : ''} className="is-wide">
                  {(box) => <SearchableSelect id={box.id} label="Shop" hasError={!!errors.shop} value={shopId} onChange={(value) => { setShopId(value || ''); setErrors((old) => ({ ...old, shop: undefined })); }} isLoading={!lists.shops} options={(lists.shops || []).map((row) => ({ value: row.userId, label: row.shopName || row.name || row.phone, subLabel: [row.phone, row.city].filter(Boolean).join(', ') }))} placeholder="Choose the shop" searchPlaceholder="Type a name or number" />}
                </Box>
              )}
              <One {...cards} field={all.name} />
              {!service && (
                <Box name="brandName" label="Brand" was={!isNew && changed.includes('brandName') ? before.brandName : undefined}>
                  {(box) => <><input {...box} type="text" autoComplete="off" list="bf-brands" placeholder="If it has one" value={form.brandName} onChange={(e) => change({ brandName: e.target.value })} /><datalist id="bf-brands">{lists.brands.map((brand) => <option key={brand.id} value={brand.brandName} />)}</datalist></>}
                </Box>
              )}
              <Box name="category" label="Category" error={errors.category} was={!isNew && changed.includes('category') ? choices.find((option) => option.value === before.category)?.label || '' : undefined} className="is-wide">
                {(box) => <SearchableSelect id={box.id} label="Category" hasError={!!errors.category} value={form.category} onChange={(value) => change({ category: value || '' })} options={choices} isLoading={!lists.choices} clearable={false} placeholder="Choose a category" searchPlaceholder="Type a name" />}
              </Box>
              <One {...cards} field={all.about} />
            </div>
          </section>
          <Photos token={token} photos={form.photos} error={errors.photos} onChange={(photos) => change({ photos })} onBusy={setUploading} />
          <section className="bf-card">
            <h2>{service ? 'Price and work' : 'Price and stock'}</h2>
            {saved?.fromErp && <p className="bf-small cf-erp">{bySize ? 'Price and stock of each size also change in the MPOS of the shop.' : 'Name, price, MRP and stock also change in the MPOS of the shop.'}</p>}
            <div className="bf-grid">{price.map((field) => <One key={field[0]} {...cards} field={field} />)}</div>
          </section>
          {fieldProblem && <p className="bf-bad" role="alert">{`The fields of this category could not be loaded: ${fieldProblem}`} <button type="button" className="bf-link" onClick={retry}>Try again</button></p>}
          {must.length > 0 && <section className="bf-card"><h2>{`Must fill for ${choice.label}`}</h2><div className="bf-grid">{must.map(showField)}</div></section>}
          {extra.length > 0 && <Fold title={`More about ${choice.label}`} sub={extra.slice(0, 4).map((field) => field.label).join(', ')} forceOpen={extra.some((field) => errors[`more.${field.key}`])}>{extra.map(showField)}</Fold>}
          {!service && (
            <Fold title="Sizes and colours" sub={form.sizes.length ? `${form.sizes.length} ${form.sizes.length === 1 ? 'row' : 'rows'}` : 'When it comes in more than one'} tag={tag(['sizes'])} forceOpen={!!errors.sizes}>
              <Sizes token={token} form={form} error={errors.sizes} onChange={changeSizes} />
            </Fold>
          )}
          {all.folds.map(([title, sub, list]) => (
            <Fold key={title} title={title} sub={sub} tag={tag(list.map(([key]) => key))} forceOpen={list.some(([key]) => errors[key])}>
              {list.filter(([key]) => !(key === 'baseUomId' && !lists.units.length)).map((field) => <One key={field[0]} {...cards} field={field} />)}
            </Fold>
          ))}
        </div>
        <aside className="bf-col">
          <section className="bf-card cf-look">
            <h2>How it looks in the app</h2>
            {form.photos[0] ? <img src={form.photos[0]} alt="" /> : <i aria-hidden="true"><NavIcon name={service ? 'tool' : 'box'} size={26} /></i>}
            <b>{form[all.name[0]] || `${All} name`}</b>
            <p className="cg-price">{service && form.pricingModel === 'ASK_QUOTE' ? 'Price on asking' : priceText(sale)}{mrp > sale && sale > 0 && <><del>{rupees(mrp)}</del><small>{`${Math.round((1 - sale / mrp) * 100)}% off`}</small></>}</p>
          </section>
          {(!live || left.length > 0) && (
            <section className="bf-card cf-left">
              <h2>{left.length ? 'Before it can be live' : 'All is filled'}</h2>
              {left.length > 0 && <ul>{left.map((text) => <li key={text}>{text}</li>)}</ul>}
              {noKyc && !isNew && <Link className="bf-link" to={`/admin/businesses/${saved.item.shopId}?tab=kyc`}>Check the KYC</Link>}
            </section>
          )}
        </aside>
      </div>
      <footer className="bf-bar">
        {problem && <p className="is-bad" role="alert">{problem}</p>}
        {isNew ? <p><label className="bf-tick"><input type="checkbox" checked={another} onChange={(e) => setAnother(e.target.checked)} /><span>Add another after this</span></label></p>
          : !problem && <p>{changed.length ? `${changed.length} ${changed.length === 1 ? 'change' : 'changes'} not saved yet` : 'No changes yet'}</p>}
        <button type="button" className="bf-plain" disabled={!!busy} onClick={() => { if (!changed.length || window.confirm('Leave this page? What you typed is not saved.')) navigate(back); }}>Cancel</button>
        {mainIsLive ? (
          <>
            <button type="button" className="bf-plain" disabled={!!busy || uploading || (!isNew && !changed.length)} onClick={() => save(false)}>{busy === 'save' ? 'Saving…' : saveText}</button>
            <button type="submit" className="bf-main" disabled={!!busy || uploading}>{busy === 'live' ? 'Saving…' : isNew ? 'Save and make live' : 'Save and approve'}</button>
          </>
        ) : <button type="submit" className="bf-main" disabled={!!busy || uploading || (!isNew && !changed.length)}>{busy ? 'Saving…' : saveText}</button>}
      </footer>
    </form>
  );
};

function CatalogFormPage({ kind, token, adminUserId, allowedActions }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const from = id || params.get('copy');
  const { data, problem } = useCatalogItem(token, kind, from);
  if (from && !data) return <div className="bf"><p className={problem ? 'bf-bad' : 'bf-wait'} role={problem ? 'alert' : undefined}>{problem || 'Loading…'}</p></div>;
  return <Form key={`${kind}-${from || 'new'}`} kind={kind} token={token} adminUserId={adminUserId} allowedActions={allowedActions} saved={id ? data : null} copied={id ? null : data} />;
}

export default CatalogFormPage;
