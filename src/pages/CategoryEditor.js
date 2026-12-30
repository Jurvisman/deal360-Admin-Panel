import { useEffect, useRef, useState } from 'react';
import NavIcon from '../components/NavIcon';
import ToggleSwitch from '../components/ToggleSwitch';
import { createAttributeMapping, deleteAttributeMapping, listAttributeDefinitions, listAttributeMappings, placeCategory, updateAttributeMapping } from '../services/adminApi';
import { Upload } from './BusinessFormCards';
import { Dialog } from './leadParts';
import { LEVELS, chainOf, childrenOf, isPicture, keyOf, levelIndex, nameMistake, newPath, things } from './categoryLevels';

const Picture = ({ token, label, url, disabled, onChange }) => (
  <div className="ct-pic">
    <i>{isPicture(url) && <img src={url} alt="" />}</i>
    <span>{label}</span>
    {!disabled && <Upload token={token} label={label} accept="image/*" onDone={onChange}>{url ? 'Change' : 'Upload'}</Upload>}
  </div>
);

const ruleText = (item) => [item.required && 'Must fill', item.filterable && 'Buyers can filter'].filter(Boolean).join(', ') || 'Optional';

/** The boxes a seller sees when they add a product here. Each change is saved at once. */
const SellerFields = ({ token, chain, canEdit, canOpenFields, onCount }) => {
  const [own, setOwn] = useState(null);
  const [above, setAbove] = useState([]);
  const [all, setAll] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const row = chain[chain.length - 1];
  const rowKey = keyOf(row);
  const field = LEVELS[levelIndex(row)].field;

  const load = async () => {
    const parts = await Promise.all(chain.filter((item) => LEVELS[levelIndex(item)].field).map(async (item) => {
      const found = (await listAttributeMappings(token, { [LEVELS[levelIndex(item)].field]: item.id }))?.data?.mappings || [];
      return found.sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)).map((one) => ({ ...one, from: item.name }));
    }));
    const mine = parts.pop() || [];
    return { mine, others: parts.flat().filter((item) => item.active !== false && !mine.some((one) => one.attributeId === item.attributeId)) };
  };
  useEffect(() => {
    let live = true;
    load().then(({ mine, others }) => { if (live) { setOwn(mine); setAbove(others); } }).catch((error) => { if (live) { setOwn([]); setProblem(error.message); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, rowKey]);

  const run = async (work) => {
    setBusy(true); setProblem('');
    try {
      await work();
      const { mine, others } = await load();
      setOwn(mine); setAbove(others); onCount(row, mine.length);
    } catch (error) { setProblem(error.message); }
    setBusy(false);
  };
  const startAdding = () => {
    setAdding(true);
    if (!all) listAttributeDefinitions(token, true).then((res) => setAll(res?.data?.definitions || [])).catch((error) => { setAll([]); setProblem(error.message); });
  };
  const add = (attributeId) => run(async () => {
    await createAttributeMapping(token, { attributeId, [field]: row.id, required: false, filterable: false, searchable: false, active: true, sortOrder: Math.max(0, ...own.map((item) => item.sortOrder || 0)) + 1 });
    setAdding(false);
  });
  const used = new Set([...(own || []), ...above].map((item) => item.attributeId));

  return (
    <section className="ct-fields">
      <h3>What the seller fills{canEdit && !adding && <button type="button" className="ct-link" onClick={startAdding}>Add</button>}</h3>
      {adding && (
        <div className="ct-addfield">
          <select aria-label="Choose what to add" value="" disabled={busy || !all} onChange={(e) => add(Number(e.target.value))}>
            <option value="">{all ? 'Choose' : 'Loading…'}</option>
            {all?.filter((item) => !used.has(item.id)).sort((a, b) => a.label.localeCompare(b.label)).map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
          <button type="button" className="ct-link" onClick={() => setAdding(false)}>Close</button>
          {canOpenFields && <small>Not in the list? <a href="/admin/product-attribute" target="_blank" rel="noreferrer">Make it in Product fields</a></small>}
        </div>
      )}
      {!own && <p>Loading…</p>}
      {own && !own.length && !above.length && !problem && <p>Only the usual boxes: name, price, photo and stock.</p>}
      <ul>
        {own?.map((item) => (
          <li key={item.id}>
            <button type="button" aria-expanded={openId === item.id} disabled={!canEdit} onClick={() => setOpenId(openId === item.id ? null : item.id)}><b>{item.label || item.attributeKey}</b><small>{item.active === false ? 'Off' : ruleText(item)}</small></button>
            {openId === item.id && (
              <div>
                {[['required', 'Must fill'], ['filterable', 'Buyers can filter']].map(([key, text]) => (
                  <label key={key}><input type="checkbox" checked={!!item[key]} disabled={busy} onChange={(e) => run(() => updateAttributeMapping(token, item.id, { [key]: e.target.checked }))} />{text}</label>
                ))}
                {item.active === false && <button type="button" className="ct-link" disabled={busy} onClick={() => run(() => updateAttributeMapping(token, item.id, { active: true }))}>Turn on</button>}
                <button type="button" className="ct-link is-bad" disabled={busy} onClick={() => run(() => deleteAttributeMapping(token, item.id))}>Remove</button>
              </div>
            )}
          </li>
        ))}
        {above.map((item) => <li key={item.id}><p><b>{item.label || item.attributeKey}</b><small>{`${ruleText(item)}, from ${item.from}`}</small></p></li>)}
      </ul>
      {problem && <p className="is-bad" role="alert">{problem}</p>}
    </section>
  );
};

const childrenText = (row, n) => { const { one } = LEVELS[levelIndex(row) + 1]; return `${n} ${n === 1 ? one : one.replace(/y$/, 'ies')}`; };

const MoveDialog = ({ token, rows, row, onClose, onDone }) => {
  const [to, setTo] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const parents = rows.filter((item) => item.level === LEVELS[levelIndex(row) - 1].key && item.id !== row.parentId && item.active);
  const groups = new Map();
  parents.forEach((item) => {
    const above = chainOf(rows, item).slice(0, -1).map((one) => one.name).join(' / ');
    groups.set(above, [...(groups.get(above) || []), item]);
  });
  const options = (list) => list.map((item) => <option key={item.id} value={item.id}>{item.name}</option>);
  const target = parents.find((item) => String(item.id) === to);
  const children = childrenOf(rows, row).length;
  const goes = [children && childrenText(row, children), things(row)].filter(Boolean).join(', ');
  const twin = target && nameMistake(rows, row.level, row.name, target.id, row.id);
  const move = async () => {
    setBusy(true); setProblem('');
    try { await placeCategory(token, row.level, row.id, { parentId: target.id }); onDone(`${row.name} is now in ${target.name}`); } catch (error) { setProblem(error.message); setBusy(false); }
  };
  return (
    <Dialog label="Move" className="t20l-box" onClose={onClose}>
      <div className="bf-dialog">
        <h2>{`Move ${row.name}`}</h2>
        <label>{`New ${LEVELS[levelIndex(row) - 1].one}`}<select value={to} onChange={(e) => setTo(e.target.value)}><option value="">Choose</option>{[...groups].map(([name, list]) => (name ? <optgroup key={name} label={name}>{options(list)}</optgroup> : options(list)))}</select></label>
        {goes && <p>{`Everything inside goes with it: ${goes}.`}</p>}
        {(problem || twin) && <p className="bf-bad" role="alert">{problem || twin}</p>}
        <footer><button type="button" className="bf-plain" onClick={onClose}>Cancel</button><button type="button" className="bf-main" disabled={!target || !!twin || busy} onClick={move}>{busy ? 'Moving…' : 'Move'}</button></footer>
      </div>
    </Dialog>
  );
};

const DeleteDialog = ({ token, rows, row, canHide, onClose, onDone, onHide }) => {
  const [shops, setShops] = useState(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const level = LEVELS[levelIndex(row)];
  useEffect(() => {
    let live = true;
    level.impact(token, row.id).then((res) => { const c = res?.data?.counts || {}; if (live) setShops(Math.max(c.businessProfiles || 0, c.businessCategoryMappings || 0)); }).catch((error) => { if (live) setProblem(error.message); });
    return () => { live = false; };
  }, [token, level, row.id]);
  const children = childrenOf(rows, row).length;
  const inside = [children && childrenText(row, children), things(row), shops && `${shops} ${shops === 1 ? 'shop' : 'shops'}`, row.fields && `${row.fields} seller ${row.fields === 1 ? 'field' : 'fields'}`].filter(Boolean).join(', ');
  const remove = async () => {
    setBusy(true); setProblem('');
    try { await level.remove(token, row.id); onDone(`${row.name} is deleted`); } catch (error) { setProblem(/^Delete failed/.test(error.message) ? 'Something old still uses it, so it cannot be deleted. Hide it instead.' : error.message); setBusy(false); }
  };
  return (
    <Dialog label="Delete" className="t20l-box" onClose={onClose}>
      <div className="bf-dialog">
        <h2>{inside ? `${row.name} cannot be deleted` : `Delete ${row.name}?`}</h2>
        {inside ? <p>{`It is used by: ${inside}. ${row.active ? 'Hide it, and it goes away from the app but nothing is lost.' : 'It is already hidden from the app.'}`}</p> : <p>{shops === null && !problem ? 'Checking if something uses it…' : 'Nothing uses it. It cannot be brought back.'}</p>}
        {problem && <p className="bf-bad" role="alert">{problem}</p>}
        <footer>
          <button type="button" className="bf-plain" onClick={onClose}>Cancel</button>
          {(inside || problem) && row.active && canHide && <button type="button" className="bf-main" onClick={onHide}>Hide it</button>}
          {!inside && <button type="button" className="bf-plain is-red" disabled={shops === null || busy} onClick={remove}>{busy ? 'Deleting…' : 'Delete'}</button>}
        </footer>
      </div>
    </Dialog>
  );
};

/** Everything about one row, or the form of a new one under `parent`. */
const CategoryEditor = ({ token, rows, row, level, parent, can, canSee, dirtyRef, onOrder, onCount, onDone, onClose }) => {
  const first = { name: row?.name || '', image: row?.image || '', icon: row?.icon || '', active: row ? row.active : true };
  const [form, setForm] = useState(first);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState('');
  const nameRef = useRef(null);
  const info = LEVELS.find((item) => item.key === level);
  const chain = row ? chainOf(rows, row) : parent ? chainOf(rows, parent) : [];
  const allowed = can(level, row ? 'UPDATE' : 'CREATE');
  const changed = Object.keys(first).some((key) => first[key] !== form[key]);
  useEffect(() => { dirtyRef.current = changed; return () => { dirtyRef.current = false; }; }, [dirtyRef, changed]);
  useEffect(() => { if (!row) nameRef.current?.focus(); }, [row]);
  const set = (key) => (value) => { setForm((old) => ({ ...old, [key]: value })); setProblem(''); };

  const send = async (values) => {
    if (busy) return;
    const wrong = nameMistake(rows, level, values.name, row ? row.parentId : parent?.id ?? null, row?.id);
    if (wrong && (!row || values.name !== row.name)) { setProblem(wrong); return; }
    setBusy(true); setProblem('');
    const name = values.name.trim();
    const body = { name, [info.image]: values.image, [info.icon]: values.icon, active: values.active ? 1 : 0, path: row ? row.path || undefined : newPath(rows, level, name, parent) };
    if (info.parent) body[info.parent] = row ? row.parentId : parent.id;
    if (!row && level === 'CATEGORY') body.hasSubCategory = 1;
    try {
      const made = await (row ? info.update(token, row.id, body) : info.create(token, body));
      dirtyRef.current = false;
      onDone(row ? 'Saved' : `${name} is added`, `${level}-${row?.id ?? made?.data?.id ?? made?.data?.industryId}`);
      setForm({ ...values, name });
    } catch (error) { setProblem(error.message.replace(/^(Create|Update) failed: /, '')); }
    setBusy(false);
  };
  const siblings = row ? rows.filter((item) => item.level === level && item.parentId === row.parentId && (item.active || item === row)) : [];
  const at = siblings.indexOf(row);
  const inside = row && things(row);

  return (
    <form className="ct-edit" onSubmit={(e) => { e.preventDefault(); send(form); }}>
      <header>
        <div><h2>{row ? row.name : `New ${info.one}`}</h2><small>{(row ? chain.slice(0, -1) : chain).map((item) => item.name).join(' / ') || (row ? 'Industry' : 'Shown in the industry list')}</small></div>
        <button type="button" aria-label="Close" onClick={onClose}><NavIcon name="close" size={18} /></button>
      </header>
      <label className="ct-name">Name<input ref={nameRef} value={form.name} maxLength={150} readOnly={!allowed} onChange={(e) => set('name')(e.target.value)} /></label>
      {row && level === 'INDUSTRY' && form.name.trim() !== row.name && <small>Shops that already chose {row.name} keep the old name.</small>}
      <div className="ct-pics">
        <Picture token={token} label="Photo" url={form.image} disabled={!allowed} onChange={set('image')} />
        <Picture token={token} label="Icon" url={form.icon} disabled={!allowed} onChange={set('icon')} />
      </div>
      <div className="ct-line"><span>Show in the app</span><ToggleSwitch id="ct-active" checked={form.active} disabled={!allowed} onChange={set('active')} label={<span className="ct-hear">Show in the app</span>} /></div>
      {row?.active && !form.active && <small>{`It goes away from the app${inside ? `. ${inside} stay saved` : ''}. Nothing is deleted.`}</small>}
      {row && allowed && (
        <>
          {info.parent && <div className="ct-line"><span>{`In ${chain[chain.length - 2]?.name || 'no industry'}`}</span><button type="button" className="ct-link" onClick={() => setDialog('move')}>Move</button></div>}
          {siblings.length > 1 && (
            <div className="ct-line"><span>{`Place ${at + 1} of ${siblings.length}`}</span><span className="ct-updown">
              <button type="button" aria-label="Move up" disabled={at < 1} onClick={() => onOrder(row, siblings[at - 1])}><NavIcon name="down" size={16} /></button>
              <button type="button" aria-label="Move down" disabled={at === siblings.length - 1} onClick={() => onOrder(row, siblings[at + 1])}><NavIcon name="down" size={16} /></button>
            </span></div>
          )}
        </>
      )}
      {row && info.field && <SellerFields key={keyOf(row)} token={token} chain={chain} canEdit={can.fields} canOpenFields={canSee('/admin/product-attribute')} onCount={onCount} />}
      {problem && <p className="is-bad" role="alert">{problem}</p>}
      <footer className="bf-dialog">
        {row && can(level, 'DELETE') && <button type="button" className="ct-link is-bad" onClick={() => setDialog('delete')}>Delete</button>}
        {allowed && <button type="submit" className="bf-main" disabled={busy || !changed}>{busy ? 'Saving…' : row ? 'Save' : `Add ${info.one}`}</button>}
      </footer>
      {dialog === 'move' && <MoveDialog token={token} rows={rows} row={row} onClose={() => setDialog('')} onDone={(text) => { setDialog(''); onDone(text, keyOf(row)); }} />}
      {dialog === 'delete' && <DeleteDialog token={token} rows={rows} row={row} canHide={allowed} onClose={() => setDialog('')} onDone={(text) => { dirtyRef.current = false; onDone(text, parentKey(rows, row)); }} onHide={() => { setDialog(''); const next = { ...first, active: false }; setForm(next); send(next); }} />}
    </form>
  );
};

const parentKey = (rows, row) => { const chain = chainOf(rows, row); return chain.length > 1 ? keyOf(chain[chain.length - 2]) : ''; };

export default CategoryEditor;
