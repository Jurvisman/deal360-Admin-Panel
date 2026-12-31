// Quick add: many products of one shop at once, from WhatsApp text and photos or from an Excel file.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { SearchableSelect } from '../components';
import NavIcon from '../components/NavIcon';
import { fetchPeople, fetchQuickAdd, fetchQuickCategories, makeShopLive, removeQuickAdd, saveQuickAdd, uploadBannerImages } from '../services/adminApi';
import { useLeaveGuard } from './BusinessAddPage';
import { Dialog } from './leadParts';
import NewCategory from './NewCategory';
import {
  GST, MAX, START_STOCK, countOf, excelFile, findAnywhere, fromServer, groupOf, inGroups, itemName, leavesOf, marketNeeds, newLine, norm, photoName, placeKey, placeName, placePath, placesOf, readExcel, readText, splitSizes, toServer, wrongIn,
} from './quickAdd';
import './Business.css';
import './QuickAdd.css';

const AT_ONCE = 8; // photos in one upload
const POLL = 2000;
const inMpos = (line) => /^In MPOS/.test(line.note);
const onlyNumber = (text) => text.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 11);
const many = (n, word = 'product') => `${n} ${word}${n === 1 ? '' : 's'}`;

/** One search for Main, Category and Sub category. The list is only made while it is open: there can be 300 of these. */
const PlacePick = ({ label, place, places, all, first, placeholder, wrong, onPick, onNew }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  const found = useMemo(() => {
    if (!open) return [];
    const words = norm(query).split(' ').filter(Boolean);
    if (!words.length && first?.length) return first;
    const text = (p) => norm(`${p.main} ${p.category} ${p.sub || ''}`);
    const start = (p) => (norm(placeName(p)).startsWith(words[0] || '') ? 0 : 1);
    const hits = (list) => list.filter((p) => words.every((word) => text(p).includes(word))).sort((a, b) => start(a) - start(b));
    if (!words.length) return places;
    const own = new Set(places);
    return [...hits(places), ...hits(all.filter((p) => !own.has(p)))]; // what the shop sells comes first, then the other industries
  }, [open, query, places, all, first]);
  const inOwn = useMemo(() => new Set(places), [places]);
  return (
    <div className="qa-place" ref={box}>
      <button type="button" className={wrong ? 'is-wrong' : ''} aria-label={label} aria-expanded={open} onClick={() => { setQuery(''); setOpen(!open); }}>
        {place ? <span><b>{placeName(place)}</b><small>{placePath(place)}</small></span> : <span className="is-empty">{placeholder}</span>}
      </button>
      {open && (
        <div className="qa-menu">
          <input type="text" autoFocus aria-label="Search a category" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (found[0] && query) { onPick(found[0]); setOpen(false); } } }} />
          <ul>
            {found.slice(0, 60).map((p) => <li key={placeKey(p)}><button type="button" onClick={() => { onPick(p); setOpen(false); }}><b>{placeName(p)}</b><small>{`${inOwn.has(p) ? '' : `${p.industry} › `}${placePath(p)}`}</small></button></li>)}
            {!found.length && <li className="is-empty">No category with this name</li>}
            {found.length > 60 && <li className="is-empty">Type more to see the others</li>}
          </ul>
          {onNew && <button type="button" className="bf-link" onClick={() => { setOpen(false); onNew(query.trim()); }}>+ New category</button>}
        </div>
      )}
    </div>
  );
};

/** A box where files are chosen or dropped. */
const DropBox = ({ label, id, accept, multiple, busy, onFiles, children }) => {
  const [over, setOver] = useState(false);
  return (
    <div className="bf-field">
      <label htmlFor={id}>{label}</label>
      <label className={`qa-drop${over ? ' is-over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) onFiles([...e.dataTransfer.files]); }}>
        {children}
        <input id={id} type="file" accept={accept} multiple={multiple} disabled={busy} onChange={(e) => { const files = [...e.target.files]; e.target.value = ''; if (files.length) onFiles(files); }} />
      </label>
    </div>
  );
};

const PhotoDialog = ({ line, pool, used, busy, onFiles, onPick, onClose }) => {
  const free = [...pool].sort((a, b) => used.has(a.url) - used.has(b.url));
  return (
    <Dialog label="Choose the photo" className="t20l-box" onClose={onClose}>
      <div className="bf-dialog qa-photos">
        <h2>{`Photo of ${line.name || 'the product'}`}</h2>
        {free.length > 0 && <div>{free.map((photo) => <button key={photo.url} type="button" aria-label={photo.name} className={used.has(photo.url) ? 'is-used' : ''} onClick={() => onPick(photo.url)}><img src={photo.url} alt="" loading="lazy" /></button>)}</div>}
        <footer>
          {line.photo && <button type="button" className="bf-plain" onClick={() => onPick('')}>No photo</button>}
          <button type="button" className="bf-plain" onClick={onClose}>Cancel</button>
          <label className={`bf-main${busy ? ' is-off' : ''}`}>{busy ? 'Uploading…' : 'Upload a photo'}<input type="file" accept="image/*" aria-label="Upload a photo" disabled={busy} onChange={(e) => { const files = [...e.target.files]; e.target.value = ''; if (files.length) onFiles(files); }} /></label>
        </footer>
      </div>
    </Dialog>
  );
};

/** Changes when the typing is over: the line may move to the other sizes of its product then. */
const LateInput = ({ value, onDone, ...props }) => {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const done = () => { if (text.trim() !== value) onDone(text.trim()); };
  return <input type="text" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} onBlur={done} onKeyDown={(e) => { if (e.key === 'Enter') done(); }} {...props} />;
};

const Row = ({ line, gst, places, all, choices, more, onMore, onChange, onPlace, onNew, onPhoto, onRemove }) => {
  const wrong = wrongIn(line, gst);
  const fixed = inMpos(line); // the item is made already, only the Marketplace part is open
  const going = line.state === 'WAITING';
  const done = line.state === 'DONE';
  const needs = marketNeeds(line);
  const n = itemName(line) || 'the product';
  const shut = fixed || going || done;
  const field = (key, label, props = {}) => (
    <input type="text" autoComplete="off" aria-label={`${label} of ${n}`} value={line[key]} readOnly={fixed || going || done} aria-invalid={!!wrong[key]} onChange={(e) => onChange({ [key]: props.inputMode ? onlyNumber(e.target.value) : e.target.value })} {...props} />
  );
  const extra = [`GST ${line.gst || gst || '?'}%`, line.unit || 'pcs', line.barcode].filter(Boolean).join(', ');
  const note = line.note || (choices && !line.follows && !line.place && line.marketplace ? `"${line.categoryText}" is ${choices.length === 1 ? `in ${choices[0].industry}, choose it if it is right` : `in ${choices.length} places, choose one`}` : '');
  return (
    <li className={`${done ? 'is-done' : ''}${line.follows ? ' is-size' : ''}${line.goesOn ? ' goes-on' : ''}`}>
      {line.follows && !line.ownPhoto ? <span /> : <button type="button" className="qa-pic" aria-label={`Photo of ${n}`} disabled={going || done} onClick={onPhoto}>{line.photo ? <img src={line.photo} alt="" loading="lazy" /> : '+'}</button>}
      <div className="qa-name">{!line.follows && (line.size ? <LateInput aria-label={`Name of ${n}`} maxLength={150} readOnly={shut} value={line.name} onDone={(name) => name && onChange({ name })} /> : field('name', 'Name', { maxLength: 150 }))}{wrong.name && <small className="is-wrong">{wrong.name}</small>}
        {done ? !line.follows && <small>{extra}</small> : <button type="button" className="bf-link" aria-expanded={more} aria-label={line.follows ? `More about ${n}` : undefined} onClick={onMore}>{line.follows ? line.barcode || 'More' : extra}</button>}
      </div>
      <div className="qa-size"><label><span>Size</span><LateInput aria-label={`Size of ${n}`} maxLength={40} placeholder={shut ? '' : 'None'} readOnly={shut} aria-invalid={!!wrong.size} value={line.size} onDone={(size) => onChange({ size })} /></label>{wrong.size && <small className="is-wrong">{wrong.size}</small>}</div>
      {line.ask ? <div className="qa-ask"><b>Ask for price</b>{!fixed && !going && !done && <button type="button" className="bf-link" aria-label={`Give a price to ${n}`} onClick={() => onChange({ ask: false })}>Give a price</button>}</div> : (
        <>
          <div className="qa-money"><label><span>Price</span>{field('price', 'Price', { inputMode: 'decimal' })}</label>{wrong.price && <small className="is-wrong">{wrong.price}</small>}{wrong.price && !line.priced && !shut && <button type="button" className="bf-link" aria-label={`Ask for price of ${n}`} onClick={() => onChange({ ask: true, price: '', mrp: '' })}>Ask for price</button>}</div>
          <div className="qa-money"><label><span>MRP</span>{field('mrp', 'MRP', { inputMode: 'decimal', placeholder: line.price })}</label>{wrong.mrp && <small className="is-wrong">{wrong.mrp}</small>}</div>
        </>
      )}
      <div className="qa-qty"><span>Qty</span>
        {done || going || fixed ? <b>{line.stock || 0}</b> : (
          <div>
            <button type="button" aria-label={`One less of ${n}`} disabled={!(Number(line.stock) > 0)} onClick={() => onChange({ stock: String(Math.max(0, Number(line.stock) - 1)) })}>−</button>
            {field('stock', 'Qty', { inputMode: 'decimal', maxLength: 6, placeholder: '0' })}
            <button type="button" aria-label={`One more of ${n}`} onClick={() => onChange({ stock: String(Number(line.stock) + 1) })}>+</button>
          </div>
        )}
      </div>
      {line.follows ? <span className="qa-none" /> : done || going ? <div className="qa-place"><button type="button" disabled>{line.place ? <span><b>{placeName(line.place)}</b><small>{placePath(line.place)}</small></span> : <span className="is-empty">Not needed for MPOS</span>}</button></div>
        : <PlacePick label={`Category of ${n}`} place={line.place} places={places} all={all} first={choices} onNew={onNew} wrong={needs.includes('category')} placeholder={!line.marketplace ? 'Not needed for MPOS' : line.categoryText && !choices ? `Choose, "${line.categoryText}" is not found` : 'Choose a category'} onPick={onPlace} />}
      <label className="qa-switch"><input type="checkbox" role="switch" aria-label={`${n} on the Marketplace`} checked={line.marketplace} disabled={going || done} onChange={(e) => onChange({ marketplace: e.target.checked })} /><i aria-hidden="true" /><span>Marketplace</span></label>
      {done ? <b className="qa-tick" role="img" aria-label="Added">✓</b> : going ? (line.note ? <span className="qa-later" role="img" aria-label="Waiting"><NavIcon name="clock" size={17} /></span> : <i className="qa-wait" role="img" aria-label="Adding" />) : <button type="button" className="qa-x" aria-label={`Remove ${n}`} onClick={onRemove}>×</button>}
      {more && !done && (
        <div className="qa-more">
          <label><span>GST</span><select aria-label={`GST of ${n}`} value={line.gst} disabled={fixed || going} onChange={(e) => onChange({ gst: e.target.value })}><option value="">{gst ? `Same for all, ${gst}%` : 'Same for all'}</option>{GST.map((rate) => <option key={rate} value={rate}>{`${rate}%`}</option>)}</select></label>
          <label><span>Unit</span>{field('unit', 'Unit', { maxLength: 20, placeholder: 'pcs' })}</label>
          <label><span>Barcode</span>{field('barcode', 'Barcode', { maxLength: 50 })}</label>
          <label className="is-wide"><span>About the product</span>{field('description', 'About', { maxLength: 1000 })}</label>
        </div>
      )}
      {note && <p className={line.state === 'FAILED' || (choices && !line.place) ? 'is-wrong' : ''}>{note}</p>}
    </li>
  );
};

const NOT_LIVE = 'The shop is not live yet'; // the words of the server

function QuickAddPage({ token, allowedActions = new Set() }) {
  const [params, setParams] = useSearchParams();
  const added = useLocation().state?.added; // a business that was made just now
  const shopId = params.get('businessId') || '';
  const excel = params.get('from') === 'excel';
  const [shops, setShops] = useState([]);
  const [all, setAll] = useState(null); // every category and the words we know
  const [shop, setShop] = useState(null);
  const [rows, setLines] = useState([]);
  const lines = useMemo(() => inGroups(rows), [rows]);
  const [text, setText] = useState('');
  const [gst, setGst] = useState('');
  const [pool, setPool] = useState([]); // photos that are uploaded: { url, name }
  const [upload, setUpload] = useState('');
  const [file, setFile] = useState(null);
  const [problem, setProblem] = useState('');
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState('');
  const [more, setMore] = useState('');
  const [photoOf, setPhotoOf] = useState('');
  const [making, setMaking] = useState(null); // a new category: { name, key of the line, or none for all }
  const canCategory = allowedActions.has('ADMIN_CATEGORY_CREATE');
  const canSub = allowedActions.has('ADMIN_SUB_CATEGORY_CREATE');
  const [dirty, setDirty] = useState(false);
  const dropped = useRef(new Set()); // rows of the text that were removed by hand
  const running = useRef([]); // ids that are being added now
  const loaded = !!all;
  const everyPlace = useRef([]);
  everyPlace.current = all?.places || [];
  const shopNow = useRef(shopId);
  shopNow.current = shopId;
  useLeaveGuard(dirty);

  const places = useMemo(() => (all ? placesOf(leavesOf(all.places), shop?.industry) : []), [all, shop?.industry]);
  const leaves = useMemo(() => (all ? leavesOf(all.places) : []), [all]);
  const words = useMemo(() => all?.words || {}, [all]);
  const matched = useCallback((line) => (line.place || !line.categoryText ? line : { ...line, place: findAnywhere(line.categoryText, places, leaves, words).place || null }), [places, leaves, words]);

  useEffect(() => {
    fetchPeople(token, 'business').then((res) => setShops((res?.data || []).map((row) => ({ value: String(row.userId), label: [row.shopName || row.name || row.phone, row.city].filter(Boolean).join(', '), subLabel: row.phone })))).catch((error) => setProblem(error.message));
    fetchQuickCategories(token).then((res) => setAll({ places: res?.data?.places || [], words: res?.data?.words || {} })).catch((error) => { setAll({ places: [], words: {} }); setProblem(error.message); });
  }, [token]);

  // Another shop starts with an empty page and what was saved for it.
  useEffect(() => {
    setShop(null); setLines([]); setText(''); setPool([]); setFile(null); setSaid(''); setDirty(false); dropped.current = new Set(); running.current = [];
    if (!shopId || !loaded) return;
    fetchQuickAdd(token, shopId).then(({ data }) => {
      if (shopNow.current !== shopId) return;
      const rows = data.lines.map((row) => fromServer(row, everyPlace.current));
      setShop(data);
      setLines(rows);
      running.current = rows.filter((line) => line.state === 'WAITING').map((line) => line.id);
    }).catch((error) => setProblem(error.message));
  }, [token, shopId, loaded]);

  const set = useCallback((key, change) => { setDirty(true); setLines((old) => {
    const group = groupOf(old.find((line) => line.key === key) || {});
    const forAll = group && ['name', 'ask'].some((field) => field in change); // these belong to the product, not to one size
    return old.map((line) => (line.key === key || (forAll && groupOf(line) === group && !['DONE', 'WAITING'].includes(line.state)) ? { ...line, ...change, ...(line.state === 'FAILED' && !inMpos(line) ? { note: '', state: 'DRAFT' } : {}) } : line));
  }); }, []);

  /** By the name of the file; in order only when every product gets exactly one, and never over a photo that is there. */
  const withPhotos = useCallback((rows, photos) => {
    const byName = new Map(photos.map((photo) => [photoName(photo.name), photo.url]));
    const next = rows.map((line) => (line.photo || line.state === 'DONE' ? line : { ...line, photo: (line.photoName && byName.get(photoName(line.photoName))) || byName.get(photoName(itemName(line))) || byName.get(photoName(line.name)) || '' }));
    const used = new Set(next.map((line) => line.photo));
    const free = photos.filter((photo) => !used.has(photo.url));
    const empty = inGroups(next).filter((line) => !line.photo && !line.photoName && !line.id && !line.follows).map((line) => line.key); // one photo is enough for all sizes
    if (excel || !free.length || free.length !== empty.length) return next;
    return next.map((line) => (empty.includes(line.key) ? { ...line, photo: free[empty.indexOf(line.key)].url } : line));
  }, [excel]);

  const onText = (value) => {
    setText(value);
    setProblem('');
    const read = readText(value).map((line) => ({ ...line, stock: line.stock || START_STOCK, raw: `${line.name}|${line.price}|${line.mrp}|${line.stock}` })).filter((line) => !dropped.current.has(line.raw)).slice(0, MAX);
    setDirty(true);
    setLines((old) => {
      const kept = old.filter((line) => !line.raw || line.id);
      const sent = new Set(kept.map((line) => line.raw));
      return withPhotos(splitSizes([...kept, ...read.filter((line) => !sent.has(line.raw)).map((line) => old.find((one) => !one.id && one.raw === line.raw) || line)]), pool);
    });
  };

  const onExcel = async ([picked]) => {
    setProblem(''); setSaid('');
    try {
      const { lines: read, problems } = await readExcel(await picked.arrayBuffer());
      if (!read.length) throw new Error('There is no product in this file yet.');
      if (read.length > MAX) throw new Error(`This file has ${read.length} products. Up to ${MAX} at a time.`);
      setFile({ name: picked.name, count: countOf(splitSizes(read)) });
      setProblem(problems.slice(0, 3).join('. '));
      setDirty(true);
      // the same file again, after a correction, takes the place of the old rows
      setLines((old) => withPhotos(splitSizes([...old.filter((line) => !line.fromFile || line.id), ...read.map((line) => matched({ ...line, fromFile: true }))]), pool));
    } catch (error) { setProblem(error.message); }
  };

  const onPhotos = async (files, key) => {
    const big = files.filter((one) => one.size > 10 * 1024 * 1024);
    const list = files.filter((one) => one.type.startsWith('image/') && !big.includes(one)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    setProblem(big.length ? `${many(big.length, 'photo')} left out: bigger than 10 MB` : '');
    const at = shopId;
    let done = pool;
    try {
      for (let i = 0; i < list.length; i += AT_ONCE) {
        setUpload(`Uploading ${Math.min(i + AT_ONCE, list.length)} of ${list.length}`);
        const part = list.slice(i, i + AT_ONCE);
        const urls = (await uploadBannerImages(token, part))?.data?.urls || [];
        if (urls.length !== part.length) throw new Error('Some photos were not uploaded. Try them again.');
        done = [...done, ...part.map((one, n) => ({ url: urls[n], name: one.name }))];
      }
    } catch (error) { setProblem(error.message); }
    setUpload('');
    if (shopNow.current !== at) return;
    setPool(done);
    setDirty(true);
    if (key) { if (done.length > pool.length) { set(key, { photo: done[done.length - 1].url }); setPhotoOf(''); } } else setLines((old) => withPhotos(old, done));
  };

  /** Once chosen, every line with the same word gets it. The server remembers the word for the next list. */
  const onPlace = (line, place) => {
    const word = norm(line.categoryText);
    setDirty(true);
    if (word) setAll((old) => ({ ...old, words: { ...old.words, [word]: place } }));
    setLines((old) => old.map((one) => (one.key === line.key || (groupOf(line) && groupOf(one) === groupOf(line) && one.state !== 'DONE') || (word && !one.place && norm(one.categoryText) === word && one.state !== 'DONE') ? { ...one, place } : one)));
  };
  const open = lines.filter((line) => !['DONE', 'WAITING'].includes(line.state));
  const change = (values) => { setDirty(true); setLines((old) => old.map((line) => (['DONE', 'WAITING'].includes(line.state) ? line : { ...line, ...values }))); };

  const onMade = (place) => {
    setAll((old) => ({ ...old, places: [...old.places, place] }));
    const line = making.key && lines.find((one) => one.key === making.key);
    if (line) onPlace(line, place); else change({ place });
    setMaking(null);
  };

  const remove = async (line) => {
    if (line.raw) dropped.current.add(line.raw);
    try {
      if (line.id) await removeQuickAdd(token, shopId, line.id);
      setLines((old) => old.filter((one) => one.key !== line.key));
    } catch (error) { setProblem(error.message); }
  };

  const goLive = async () => {
    setBusy('live'); setProblem('');
    try {
      await makeShopLive(token, shopId);
      setShop((old) => ({ ...old, waitsFor: null }));
      setLines((old) => old.map((line) => (line.state === 'WAITING' ? { ...line, note: '' } : line)));
    } catch (error) { setProblem(error.message); }
    setBusy('');
  };

  const ready = open.filter((line) => !Object.keys(wrongIn(line, gst)).length);
  const waiting = lines.filter((line) => line.state === 'WAITING');
  const save = async (add) => {
    const list = add ? ready : open.filter((line) => line.name.trim());
    if (list.some((line) => !line.gst && !gst)) { setProblem('Choose the GST first'); return; }
    setBusy(add ? 'add' : 'save'); setProblem(''); setSaid('');
    const at = shopId;
    try {
      const { data: ids } = await saveQuickAdd(token, shopId, list.map((line) => toServer(line, gst)), add);
      if (shopNow.current !== at) return;
      const idOf = new Map(list.map((line, i) => [line.key, ids[i]]));
      setLines((old) => old.map((line) => (idOf.has(line.key) ? { ...line, id: idOf.get(line.key), gst: line.gst || gst, state: add ? 'WAITING' : 'DRAFT', note: '' } : line)));
      if (add) running.current = [...running.current, ...ids]; else setSaid(`${many(countOf(list))} saved for later`);
      setDirty(add && list.length < open.length);
    } catch (error) { setProblem(error.message); }
    setBusy('');
  };

  // The server adds them one by one: ask until none is on its way, or until they have to wait for the owner or the plan.
  const isWaiting = waiting.length > 0;
  useEffect(() => {
    if (!isWaiting) return undefined;
    let timer;
    let stopped = false;
    const ask = async () => {
      let again = POLL;
      try {
        const { data } = await fetchQuickAdd(token, shopId, running.current);
        if (stopped) return;
        const rows = new Map(data.lines.map((row) => [row.id, row]));
        setShop(data);
        setLines((old) => old.map((line) => {
          const row = line.state === 'WAITING' && rows.get(line.id);
          return row ? { ...line, state: row.state, note: row.note || '' } : line;
        }));
        if (data.waitsFor) again = POLL * 15;
      } catch { again = POLL * 5; }
      if (!stopped) timer = setTimeout(ask, again);
    };
    timer = setTimeout(ask, 800);
    return () => { stopped = true; clearTimeout(timer); };
  }, [isWaiting, token, shopId]);

  const download = () => {
    const url = URL.createObjectURL(new Blob([excelFile(places)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `Deal360-products${shop ? `-${(shops.find((one) => one.value === shopId)?.label || '').split(',')[0].replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')}` : ''}.xlsx`.replace('-.xlsx', '.xlsx') });
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  const used = new Set(lines.map((line) => line.photo).filter(Boolean));
  const online = countOf([...open.filter((line) => ready.includes(line)), ...waiting].filter((line) => line.marketplace && !marketNeeds(line).length));
  const after = (shop?.online || 0) + online;
  const over = shop?.onlineLimit != null && after > shop.onlineLimit;
  const lack = (test, one, more_) => { const n = countOf(open.filter(test)); return n ? `${n} ${n === 1 ? one : more_}` : ''; };
  const noPrice = (line) => !line.ask && !(Number(line.price) > 0);
  const noneHas = open.filter((line) => noPrice(line) && !inMpos(line) && !line.priced).map((line) => line.key); // when one size has a price, the others need one too
  const gaps = [
    lack(noPrice, 'needs a price', 'need a price'), lack((line) => marketNeeds(line).includes('category'), 'needs a category', 'need a category'), lack((line) => marketNeeds(line).includes('photo'), 'needs a photo', 'need a photo'),
  ].filter(Boolean).join(', ');
  const done = countOf(lines.filter((line) => line.state === 'DONE'));
  const failed = lines.filter((line) => line.state === 'FAILED').length;
  const notLive = shop?.waitsFor === NOT_LIVE;
  const status = busy === 'add' || (isWaiting && !shop?.waitsFor) ? `Adding, ${done} done` : isWaiting ? `${many(countOf(waiting))} saved. ${countOf(waiting) === 1 ? 'It goes' : 'They go'} in by ${countOf(waiting) === 1 ? 'itself' : 'themselves'}. ${shop.waitsFor}.`
    : said || [done && `${many(done)} added`, failed && `${failed} to correct`].filter(Boolean).join(', ');
  const photo = lines.find((line) => line.key === photoOf);
  const picker = (key) => { const next = new URLSearchParams(params); if (key) next.set('from', key); else next.delete('from'); setParams(next, { replace: true }); };
  const chooseShop = (value) => { const next = new URLSearchParams(params); if (value) next.set('businessId', value); else next.delete('businessId'); if (!dirty || window.confirm('Leave this list? It is not saved.')) setParams(next, { replace: true }); };
  const allPlace = open.length > 0 && open.every((line) => line.place && placeKey(line.place) === placeKey(open[0].place)) ? open[0].place : null;
  const onlyMpos = open.length > 0 && open.every((line) => !line.marketplace);
  const photos = (
    <DropBox label="Photos" id="qa-photos" accept="image/*" multiple busy={!!upload || !shop} onFiles={(files) => onPhotos(files)}>
      <span><b>{upload || 'Choose photos'}</b>{!upload && ' or drop them here'}</span>
      <small>{pool.length ? `${many(pool.length, 'photo')} added, ${pool.filter((one) => used.has(one.url)).length} placed` : excel ? 'They are matched by the file name' : 'All at once'}</small>
    </DropBox>
  );

  return (
    <form className="bf qa" onSubmit={(e) => e.preventDefault()} noValidate>
      <header><h1>Quick add products</h1>{excel && <button type="button" className="bf-plain" disabled={!all || (!!shopId && !shop)} onClick={download}>Download the Excel file</button>}</header>
      {added && added.id === shopId && <p className="bf-said" role="status">{`${added.name} is live.`} <a href={added.message} target="_blank" rel="noopener noreferrer">Send the app link on WhatsApp</a></p>}
      <div className="qa-ways" role="group" aria-label="Where the list comes from">
        <button type="button" aria-pressed={!excel} onClick={() => picker('')}>From WhatsApp</button>
        <button type="button" aria-pressed={excel} onClick={() => picker('excel')}>From Excel</button>
      </div>
      <div className="qa-top">
        <div className="qa-left">
          <div className="bf-field is-wide"><span>Shop</span><SearchableSelect label="Shop" value={shopId} options={shops} clearable={false} placeholder="Choose the shop" searchPlaceholder="Name or mobile number" onChange={chooseShop} /></div>
          {!excel && <div className="bf-field"><span>Category for all</span><PlacePick label="Category for all" place={allPlace} places={places} all={leaves} onNew={canCategory || canSub ? (name) => setMaking({ name }) : undefined} placeholder="Search" onPick={(place) => change({ place })} /></div>}
          <div className={`bf-field${excel ? ' is-wide' : ''}`}><label htmlFor="qa-gst">{excel ? 'GST where it is empty' : 'GST for all'}</label><select id="qa-gst" value={gst} onChange={(e) => setGst(e.target.value)}><option value="">Choose</option>{GST.map((rate) => <option key={rate} value={rate}>{`${rate}%`}</option>)}</select></div>
        </div>
        {excel ? (
          <DropBox label="Excel file" id="qa-file" accept=".xlsx" busy={!shop} onFiles={onExcel}>
            {file ? <><b className="is-name">{file.name}</b><small>{`${many(file.count)} read`}</small><b>Choose another</b></> : <><span><b>Choose the file</b> or drop it here</span><small>The filled Excel file</small></>}
          </DropBox>
        ) : photos}
        {excel ? photos : <div className="bf-field"><label htmlFor="qa-text">Text from WhatsApp</label><textarea id="qa-text" value={text} disabled={!shop} placeholder={'Basmati Rice 1 kg 120 mrp 135\nWagh Bakri Tea 250 g 140'} onChange={(e) => onText(e.target.value)} /></div>}
      </div>
      {shop && (
        <div className="qa-where">
          {!excel && open.length > 0 && (
            <div className="qa-ways" role="group" aria-label="Where to show them">
              <button type="button" aria-pressed={!onlyMpos} onClick={() => change({ marketplace: true })}>MPOS and Marketplace</button>
              <button type="button" aria-pressed={onlyMpos} onClick={() => change({ marketplace: false })}>Only MPOS</button>
            </div>
          )}
          <p className={over ? 'is-wrong' : ''}><b>{shop.onlineLimit == null ? shop.online : `${shop.online} of ${shop.onlineLimit}`}</b>{` online products used${online ? `, ${after} after this` : ''}${over ? '. The rest stays only in MPOS.' : ''}`}</p>
          {notLive ? <p>{`${NOT_LIVE}.`} <button type="button" className="bf-link" disabled={!!busy} onClick={goLive}>{busy === 'live' ? 'Making it live…' : 'Make live now'}</button></p>
            : shop.waitsFor && <p>{`${shop.waitsFor}.`} <Link to={`/admin/businesses/${shopId}`}>Open the shop</Link></p>}
        </div>
      )}
      {lines.length > 0 && (
        <div className="qa-list">
          <div className="qa-head" aria-hidden="true"><span>Photo</span><span>Name</span><span>Size</span><span>Price</span><span>MRP</span><span>Qty</span><span>Category</span><span>Marketplace</span><span /></div>
          <ul>
            {lines.map((line) => (
              <Row key={line.key} line={line} gst={gst} places={places} all={leaves} onNew={canCategory || canSub ? (name) => setMaking({ name: name || line.categoryText || '', key: line.key }) : undefined} choices={line.place ? undefined : findAnywhere(line.categoryText, places, leaves, words).choices} more={more === line.key} onMore={() => setMore(more === line.key ? '' : line.key)}
                onChange={(values) => set(line.key, values)} onPlace={(place) => onPlace(line, place)} onPhoto={() => setPhotoOf(line.key)} onRemove={() => remove(line)} />
            ))}
          </ul>
        </div>
      )}
      {shop && lines.length < MAX && <button type="button" className="bf-link qa-add" onClick={() => { setDirty(true); setLines((old) => [...old, newLine()]); }}>+ Add a line</button>}
      <footer className="bf-bar">
        <p className={problem ? 'is-bad' : gaps ? 'is-wrong' : ''} role={problem ? 'alert' : 'status'}>{problem || [status, gaps].filter(Boolean).join('. ')}</p>
        {noneHas.length > 1 && <button type="button" className="bf-link" onClick={() => { setDirty(true); setLines((old) => old.map((line) => (noneHas.includes(line.key) ? { ...line, ask: true, price: '', mrp: '', ...(line.state === 'FAILED' ? { note: '', state: 'DRAFT' } : {}) } : line))); }}>Ask for price where it is empty</button>}
        <button type="button" className="bf-plain" disabled={!open.length || !!busy || !!upload} onClick={() => save(false)}>{busy === 'save' ? 'Saving…' : 'Save for later'}</button>
        <button type="button" className="bf-main" disabled={!shop || !open.length || (gst !== '' && !ready.length) || !!busy || !!upload} onClick={() => (ready.length ? save(true) : setProblem('Choose the GST first'))}>{busy === 'add' ? 'Adding…' : ready.length ? `Add ${many(countOf(ready))}` : 'Add products'}</button>
      </footer>
      {making && <NewCategory token={token} name={making.name} industry={shop?.industry} canCategory={canCategory} canSub={canSub} onClose={() => setMaking(null)} onMade={onMade} />}
      {photo && <PhotoDialog line={photo} pool={pool} used={used} busy={!!upload} onFiles={(files) => onPhotos(files.slice(0, 1), photo.key)} onPick={(url) => { set(photo.key, { photo: url }); setPhotoOf(''); }} onClose={() => setPhotoOf('')} />}
    </form>
  );
}

export default QuickAddPage;
