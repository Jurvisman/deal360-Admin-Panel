// Products and services of all shops in one page. What waits for our answer comes first.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ConfirmDialog, DataTable, TableRowActionMenu } from '../components';
import NavIcon from '../components/NavIcon';
import { answerCatalog, deleteProductsBulk, deleteProduct, deleteService, fetchCatalog } from '../services/adminApi';
import { CategoryDialog, ReplyDialog, STATES, answerName, answersFor, fixOf, mayDo, needsCheck, pathOf, photosOf, picture, priceText, resultText, useCatalogItem } from './catalogParts';
import { seenText } from './PeoplePage';
import { count, rupees } from './TodayCharts';
import './People.css';
import './Business.css';
import './Catalog.css';

const FILTERS = [
  ['all', 'All', 'list', () => true],
  ['check', 'To check', 'clock', needsCheck],
  ['live', 'Live', 'tick', (item) => item.state === 'LIVE'],
  ['stock', 'Out of stock', 'box', (item) => item.state === 'LIVE' && item.stock !== null && item.stock <= 0],
  ['back', 'Sent back', 'undo', (item) => item.state === 'SENT_BACK'],
  ['rejected', 'Rejected', 'ban', (item) => item.state === 'REJECTED'],
  ['draft', 'Draft', 'pencil', (item) => item.state === 'DRAFT'],
  ['mpos', 'Only in MPOS', 'shop', (item) => item.state === 'SHOP_ONLY'],
];
const WORDS = { PRODUCT: ['product', 'Products'], SERVICE: ['service', 'Services'] };
const PER_TIME = 100; // the server takes this many in one call

const Thumb = ({ item }) => (picture(item.photo) ? <img src={item.photo} alt="" loading="lazy" /> : <i aria-hidden="true"><NavIcon name={item.kind === 'SERVICE' ? 'tool' : 'box'} size={18} /></i>);
const Tags = ({ item, state }) => <>{item.changes.map((change) => <em key={change} className="pp-tag">{change}</em>)}{state && <em className={`pp-tag ${STATES[item.state][1]}`}>{STATES[item.state][0]}</em>}</>;
const shopText = (item) => [item.shop || 'No shop name', item.city].filter(Boolean).join(', ');

/** The one that is open beside the list. */
const Side = ({ token, kind, item, may, busy, onAnswer, onCategory, version }) => {
  const { data, problem, reload } = useCatalogItem(token, kind, item.id);
  useEffect(() => { if (version) reload(); }, [version, reload]);
  const photos = photosOf(data?.full);
  const [at, setAt] = useState(0);
  useEffect(() => setAt(0), [item.id]);
  return (
    <aside className="cg-side" aria-label={item.name}>
      {photos.length > 0 && <a className="cg-big" href={photos[at]} target="_blank" rel="noreferrer" aria-label="Open the photo"><img src={photos[at]} alt="" /></a>}
      {photos.length > 1 && <div className="cg-small">{photos.slice(0, 6).map((url, i) => <button key={url} type="button" aria-label={`Photo ${i + 1}`} aria-pressed={i === at} onClick={() => setAt(i)}><img src={url} alt="" /></button>)}</div>}
      <h2>{item.name}</h2>
      <p className="cg-price">{priceText(item.price, item.askPrice)}{Number(item.mrp) > Number(item.price) && <del>{rupees(item.mrp)}</del>}{item.unit && <small>{item.unit}</small>}</p>
      {!data ? <p className={problem ? 'bf-bad' : 'bf-wait'}>{problem || 'Loading…'}</p> : (
        <>
          <dl className="bf-rows">
            <div><dt>Shop</dt><dd><Link to={`/admin/businesses/${item.shopId}`}>{item.shop || data.shop.owner || 'Open'}</Link></dd></div>
            <div><dt>KYC</dt><dd><em className={`pp-tag ${data.shop.verified ? 'is-green' : 'is-red'}`}>{data.shop.verified ? 'Approved' : 'Not approved'}</em></dd></div>
            <div><dt>Category</dt><dd>{item.category || 'Not chosen'} {may.edit && <button type="button" className="bf-link" onClick={onCategory}>Change</button>}</dd></div>
            {item.stock !== null && <div><dt>Stock</dt><dd>{count(item.stock)}</dd></div>}
            {item.changes.length > 0 && <div><dt>Changed after we approved</dt><dd>{item.changes.join(', ')}</dd></div>}
          </dl>
          {(data.full.shortDescription || data.full.longDescription || data.full.fullDescription) && <p className="cg-about">{data.full.shortDescription || data.full.longDescription || data.full.fullDescription}</p>}
          {data.problems.length > 0 && <ul className="cg-stop">{data.problems.map((text) => <li key={text}>{text}</li>)}</ul>}
          <Answers item={item} may={may} busy={busy} problems={data.problems} onAnswer={onAnswer} />
        </>
      )}
      <Link className="cg-all" to={pathOf(item)}>See all details</Link>
    </aside>
  );
};

/** Our answers. When something is missing, the green button goes to where it is filled in. */
export const Answers = ({ item, may, busy, problems, onAnswer }) => {
  const fix = fixOf(item, problems, may);
  return (
    <div className="cg-answers">
      {answersFor(item, may).map((answer) => (answer === 'APPROVE' && fix ? <Link key={answer} className="is-good" to={fix[1]}>{fix[0]}</Link>
        : <button key={answer} type="button" className={answer === 'APPROVE' ? 'is-good' : answer === 'REJECT' ? 'is-bad' : undefined} disabled={busy || (answer === 'APPROVE' && problems.length > 0)} onClick={() => onAnswer(answer)}>{answerName(answer, item)}</button>))}
    </div>
  );
};

export const Said = ({ said }) => said && (
  <>
    {said.done && <p className="bf-said" role="status">{said.done}</p>}
    {said.failed?.length > 0 && <div className="cg-failed" role="alert"><b>Not done:</b><ul>{said.failed.map((text) => <li key={text}>{text}</li>)}</ul></div>}
  </>
);

function CatalogPage({ kind, token, adminUserId, canSee, allowedActions }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const may = mayDo(kind, allowedActions);
  const [one, many] = WORDS[kind];
  const kinds = [
    canSee('/admin/products') && allowedActions.has('ADMIN_PRODUCTS_READ') && ['PRODUCT', '/admin/products', 'box'],
    canSee('/admin/services') && allowedActions.has('ADMIN_CATALOG_MANAGER_READ') && ['SERVICE', '/admin/services', 'tool'],
  ].filter(Boolean);
  const seen = kinds.map(([key]) => key).join();

  const [lists, setLists] = useState({});
  const [errors, setErrors] = useState({});
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [ticked, setTicked] = useState(new Set());
  const [openId, setOpenId] = useState(null);
  const [nextId, setNextId] = useState(null); // opens when the open one is answered
  const [menu, setMenu] = useState(null);
  const [reply, setReply] = useState(null); // { answer, items }
  const [moving, setMoving] = useState(null);
  const [deleting, setDeleting] = useState([]);
  const [showing, setShowing] = useState(null); // only in MPOS until now
  const [said, setSaid] = useState(location.state?.said || null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  const load = useCallback((which) => fetchCatalog(token, which)
    .then((res) => { setLists((old) => ({ ...old, [which]: res?.data || [] })); setErrors((old) => ({ ...old, [which]: '' })); })
    .catch((error) => setErrors((old) => ({ ...old, [which]: error.message || 'Could not load the list.' }))), [token]);
  useEffect(() => { seen.split(',').filter(Boolean).forEach(load); }, [load, seen]);
  useEffect(() => { setPage(0); setQuery(''); setTicked(new Set()); setOpenId(null); setMenu(null); }, [kind]);

  const all = lists[kind];
  const filters = useMemo(() => FILTERS.map(([key, label, icon, test]) => ({ key, label, icon, test, count: (all || []).filter(test).length }))
    .filter((filter) => (filter.key !== 'mpos' && filter.key !== 'stock') || filter.count > 0 || filter.key === params.get('show')), [all, params]);
  // It opens on what is waiting for us. When nothing is waiting it shows everything, never an empty To check.
  const [everything, toCheck] = filters;
  const asked = filters.find((filter) => filter.key === params.get('show')) || toCheck;
  const show = asked === toCheck && all && !asked.count ? everything : asked;
  const checking = show.key === 'check';
  const shown = useMemo(() => {
    const text = query.trim().toLowerCase();
    return (all || []).filter(show.test).filter((item) => !text || [item.name, item.shop, item.category, item.city].some((value) => value?.toLowerCase().includes(text)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, show.key, query]);
  const open = checking ? shown.find((item) => item.id === openId) || shown.find((item) => item.id === nextId) || shown[0] : null;
  const chosen = shown.filter((item) => ticked.has(item.id));

  const pick = (key) => { setPage(0); setTicked(new Set()); setSaid(null); setParams({ show: key }, { replace: true }); };
  const after = async (text) => { setReply(null); setMoving(null); setTicked(new Set()); setSaid(text); await load(kind); setVersion((old) => old + 1); };
  const answer = async (what, items) => {
    if (what !== 'APPROVE') { setReply({ answer: what, items }); return; }
    setBusy(true); setSaid(null);
    const result = { done: 0, failed: [] };
    try {
      for (let i = 0; i < items.length; i += PER_TIME) {
        const part = (await answerCatalog(token, kind, what, items.slice(i, i + PER_TIME).map((item) => item.id))).data;
        result.done += part.done; result.failed.push(...part.failed);
      }
      await after(resultText(what, result, items.map((item) => item.name)));
    } catch (error) { await after({ ...resultText(what, result, items.map((item) => item.name)), failed: [error.message] }); }
    setBusy(false);
  };
  const answerRow = (what, items) => { setMenu(null); answer(what, items); };
  const answerOpen = (what) => {
    const at = shown.indexOf(open);
    setOpenId(open.id);
    setNextId((shown[at + 1] || shown[at - 1] || open).id);
    answer(what, [open]);
  };
  const remove = async () => {
    const items = deleting;
    setDeleting([]); setSaid(null); setBusy(true);
    let done = 0;
    const failed = [];
    if (kind === 'PRODUCT' && items.length > 1) {
      try {
        for (let i = 0; i < items.length; i += PER_TIME) {
          const part = items.slice(i, i + PER_TIME);
          await deleteProductsBulk(token, part.map((item) => item.id));
          done += part.length;
        }
      } catch (error) { failed.push(error.message); }
    } else {
      for (const item of items) { // the server has no call for many services
        try { await (kind === 'SERVICE' ? deleteService : deleteProduct)(token, item.id); done += 1; } catch (error) { failed.push(`${item.name}: ${error.message}`); }
      }
    }
    await after({ done: done && (items.length === 1 ? `${items[0].name} is deleted.` : `${count(done)} ${done === 1 ? one : many.toLowerCase()} deleted.`), failed });
    setBusy(false);
  };

  const tick = (item, on) => setTicked((old) => { const next = new Set(old); if (on) next.add(item.id); else next.delete(item.id); return next; });
  const inPage = shown.slice(page * pageSize, (page + 1) * pageSize);
  const canApprove = ['check', 'back', 'rejected', 'draft'].includes(show.key) && may.APPROVE;
  const canTick = canApprove || may.remove;
  const pageTicked = inPage.length > 0 && inPage.every((item) => ticked.has(item.id));
  const actions = (item) => (
    <div className="pp-menu" onClick={(e) => e.stopPropagation()}>
      <TableRowActionMenu rowId={item.id} openRowId={menu} onToggle={setMenu} actions={[
        { label: 'View', onClick: () => navigate(pathOf(item)) },
        may.edit && { label: 'Edit', onClick: () => navigate(`${pathOf(item)}/edit`) },
        ...answersFor(item, may).reverse().map((answer) => ({ label: answerName(answer, item), onClick: () => answer === 'APPROVE' && item.state === 'SHOP_ONLY' ? setShowing(item) : answerRow(answer, [item]) })),
        may.edit && { label: 'Change category', onClick: () => setMoving(item) },
        may.remove && { label: 'Delete', danger: true, onClick: () => setDeleting([item]) },
      ].filter(Boolean)} />
    </div>
  );
  const columns = [
    canTick && { key: 'select', header: <input type="checkbox" aria-label="Choose all on this page" checked={pageTicked} onChange={(e) => inPage.forEach((item) => tick(item, e.target.checked))} />, render: (_, item) => <input type="checkbox" aria-label={`Choose ${item.name}`} checked={ticked.has(item.id)} onClick={(e) => e.stopPropagation()} onChange={(e) => tick(item, e.target.checked)} /> },
    { key: 'name', header: one === 'product' ? 'Product' : 'Service', sortable: true, render: (_, item) => <div className="cg-what"><Thumb item={item} /><span><b>{item.name}</b> <Tags item={item} state={show.key === 'all'} /><small>{shopText(item)}</small>{item.note && <small className="cg-note">{item.note}</small>}</span></div> },
    { key: 'category', header: 'Category', sortable: true, render: (value) => value || '-' },
    { key: 'price', header: 'Price', sortable: true, render: (value, item) => <b>{priceText(value, item.askPrice)}</b> },
    kind === 'PRODUCT' && !checking && { key: 'stock', header: 'Stock', sortable: true, render: (value) => count(value) },
    { key: 'at', header: checking ? 'Sent from' : 'Last change', sortable: true, render: (value, item) => <span className="cg-when">{checking && (item.fromMpos ? 'MPOS' : 'App')}<small>{seenText(value)}</small></span> },
    !checking && { key: 'actions', header: '', render: (_, item) => actions(item) },
  ].filter(Boolean);
  const card = (item) => (
    <div className="cg-card">
      {canTick && <input type="checkbox" aria-label={`Choose ${item.name}`} checked={ticked.has(item.id)} onClick={(e) => e.stopPropagation()} onChange={(e) => tick(item, e.target.checked)} />}
      <Thumb item={item} />
      <span><b>{item.name}</b><small>{shopText(item)}</small><small>{item.category || 'No category'}</small>{item.note ? <small className="cg-note">{item.note}</small> : <small>{`${item.fromMpos ? 'MPOS' : 'App'}, ${seenText(item.at)}`}</small>}<Tags item={item} state={show.key === 'all'} /></span>
      <strong>{priceText(item.price, item.askPrice)}</strong>
    </div>
  );
  const onRow = (item) => (checking && window.innerWidth > 1240 ? setOpenId(item.id) : navigate(pathOf(item)));

  return (
    <div className="pp bf cg">
      <Said said={said} />
      <div className="pp-head">
        <nav className="pp-tabs" aria-label="Products and services">
          {kinds.map(([key, path, icon]) => <Link key={key} to={path} aria-current={key === kind ? 'page' : undefined} onClick={() => setSaid(null)}><NavIcon name={icon} size={17} />{WORDS[key][1]} <span>{lists[key] ? count(lists[key].filter(needsCheck).length || lists[key].length) : ''}</span></Link>)}
        </nav>
        <div className="pp-links">{may.add && kind === 'PRODUCT' && <Link to="/admin/products/quick-add"><NavIcon name="list" size={16} />Quick add</Link>}{may.add && <Link className="is-main" to={`/admin/${one}s/create`}><NavIcon name="plus" size={16} />{`Add ${one}`}</Link>}</div>
      </div>
      <div className="pp-filters is-strip">
        {filters.map((filter) => <button key={filter.key} type="button" disabled={filter.key === 'check' && !!all && !filter.count} aria-pressed={filter === show} onClick={() => pick(filter.key)}><b>{all ? count(filter.count) : '-'}</b><span>{filter.label}</span><NavIcon name={filter.icon} size={16} /></button>)}
      </div>
      {errors[kind] && <p className="pp-error" role="alert">{errors[kind]}</p>}
      <div className={open ? 'cg-two' : undefined}>
        <DataTable
          key={`${kind}-${checking}`}
          className="pp-table cg-table"
          columns={columns}
          renderCard={card}
          data={shown}
          keyExtractor={(item) => item.id}
          isLoading={!all && !errors[kind]}
          search={query}
          onSearchChange={(value) => { setQuery(value); setPage(0); }}
          searchPlaceholder={`Search ${one} or shop`}
          page={page}
          pageSize={pageSize}
          totalItems={shown.length}
          onPageChange={setPage}
          onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
          onRowClick={onRow}
          emptyTitle={checking ? 'Nothing to check' : `No ${many.toLowerCase()} here`}
          emptyDescription={query ? 'Nothing matches your search.' : ''}
          toolbarRight={canTick && (
            <div className="cg-bulk">
              {pageTicked && chosen.length < shown.length && <button type="button" className="bf-link" onClick={() => setTicked(new Set(shown.map((item) => item.id)))}>{`Choose all ${count(shown.length)}`}</button>}
              {canApprove && <button type="button" className="pp-export" disabled={!chosen.length || busy} onClick={() => answer('APPROVE', chosen)}>{chosen.length ? `Approve ${chosen.length}` : 'Approve chosen'}</button>}
              {may.remove && <button type="button" className="pp-export is-red" disabled={!chosen.length || busy} onClick={() => setDeleting(chosen)}>{chosen.length ? `Delete ${chosen.length}` : 'Delete chosen'}</button>}
            </div>
          )}
        />
        {open && <Side key={open.id} token={token} kind={kind} item={open} may={may} busy={busy} version={version} onAnswer={answerOpen} onCategory={() => setMoving(open)} />}
      </div>
      {reply && <ReplyDialog token={token} kind={kind} {...reply} onClose={() => setReply(null)} onDone={after} />}
      {moving && <CategoryDialog token={token} kind={kind} item={moving} adminUserId={adminUserId} onClose={() => setMoving(null)} onDone={(text) => after({ done: text })} />}
      <ConfirmDialog open={!!showing} title={`Show ${showing?.name || ''} in the app?`} message="The shop keeps it only in its MPOS. After this buyers can see it." confirmLabel="Approve" onConfirm={() => { const item = showing; setShowing(null); answer('APPROVE', [item]); }} onCancel={() => setShowing(null)} />
      <ConfirmDialog open={deleting.length > 0} variant="danger" title={`Delete ${deleting.length === 1 ? deleting[0].name : `${count(deleting.length)} ${many.toLowerCase()}`}?`} message={`${deleting.length === 1 ? 'It is' : 'They are'} removed from the app. This cannot be undone here.${deleting.some((item) => item.fromMpos) ? ' What is in the MPOS of the shop stays there.' : ''}`} confirmLabel={deleting.length > 1 ? `Delete ${count(deleting.length)}` : 'Delete'} onConfirm={remove} onCancel={() => setDeleting([])} />
    </div>
  );
}

export default CatalogPage;
