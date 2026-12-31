// Plans: our two plans side by side. A change is only on this page until Publish.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner, ConfirmDialog, DataTable } from '../components';
import { getErpPlans, getPlanSheet, getPlanSheetHistory, listSubscriptionAssignments, publishPlanSheet, sellOldPlan, sendPlanSheetToErp } from '../services/adminApi';
import { Dialog, dateText } from './leadParts';
import './Top20Leads.css'; // the look of Dialog
import './Plans.css';

const PLANS = { app: 'Marketplace + MPOS', erp: 'ERP' };
const GROUPS = [['PRICE', 'Prices'], ['LIMIT', 'How much they can use'], ['SWITCH', 'What is on or off']];
const TABS = [['plans', 'Prices and features'], ['bought', 'Who bought'], ['history', 'Old changes']];
const STATUS = { ACTIVE: 'Running', EXPIRED: 'Ended', CANCELLED: 'Cancelled', PENDING_ACTIVATION: 'Waiting to start' };
const DRAFT = 'plansDraft';
const SHOW = 'showPrices'; // one switch for both plans, above the table

const isNumber = (row) => row.kind !== 'SWITCH';
const groupOf = (row) => (row.code === 'onSale' ? 'PRICE' : row.kind);
const canBeEmpty = (row) => row.code.startsWith('priceOnce');
export const valueText = (value) => {
  if (value === null || value === undefined) return 'Not sold';
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  return typeof value === 'number' ? value.toLocaleString('en-IN') : value;
};
/** Has this plan the line at all? The ERP has no monthly price, for example. */
const has = (row, plan) => !(plan === 'erp' && ['priceMonth', 'onSale', SHOW].includes(row.code));

/** Everything that is different from what was published. */
export const changesOf = (before, rows) => {
  const old = Object.fromEntries(before.map((row) => [row.code, row]));
  const now = new Set(rows.map((row) => row.code));
  return [
    ...rows.flatMap((row) => {
      const was = old[row.code];
      if (!was) return [{ name: row.name, from: null, to: 'Added' }];
      return Object.keys(PLANS).filter((plan) => was[plan] !== row[plan]).map((plan) => ({ name: row.name, plan: row.code === SHOW ? undefined : PLANS[plan], from: was[plan], to: row[plan], row }));
    }),
    ...before.filter((row) => !now.has(row.code)).map((row) => ({ name: row.name, from: null, to: 'Removed' })),
  ];
};
const Step = ({ change }) => <b>{['Added', 'Removed'].includes(change.to) ? change.to : `${valueText(change.from)} → ${valueText(change.to)}`}</b>;

/** Has commas while nobody is typing in it. */
function NumberBox({ value, onChange, ...rest }) {
  const [typing, setTyping] = useState(false);
  return (
    <input
      type="text"
      inputMode="numeric"
      maxLength={9}
      value={value === null || value === undefined ? '' : typing ? value : value.toLocaleString('en-IN')}
      onFocus={() => setTyping(true)}
      onBlur={() => setTyping(false)}
      onChange={(e) => { const digits = e.target.value.replace(/\D/g, '').slice(0, 7); onChange(digits ? Number(digits) : null); }}
      {...rest}
    />
  );
}

function Value({ row, plan, was, disabled, onChange }) {
  if (row.code === 'onSale' && plan === 'erp') return <span className="pl-none">On the website</span>;
  if (!has(row, plan)) return <span className="pl-none">Not sold</span>;
  const label = row.code === SHOW ? row.name : `${row.name}, ${PLANS[plan]}`;
  const value = row[plan];
  const changed = was && was[plan] !== value;
  const empty = value === null && !canBeEmpty(row);
  return (
    <div className={`pl-value ${changed ? 'is-changed' : ''} ${empty ? 'is-wrong' : ''}`}>
      {isNumber(row) ? (
        <span>
          {row.kind === 'PRICE' && <i>₹</i>}
          <NumberBox value={value} onChange={onChange} disabled={disabled} aria-label={label} aria-invalid={empty} placeholder={canBeEmpty(row) ? 'Not sold' : ''} />
          {row.monthly && <i>a month</i>}
        </span>
      ) : <input type="checkbox" role="switch" checked={!!value} onChange={(e) => onChange(e.target.checked)} disabled={disabled} aria-label={label} />}
      {empty ? <small>Write a number</small> : changed && <small>Was {valueText(was[plan])}</small>}
    </div>
  );
}

function PublishBox({ changes, first, busy, onPublish, onClose }) {
  const [everyone, setEveryone] = useState(null);
  const inApp = changes.some(({ row }) => row?.kind === 'LIMIT' && row.locks && !['outlets', 'godowns'].includes(row.code));
  const atOnce = first || changes.some(({ row }) => row?.allShops);
  const ready = everyone !== null || !inApp;
  const prices = changes.find(({ row }) => row?.code === SHOW)?.to;
  return (
    <Dialog label="Publish" className="t20l-box pl-box" onClose={onClose}>
      <h2>{first ? 'Publish the plans?' : `Publish ${changes.length === 1 ? 'this change' : `these ${changes.length} changes`}?`}</h2>
      {!first && <ul>{changes.map((change) => <li key={`${change.name}${change.plan}${change.to}`}><span>{change.name}{change.plan && <small>{change.plan}</small>}</span><Step change={change} /></li>)}</ul>}
      {inApp && (
        <fieldset>
          <legend>Who gets the new limits?</legend>
          <label><input type="radio" name="who" checked={everyone === false} onChange={() => setEveryone(false)} /><span>Only new buyers<small>Shops that already bought keep what they have.</small></span></label>
          <label><input type="radio" name="who" checked={everyone === true} onChange={() => setEveryone(true)} /><span>Everyone<small>Also the shops that already have this plan, from now.</small></span></label>
        </fieldset>
      )}
      {atOnce && <p>Outlets, godowns, employees in the ERP and the on or off features change for every shop on the plan, within a minute.</p>}
      {prices !== undefined && <p className="pl-loud">{prices ? 'Everyone will see the prices on the website, within a minute.' : 'The prices go away from the website, within a minute.'}</p>}
      <p>A new price is for new buyers and renewals only.</p>
      <div className="pl-act">
        <button type="button" className="ghost-btn" onClick={onClose}>Cancel</button>
        <button type="button" className="primary-btn" disabled={!ready || busy} onClick={() => onPublish(everyone === true)}>{busy ? 'Publishing…' : 'Publish'}</button>
      </div>
    </Dialog>
  );
}

function AddFeature({ names, onAdd }) {
  const [name, setName] = useState(null);
  if (name === null) return <button type="button" className="ghost-btn pl-add" onClick={() => setName('')}>+ Add a feature</button>;
  const text = name.trim();
  const twice = names.includes(text.toLowerCase());
  return (
    <form className="pl-new" onSubmit={(e) => { e.preventDefault(); if (text && !twice) { onAdd(text); setName(null); } }}>
      <input aria-label="Feature name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Like Free setup at the shop" autoFocus />
      <button type="submit" className="primary-btn" disabled={!text || twice}>Add</button>
      <button type="button" className="ghost-btn" onClick={() => setName(null)}>Cancel</button>
      <small>{twice ? 'This feature is there already.' : 'Buyers will see this line. To lock or open something in the app, the app has to be changed too.'}</small>
    </form>
  );
}

function Bought({ token }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(25);
  const navigate = useNavigate();
  useEffect(() => {
    listSubscriptionAssignments(token)
      .then((res) => setList((res?.data?.subscriptions || []).sort((a, b) => b.id - a.id)))
      .catch((err) => setError(err.message || 'Could not load the list.'));
  }, [token]);
  const words = query.trim().toLowerCase();
  const rows = (list || []).filter((row) => !words || [row.user_label, row.plan_name].some((text) => text?.toLowerCase().includes(words)));
  return (
    <DataTable
      columns={[
        { key: 'user_label', header: 'Shop', render: (value) => value || '-' },
        { key: 'plan_name', header: 'Plan' },
        { key: 'amount_paid', header: 'Paid', render: (value) => (value === null || value === undefined ? '-' : `₹${Number(value).toLocaleString('en-IN')}`) },
        { key: 'end_date', header: 'Ends', render: (value) => (value ? dateText(value) : 'No end date') },
        { key: 'status', header: 'Status', render: (value) => STATUS[value] || value },
      ]}
      data={rows.slice(page * size, (page + 1) * size)}
      isLoading={!list && !error}
      emptyTitle={error || (words ? 'Nothing found' : 'Nobody bought a plan yet')}
      emptyDescription=""
      search={query}
      onSearchChange={(value) => { setQuery(value); setPage(0); }}
      searchPlaceholder="Shop or plan"
      page={page}
      pageSize={size}
      totalItems={rows.length}
      onPageChange={setPage}
      onPageSizeChange={(value) => { setSize(value); setPage(0); }}
      onRowClick={(row) => row.user_type === 'BUSINESS' && navigate(`/admin/businesses/${row.user_id}`)}
    />
  );
}

function History({ token }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { getPlanSheetHistory(token).then((res) => setList(res?.data || [])).catch((err) => setError(err.message || 'Could not load the old changes.')); }, [token]);
  if (!list?.length) return <p className="pl-none">{error || (list ? 'Nothing was published yet.' : 'Loading…')}</p>;
  return (
    <ol className="pl-history">
      {list.map((one) => (
        <li key={one.id}>
          <h3>{dateText(one.publishedAt)}<small>{one.publishedBy.replace(/ \(#\d+\)$/, '')}{one.changes.length > 0 && (one.everyone ? ', for everyone' : ', for new buyers')}</small></h3>
          {one.changes.length ? <ul>{one.changes.map((change) => <li key={`${change.name}${change.plan}${change.to}`}><span>{change.name}{change.plan && <small>{change.plan}</small>}</span><Step change={change} /></li>)}</ul> : <p>The first plans</p>}
        </li>
      ))}
    </ol>
  );
}

const readDraft = (version) => {
  try {
    const draft = JSON.parse(sessionStorage.getItem(DRAFT));
    return draft?.version === version && Array.isArray(draft.rows) ? draft.rows : null;
  } catch { return null; }
};

function PlansPage({ token, allowedActions }) {
  const canChange = allowedActions.has('ADMIN_SUBSCRIPTION_PLANS_CREATE');
  const [tab, setTab] = useState('plans');
  const [plan, setPlan] = useState('app'); // the phone shows one plan at a time
  const [sheet, setSheet] = useState(null);
  const [rows, setRows] = useState([]);
  const [erpShops, setErpShops] = useState(null);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(null); // 'publish', or the old plan to stop selling
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState({ type: 'info', text: '' });

  const show = useCallback((data, keepDraft) => { setSheet(data); setRows((keepDraft && readDraft(data.version)) || data.rows); }, []);
  const load = useCallback(() => { setError(''); getPlanSheet(token).then((res) => show(res.data, true)).catch((err) => setError(err.message || 'Could not load the plans.')); }, [token, show]);
  useEffect(load, [load]);
  useEffect(() => {
    // only the number of shops under "ERP" is missing when the ERP server is off
    getErpPlans(token).then((res) => setErpShops(res?.data?.find((one) => one.code === 'pro')?.shops ?? null)).catch(() => {});
  }, [token]);

  const first = sheet?.version === 0;
  const changes = useMemo(() => (sheet ? changesOf(sheet.rows, rows) : []), [sheet, rows]);
  const wrong = rows.some((row) => isNumber(row) && Object.keys(PLANS).some((one) => has(row, one) && row[one] === null && !canBeEmpty(row)));
  useEffect(() => {
    if (!sheet) return undefined;
    if (!changes.length) { sessionStorage.removeItem(DRAFT); return undefined; }
    sessionStorage.setItem(DRAFT, JSON.stringify({ version: sheet.version, rows }));
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [sheet, rows, changes.length]);

  const set = (code, key, value) => setRows((old) => old.map((row) => (row.code === code ? { ...row, [key]: value } : row)));
  const add = (name) => setRows((old) => [...old, { code: `own-${Date.now().toString(36)}`, name, kind: 'SWITCH', app: true, erp: true, locks: false, own: true }]);

  /** keep = the numbers typed but not published stay on the page */
  const run = async (work, keep) => {
    setBusy(true);
    try {
      const res = await work();
      if (keep) setSheet(res.data); else show(res.data);
      setBanner({ type: res.data.erpSent ? 'success' : 'error', text: res.message });
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not save.' });
    }
    setBusy(false);
    setAsking(null);
  };
  const publish = (everyone) => run(() => publishPlanSheet(token, { version: sheet.version, everyone, rows: rows.map(({ code, name, app, erp }) => ({ code, name, app, erp })) }));
  const sell = (old, onSale) => run(() => sellOldPlan(token, old.id, onSale), true);

  const showPrices = rows.find((row) => row.code === SHOW);
  const before = Object.fromEntries((sheet?.rows || []).map((row) => [row.code, row]));
  const closePublish = useCallback(() => setAsking(null), []);
  const shopsText = (number) => (number === null || first ? '' : `${number} ${number === 1 ? 'shop has' : 'shops have'} it`);

  const line = (row) => (
    <tr key={row.code}>
      <th scope="row">
        {row.name}
        {row.own && canChange && <button type="button" onClick={() => setRows((old) => old.filter((one) => one.code !== row.code))} aria-label={`Remove ${row.name}`}>Remove</button>}
        {(row.hint || !row.locks) && <small>{row.hint || 'Only shown to buyers, not locked'}</small>}
      </th>
      {Object.keys(PLANS).map((one) => <td key={one} className={one === plan ? '' : 'is-other'}><Value row={row} plan={one} was={before[row.code]} disabled={!canChange || busy} onChange={(value) => set(row.code, one, value)} /></td>)}
    </tr>
  );

  return (
    <div className="pl">
      <Banner message={banner} />
      <div className="pl-tabs" role="group" aria-label="Plans">
        {TABS.map(([key, label]) => <button type="button" key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>)}
      </div>
      {tab === 'bought' && <Bought token={token} />}
      {tab === 'history' && <History token={token} />}
      {tab === 'plans' && !sheet && (error ? <p className="pl-warn"><span>{error}</span><button type="button" className="ghost-btn small" onClick={load}>Try again</button></p> : <p className="pl-none">Loading…</p>)}
      {tab === 'plans' && sheet && (
        <>
          {!sheet.erpSent && <p className="pl-warn"><span>The ERP server does not have the last changes yet.</span>{canChange && <button type="button" className="ghost-btn small" disabled={busy} onClick={() => run(() => sendPlanSheetToErp(token), true)}>Send again</button>}</p>}
          {showPrices && (
            <div className="pl-show">
              <span>{showPrices.name}<small>{showPrices.app ? 'Buyers see every price.' : 'Buyers see the features and limits, but no price.'}</small></span>
              <Value row={showPrices} plan="app" was={before[SHOW]} disabled={!canChange || busy} onChange={(value) => set(SHOW, 'app', value)} />
            </div>
          )}
          <div className="pl-pick" role="group" aria-label="Plan">
            {Object.entries(PLANS).map(([key, name]) => <button type="button" key={key} aria-pressed={plan === key} onClick={() => setPlan(key)}>{name}</button>)}
          </div>
          <table className="pl-table">
            <thead><tr><td /><th scope="col">{PLANS.app}<small>{shopsText(sheet.appShops)}</small></th><th scope="col">{PLANS.erp}<small>{shopsText(erpShops)}</small></th></tr></thead>
            {GROUPS.map(([key, name]) => (
              <tbody key={key}>
                <tr className="pl-group"><th colSpan={3} scope="colgroup">{name}</th></tr>
                {key === 'LIMIT' && <tr><th scope="row">Bills, items and customers</th>{Object.keys(PLANS).map((one) => <td key={one} className={one === plan ? '' : 'is-other'}><span className="pl-none">No limit</span></td>)}</tr>}
                {rows.filter((row) => groupOf(row) === key && row.code !== SHOW).map(line)}
              </tbody>
            ))}
          </table>
          {canChange && <AddFeature names={rows.map((row) => row.name.toLowerCase())} onAdd={add} />}
          {sheet.oldPlans.length > 0 && (
            <section className="pl-old">
              <h2>Old plans</h2>
              <p>Shops that have one keep it until it ends. <Link to="/admin/subscription/plans/old">See their details</Link></p>
              <ul>
                {sheet.oldPlans.map((old) => (
                  <li key={old.id}>
                    <span>{old.name}<small>₹{Number(old.price).toLocaleString('en-IN')} a month, {old.shops} {old.shops === 1 ? 'shop' : 'shops'}</small></span>
                    {canChange ? <button type="button" className="ghost-btn small" disabled={busy} onClick={() => (old.onSale ? setAsking(old) : sell(old, true))}>{old.onSale ? 'Stop selling' : 'Sell again'}</button> : <small>{old.onSale ? 'On sale' : 'Not sold'}</small>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {canChange && (first || changes.length > 0) && (
            <div className="pl-bar">
              <span>{changes.length ? `${changes.length} ${changes.length === 1 ? 'change' : 'changes'} not published yet` : 'These plans are not published yet'}</span>
              {changes.length > 0 && <button type="button" className="ghost-btn" disabled={busy} onClick={() => setRows(sheet.rows)}>Undo all</button>}
              <button type="button" className="primary-btn" disabled={busy || wrong} onClick={() => setAsking('publish')}>Publish</button>
            </div>
          )}
        </>
      )}
      {asking === 'publish' && <PublishBox changes={changes} first={first} busy={busy} onPublish={publish} onClose={closePublish} />}
      <ConfirmDialog
        open={!!asking && asking !== 'publish'}
        title={`Stop selling ${asking?.name}?`}
        message="It goes away from the app, so nobody new can buy it. Shops that have it keep it until it ends."
        confirmLabel="Stop selling"
        onConfirm={() => sell(asking, false)}
        onCancel={() => setAsking(null)}
      />
    </div>
  );
}

export default PlansPage;
