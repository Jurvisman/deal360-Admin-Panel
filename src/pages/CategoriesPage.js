import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import CatalogBulkImportModal from '../components/CatalogBulkImportModal';
import NavIcon from '../components/NavIcon';
import { useIsPhone } from '../components/useIsPhone';
import { fetchCategoryRows, placeCategory } from '../services/adminApi';
import { useLeaveGuard } from './BusinessAddPage';
import CategoryEditor from './CategoryEditor';
import { Dialog } from './leadParts';
import { LEVELS, chainOf, childrenOf, insideText, isHomePage, isPicture, keyOf, levelIndex, putAt } from './categoryLevels';
import './Business.css';
import './Categories.css';
import './Top20Leads.css';

const LEAVE = 'Leave this? What you changed is not saved.';
const Thumb = ({ row }) => {
  const url = [row.image, row.icon].find(isPicture);
  return <i className="ct-thumb">{url ? <img src={url} alt="" loading="lazy" /> : row.name.slice(0, 1).toUpperCase()}</i>;
};

function CategoriesPage({ token, canSee, allowedActions }) {
  const isPhone = useIsPhone();
  const [params, setParams] = useSearchParams();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [said, setSaid] = useState('');
  const [query, setQuery] = useState('');
  const [showHidden, setShowHidden] = useState(false);
  const [adding, setAdding] = useState(null); // { level, parent }
  const [editing, setEditing] = useState(false); // phone: the sheet of the chosen row
  const [importing, setImporting] = useState(false);
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState('');
  const dirty = useRef(false);
  const [isDirty, setIsDirty] = useState(false);
  // The editor writes the ref, the leave guard needs a value that draws again.
  const dirtyRef = useMemo(() => ({ get current() { return dirty.current; }, set current(value) { dirty.current = value; setIsDirty(value); } }), []);
  useLeaveGuard(isDirty);

  const can = useMemo(() => {
    const ask = (level, action) => allowedActions.has(`ADMIN_${level}_${action}`);
    ask.fields = allowedActions.has('ADMIN_DYNAMIC_FIELDS_UPDATE');
    return ask;
  }, [allowedActions]);

  const load = useCallback(async () => {
    try {
      setRows((await fetchCategoryRows(token))?.data || []);
      setError('');
    } catch (problem) { setError(problem.message); }
  }, [token]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!said) return undefined;
    const timer = setTimeout(() => setSaid(''), 5000);
    return () => clearTimeout(timer);
  }, [said]);

  const chosen = rows?.find((row) => keyOf(row) === params.get('at')) || null;
  const chain = useMemo(() => (rows && chosen ? chainOf(rows, chosen) : []), [rows, chosen]);
  const mayLeave = () => !dirty.current || window.confirm(LEAVE);
  const go = (key) => setParams(key ? { at: key } : {}, { replace: true });
  const pick = (row) => {
    if (!mayLeave()) return false;
    setAdding(null); setEditing(false); setQuery(''); setSaid('');
    if (row && !row.active) setShowHidden(true);
    go(row ? keyOf(row) : '');
    return true;
  };
  const startAdding = (level, parent) => { if (mayLeave()) { setSaid(''); setEditing(false); setAdding({ level, parent }); } };
  const close = () => { if (mayLeave()) { setAdding(null); if (isPhone) setEditing(false); else if (!adding) pick(null); } };
  const done = async (text, key) => {
    setAdding(null); setSaid(text);
    if (isPhone) setEditing(false);
    await load();
    go(key);
  };
  const order = async (row, target) => {
    if (row === target || row.parentId !== target.parentId) return;
    const next = putAt(rows, row, target);
    setRows(next.rows); setError('');
    try { await placeCategory(token, row.level, row.id, { parentId: row.parentId, position: next.position }); } catch (problem) { await load(); setError(problem.message); }
  };
  const count = (row, fields) => setRows((old) => old.map((item) => (keyOf(item) === keyOf(row) ? { ...item, fields } : item)));

  if (!rows) return <div className="ct bf"><p className={error ? 'bf-bad' : 'bf-wait'} role={error ? 'alert' : undefined}>{error || 'Loading…'}</p></div>;

  const hidden = rows.filter((row) => !row.active).length;
  const visible = (list) => list.filter((row) => !isHomePage(row) && (row.active || showHidden));
  const inside = (row) => (row.active ? insideText(rows, row) : 'Hidden');
  const text = query.trim().toLowerCase();
  const found = text ? rows.filter((row) => !isHomePage(row) && row.name.toLowerCase().includes(text)).sort((a, b) => Number(b.active) - Number(a.active) || a.name.toLowerCase().indexOf(text) - b.name.toLowerCase().indexOf(text)).slice(0, 40) : null;
  const editor = (adding || chosen) && (
    <CategoryEditor key={adding ? `new-${adding.level}-${adding.parent?.id}` : keyOf(chosen)} token={token} rows={rows} row={adding ? undefined : chosen} level={adding ? adding.level : chosen.level} parent={adding?.parent}
      can={can} canSee={canSee} dirtyRef={dirtyRef} onOrder={order} onCount={count} onDone={done} onClose={close} />
  );
  const addButton = (i, parent, label) => can(LEVELS[i].key, 'CREATE') && (!i || parent) && (
    <button type="button" className="ct-add" onClick={() => startAdding(LEVELS[i].key, parent)}><NavIcon name="plus" size={16} />{label}</button>
  );

  const columns = () => (
    <div className="ct-cols">
      {LEVELS.map((level, i) => {
        const parent = chain[i - 1];
        const list = !i || parent ? visible(childrenOf(rows, parent)) : null;
        const canDrag = can(level.key, 'UPDATE');
        return (
          <section key={level.key} aria-label={level.label}>
            <h2>{level.label}<span>{list ? list.length : ''}</span></h2>
            <ul>
              {list?.map((row) => (
                <li key={row.id}>
                  <button type="button" className={over === keyOf(row) ? 'is-over' : ''} aria-current={chain[i] === row ? 'true' : undefined} draggable={canDrag} onClick={() => pick(row)}
                    onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', row.name); setDrag(row); }}
                    onDragOver={(e) => { if (drag && drag !== row && drag.level === row.level) { e.preventDefault(); setOver(keyOf(row)); } }}
                    onDragLeave={() => setOver('')} onDragEnd={() => { setDrag(null); setOver(''); }}
                    onDrop={(e) => { e.preventDefault(); if (drag?.level === row.level) order(drag, row); setDrag(null); setOver(''); }}>
                    <Thumb row={row} /><b>{row.name}{!/^\d+$/.test(inside(row)) && <small>{inside(row)}</small>}</b>{/^\d+$/.test(inside(row)) && <em>{inside(row)}</em>}
                  </button>
                </li>
              ))}
              {list && !list.length && <li><p>Nothing here yet</p></li>}
              {!list && chain.length === i - 1 && <li><p>{`Choose ${i === 1 ? 'an' : 'a'} ${LEVELS[i - 1].one}`}</p></li>}
            </ul>
            {addButton(i, parent, i ? `Add in ${parent?.name}` : 'Add industry')}
          </section>
        );
      })}
    </div>
  );

  const phone = () => {
    const [industry, main, category] = chain;
    const head = (i, label, parent, row) => (
      <header><h2>{label}</h2>{row && <button type="button" className="ct-link" onClick={() => { if (pick(row)) setEditing(true); }}>{`Edit ${row.name}`}</button>}{addButton(i, parent, 'Add')}</header>
    );
    const mains = industry && visible(childrenOf(rows, industry));
    const cats = main && visible(childrenOf(rows, main));
    return (
      <div className="ct-phone">
        <section>{head(0, 'Industry', null, industry)}
          <div className={`ct-chips ${industry ? '' : 'is-open'}`}>{visible(childrenOf(rows)).map((row) => <button key={row.id} type="button" aria-pressed={row === industry} className={row.active ? '' : 'is-off'} onClick={() => pick(row)}>{row.name}</button>)}</div>
        </section>
        {industry && <section>{head(1, `In ${industry.name}`, industry, main)}
          <div className="ct-photos">{mains.map((row) => <button key={row.id} type="button" aria-pressed={row === main} className={row.active ? '' : 'is-off'} onClick={() => pick(row)}><Thumb row={row} /><span>{row.name}</span></button>)}{!mains.length && <p>Nothing here yet</p>}</div>
        </section>}
        {main && <section>{head(2, `In ${main.name}`, main)}
          <ul>
            {cats.map((row) => (
              <li key={row.id}>
                <button type="button" aria-expanded={row === category} onClick={() => pick(row === category ? main : row)}><Thumb row={row} /><b>{row.name}<small>{inside(row).replace(/^(\d+)$/, '$1 inside')}</small></b><NavIcon name="down" size={18} /></button>
                {row === category && (
                  <div>
                    {visible(childrenOf(rows, row)).map((sub) => <button key={sub.id} type="button" onClick={() => { if (pick(sub)) setEditing(true); }}><b>{sub.name}</b><small>{inside(sub)}</small></button>)}
                    <footer>{addButton(3, row, `Add in ${row.name}`)}<button type="button" className="ct-link" onClick={() => { if (pick(row)) setEditing(true); }}>Edit</button></footer>
                  </div>
                )}
              </li>
            ))}
            {!cats.length && <li><p>Nothing here yet</p></li>}
          </ul>
        </section>}
      </div>
    );
  };

  return (
    <div className="ct bf">
      <div className="ct-top">
        <label className="ct-search"><NavIcon name="search" size={17} /><input type="search" aria-label="Search any category" placeholder="Search any category" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <div>
          {hidden > 0 && <button type="button" className="ct-link" aria-pressed={showHidden} onClick={() => setShowHidden(!showHidden)}><NavIcon name="eye" size={16} />{showHidden ? 'Do not show hidden' : `Show hidden (${hidden})`}</button>}
          {can('MAIN_CATEGORY', 'CREATE') && <button type="button" className="ct-link" onClick={() => { if (mayLeave()) setImporting(true); }}><NavIcon name="list" size={16} />Bulk import</button>}
        </div>
      </div>
      {error && <p className="bf-bad" role="alert">{error}</p>}
      {said && <p className="bf-said" role="status">{said}</p>}
      {found ? (
        <ul className="ct-found">
          {found.map((row) => <li key={keyOf(row)}><button type="button" onClick={() => { if (pick(row) && row.level === 'SUB_CATEGORY') setEditing(true); }}><Thumb row={row} /><b>{row.name}<small>{chainOf(rows, row).slice(0, -1).map((item) => item.name).join(' / ') || 'Industry'}</small></b><small>{row.active ? LEVELS[levelIndex(row)].label : 'Hidden'}</small></button></li>)}
          {!found.length && <li><p>{`Nothing is called "${query.trim()}"`}</p></li>}
        </ul>
      ) : isPhone ? phone() : (
        <div className={`ct-main ${editor ? 'has-edit' : ''}`}>{columns()}{editor && <aside>{editor}</aside>}</div>
      )}
      {isPhone && editor && (adding || editing) && <Dialog label="Category" className="ct-sheet" onClose={close}>{editor}</Dialog>}
      {importing && <CatalogBulkImportModal token={token} industries={rows.filter((row) => row.level === 'INDUSTRY')} onClose={() => setImporting(false)} onImportSuccess={() => { load(); }} />}
    </div>
  );
}

export default CategoriesPage;
