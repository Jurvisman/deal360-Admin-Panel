// People: every business and every user in one page, with two tabs.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner, ConfirmDialog, DataTable, TableRowActionMenu } from '../components';
import { deleteUsersBulk, fetchCrmLeads, fetchPeople, updateBusinessAccount, updateUser } from '../services/adminApi';
import { PhoneIcon, WhatsAppIcon, dateText, waLink } from './leadParts';
import { count, rupees } from './TodayCharts';
import NavIcon from '../components/NavIcon';
import { CreateUserModal } from './UserDirectoryPage';
import ManyShops from './ManyShops';
import './People.css';

const STAGES = ['KYC', 'PRODUCT', 'PLAN', 'ORDER', 'BILL', 'RUNNING'];
const SOURCES = { META: 'Meta ads', WEBSITE: 'Website', APP: 'App form', MANUAL: 'Added by us' };
const DOING = {
  BUYS: ['Buys', 'is-green'], CART: ['Cart not paid', 'is-amber'], LOOKING: ['Only looking', ''], NO_OTP: ['OTP not done', 'is-red'], BLOCKED: ['Blocked', 'is-red'],
};

const FILTER_ICONS = {
  '': 'list', check: 'clock', owner: 'phone', kyc: 'idcard', product: 'box', plan: 'money', order: 'cart', bill: 'bill', running: 'tick', blocked: 'ban',
  buys: 'bag', cart: 'cart', looking: 'eye', otp: 'phone',
};

// The filters. `optional` ones are only there when somebody is in them.
const FILTERS = {
  business: [
    { key: '', label: 'All', test: () => true },
    { key: 'check', label: 'KYC to check', test: (row) => row.toCheck, optional: true },
    { key: 'owner', label: 'Owner not logged in', test: (row) => !!row.owner, optional: true },
    { key: 'kyc', label: 'KYC not done', test: (row) => row.stage === 'KYC' },
    { key: 'product', label: 'No product', test: (row) => row.stage === 'PRODUCT' },
    { key: 'plan', label: 'No plan', test: (row) => row.stage === 'PLAN' },
    { key: 'order', label: 'No order yet', test: (row) => row.stage === 'ORDER' },
    { key: 'bill', label: 'No bill yet', test: (row) => row.stage === 'BILL' },
    { key: 'running', label: 'Everything running', test: (row) => row.stage === 'RUNNING' },
    { key: 'blocked', label: 'Blocked', test: (row) => row.blocked, optional: true },
  ],
  users: [
    { key: '', label: 'All', test: () => true },
    ...[['buys', 'BUYS'], ['cart', 'CART'], ['looking', 'LOOKING'], ['otp', 'NO_OTP'], ['blocked', 'BLOCKED']]
      .map(([key, doing]) => ({ key, label: DOING[doing][0], test: (row) => row.doing === doing })),
  ],
};

const title = (row) => row.shopName || row.name || row.phone;
const initials = (row) => title(row).split(/\s+/).map((word) => word[0]).slice(0, 2).join('').toUpperCase();
const under = (row) => [row.shopName && row.name !== row.shopName && row.name, row.city].filter(Boolean).join(', ');

/** "Today, 5:25 pm", "Yesterday", "3 days ago", and the date after a week. */
export const seenText = (value, now = new Date()) => {
  if (!value) return 'Never';
  const at = new Date(value);
  const day = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((day(now) - day(at)) / 86400000);
  if (days <= 0) return `Today, ${at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
  if (days === 1) return 'Yesterday';
  return days < 7 ? `${days} days ago` : dateText(value);
};

const doingText = (row) => {
  if (row.doing === 'CART') return `${row.cartItems} ${row.cartItems === 1 ? 'item' : 'items'}, ${rupees(row.cartValue)}`;
  if (row.doing === 'BUYS') return `Last order ${dateText(row.lastOrderAt)}`;
  return { LOOKING: 'No order yet', NO_OTP: 'Typed the number only', BLOCKED: 'By our team' }[row.doing];
};

// Excel runs a cell that starts with = + - @ as a formula, and names are typed by strangers.
const csvCell = (value) => `"${String(value ?? '').replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;
export const toCsv = (rows, isUsers) => [
  isUsers ? ['Name', 'Mobile', 'City', 'What they do', 'Orders', 'Opened the app', 'Joined'] : ['Shop', 'Owner', 'Mobile', 'City', 'How far', 'Came from', 'Plan', 'Opened the app', 'Joined'],
  ...rows.map((row) => (isUsers
    ? [row.name, row.phone, row.city, DOING[row.doing][0], row.orders, dateText(row.seenAt), dateText(row.joinedAt)]
    : [row.shopName, row.name, row.phone, row.city, row.text, row.from, row.plan, dateText(row.seenAt), dateText(row.joinedAt)])),
].map((line) => line.map(csvCell).join(',')).join('\r\n');

/** The photo of the shop, or its first letters when there is none or it does not open. */
const Face = ({ row }) => {
  const [broken, setBroken] = useState(false);
  return row.image && !broken ? <img src={row.image} alt="" loading="lazy" onError={() => setBroken(true)} /> : <i aria-hidden="true">{initials(row)}</i>;
};

const Who = ({ row }) => (
  <div className="pp-who">
    <Face key={`${row.userId} ${row.image}`} row={row} />
    <span><b>{title(row)}</b><small>{row.shopName ? under(row) || row.phone : row.name ? row.phone : 'No name yet'}</small></span>
    {row.blocked && !row.doing && <em className="pp-tag is-red">Blocked</em>}
  </div>
);
const Steps = ({ row }) => {
  const at = STAGES.indexOf(row.stage);
  return (
    <div className="pp-steps">
      <span aria-hidden="true">{STAGES.map((stage, i) => <i key={stage} className={i <= at ? 'is-done' : i === at + 1 ? 'is-next' : ''} />)}</span>
      <small>{row.text}</small>
    </div>
  );
};
const Doing = ({ row }) => <div className="pp-doing"><em className={`pp-tag ${DOING[row.doing][1]}`}>{DOING[row.doing][0]}</em><small>{doingText(row)}</small></div>;
const PlanTag = ({ row }) => (row.paymentOpen
  ? <em className="pp-tag is-red">Payment not finished</em>
  : <em className={`pp-tag ${row.paidPlan ? 'is-green' : ''}`}>{row.plan || 'No plan'}</em>);
const Reach = ({ row }) => (
  <div className="pp-reach" onClick={(e) => e.stopPropagation()}>
    <a href={`tel:+91${row.phone}`} aria-label={`Call ${title(row)}`}><PhoneIcon /></a>
    <a className="is-wa" href={waLink(row, '')} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${title(row)}`}><WhatsAppIcon /></a>
  </div>
);

function PeoplePage({ token, tab, canSee, allowedActions }) {
  const can = (code) => allowedActions.has(code);
  const isUsers = tab === 'users';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const show = params.get('show') || '';
  const showBusiness = can('ADMIN_BUSINESS_READ') && canSee('/admin/businesses');
  const showUsers = can('ADMIN_USERS_READ') && canSee('/admin/users');
  const showCrm = canSee('/admin/crm');

  const [lists, setLists] = useState({}); // business and users, empty until loaded
  const [errors, setErrors] = useState({});
  const [from, setFrom] = useState({}); // mobile number to the place a lead came from
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [menu, setMenu] = useState(null);
  const [asking, setAsking] = useState(null); // { row, action: 'block' | 'delete' }
  const [adding, setAdding] = useState(false);
  const [ticked, setTicked] = useState(new Set());
  const [changing, setChanging] = useState(null); // the shops whose settings are being changed
  const [banner, setBanner] = useState({ type: 'info', text: '' });

  const load = useCallback((kind) => fetchPeople(token, kind)
    .then((res) => { setLists((old) => ({ ...old, [kind]: res?.data || [] })); setErrors((old) => ({ ...old, [kind]: '' })); })
    .catch((err) => setErrors((old) => ({ ...old, [kind]: err.message || 'Could not load the list.' }))), [token]);

  useEffect(() => { if (showBusiness) load('business'); }, [load, showBusiness]);
  useEffect(() => { if (showUsers) load('users'); }, [load, showUsers]);
  useEffect(() => {
    if (!showCrm) return;
    fetchCrmLeads(token).then((res) => setFrom(Object.fromEntries((res?.data || []).map((lead) => {
      const first = (lead.visits || []).filter((visit) => visit.at && SOURCES[visit.source]).sort((a, b) => a.at.localeCompare(b.at))[0];
      return [lead.phone, SOURCES[first?.source]];
    })))).catch(() => {}); // only the "Came from" column is empty then
  }, [token, showCrm]);
  useEffect(() => { setPage(0); setQuery(''); setMenu(null); setTicked(new Set()); }, [tab]);

  const all = lists[tab];
  const filters = FILTERS[tab].map((filter) => ({ ...filter, count: (all || []).filter(filter.test).length })).filter((filter) => !filter.optional || filter.count > 0 || filter.key === show);
  const chosen = filters.find((filter) => filter.key === show) || filters[0];
  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    const digits = words.replace(/\D/g, '').slice(-10);
    return (all || []).filter(chosen.test)
      .filter((row) => !words || [row.shopName, row.name, row.city].some((text) => text?.toLowerCase().includes(words)) || (digits.length > 2 && row.phone.includes(digits)))
      .map((row) => ({ ...row, from: from[row.phone] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, chosen.key, tab, query, from]);

  const pick = (key) => { setPage(0); setTicked(new Set()); setParams(key ? { show: key } : {}, { replace: true }); };
  const open = (row) => navigate(isUsers ? `/admin/users/${row.userId}` : `/admin/businesses/${row.userId}`);

  // Only the changed field is sent, so nothing else of the account can change by mistake.
  const setBlocked = async (row, blocked) => {
    const save = isUsers ? updateUser : updateBusinessAccount;
    try {
      await save(token, row.userId, { active: blocked ? 0 : 1 });
      setBanner({ type: 'success', text: `${title(row)} ${blocked ? 'is blocked' : 'can use the app again'}.` });
      await load(tab);
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not save.' });
    }
  };
  const confirm = async () => {
    const { row, action } = asking;
    setAsking(null);
    if (action === 'block') { setBlocked(row, true); return; }
    try {
      await deleteUsersBulk(token, [row.userId]);
      setBanner({ type: 'success', text: `${title(row)} is deleted.` });
      await load(tab);
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not delete.' });
    }
  };

  const canBlock = can(isUsers ? 'ADMIN_USERS_UPDATE' : 'ADMIN_BUSINESS_APPROVE');
  const actions = (row) => (
    <div className="pp-menu" onClick={(e) => e.stopPropagation()}>
      <TableRowActionMenu
        rowId={row.userId}
        openRowId={menu}
        onToggle={setMenu}
        actions={[
          { label: 'View', onClick: () => open(row) },
          !isUsers && can('ADMIN_BUSINESS_KYC_UPDATE') && { label: 'Edit', onClick: () => navigate(`/admin/businesses/${row.userId}/edit`) },
          canBlock && (row.blocked ? { label: 'Unblock', onClick: () => setBlocked(row, false) } : { label: 'Block', danger: true, onClick: () => setAsking({ row, action: 'block' }) }),
          can('ADMIN_USERS_DELETE') && { label: 'Delete', danger: true, onClick: () => setAsking({ row, action: 'delete' }) },
        ].filter(Boolean)}
      />
    </div>
  );

  const canTick = !isUsers && can('ADMIN_BUSINESS_KYC_UPDATE');
  const tick = (row, on) => setTicked((old) => { const next = new Set(old); if (on) next.add(row.userId); else next.delete(row.userId); return next; });
  const picked = shown.filter((row) => ticked.has(row.userId));
  const inPage = shown.slice(page * pageSize, (page + 1) * pageSize);
  const pageTicked = inPage.length > 0 && inPage.every((row) => ticked.has(row.userId));
  const Tick = (row) => <input type="checkbox" className="pp-tick" aria-label={`Choose ${title(row)}`} checked={ticked.has(row.userId)} onClick={(e) => e.stopPropagation()} onChange={(e) => tick(row, e.target.checked)} />;

  const seen = { key: 'seenAt', header: 'Opened the app', sortable: true, render: (value) => seenText(value) };
  const last = [
    { key: 'reach', header: 'Contact', render: (_, row) => <Reach row={row} /> },
    { key: 'actions', header: '', render: (_, row) => actions(row) },
  ];
  const columns = isUsers ? [
    { key: 'name', header: 'User', sortable: true, render: (_, row) => <Who row={row} /> },
    { key: 'city', header: 'City', sortable: true, render: (value) => value || '-' },
    { key: 'doing', header: 'What they do', render: (_, row) => <Doing row={row} /> },
    { key: 'orders', header: 'Orders', sortable: true, render: (value) => count(value) },
    seen, ...last,
  ] : [
    canTick && { key: 'select', header: <input type="checkbox" className="pp-tick" aria-label="Choose all on this page" checked={pageTicked} onChange={(e) => inPage.forEach((row) => tick(row, e.target.checked))} />, render: (_, row) => Tick(row) },
    { key: 'shopName', header: 'Shop', sortable: true, render: (_, row) => <Who row={row} /> },
    { key: 'stage', header: 'How far', render: (_, row) => <Steps row={row} /> },
    { key: 'from', header: 'Came from', sortable: true, render: (value) => value || '-' },
    { key: 'plan', header: 'Plan', render: (_, row) => <PlanTag row={row} /> },
    seen, ...last,
  ].filter(Boolean);
  const card = (row) => (
    <div className="pp-card">
      <div className="pp-card-top">{canTick && Tick(row)}<Who row={row} /><Reach row={row} />{actions(row)}</div>
      {isUsers ? <Doing row={row} /> : <Steps row={row} />}
    </div>
  );

  const exportCsv = () => {
    const url = URL.createObjectURL(new Blob([`\uFEFF${toCsv(shown, isUsers)}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${tab}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="pp">
      <Banner message={banner} />
      <div className="pp-head">
        <nav className="pp-tabs" aria-label="People">
          {showBusiness && <Link to="/admin/businesses" aria-current={isUsers ? undefined : 'page'}><NavIcon name="shop" size={17} />Business <span>{lists.business ? count(lists.business.length) : ''}</span></Link>}
          {showUsers && <Link to="/admin/users" aria-current={isUsers ? 'page' : undefined}><NavIcon name="users" size={17} />Users <span>{lists.users ? count(lists.users.length) : ''}</span></Link>}
        </nav>
        <div className="pp-links">
          {canSee('/admin/support/kyc-assistance') && <Link to="/admin/support/kyc-assistance"><NavIcon name="help" size={16} />KYC help</Link>}
          {canSee('/admin/erp/shops') && <Link to="/admin/erp/shops"><NavIcon name="shop" size={16} />ERP shops</Link>}
          {isUsers
            ? can('ADMIN_USERS_CREATE') && <button type="button" onClick={() => setAdding(true)}><NavIcon name="plus" size={16} />Add user</button>
            : can('ADMIN_BUSINESS_CREATE') && <Link className="is-main" to="/admin/businesses/create"><NavIcon name="plus" size={16} />Add business</Link>}
        </div>
      </div>

      <div className={`pp-filters ${isUsers ? '' : 'is-strip'}`}>
        {filters.map((filter) => (
          <button key={filter.key} type="button" aria-pressed={filter === chosen} onClick={() => pick(filter.key)}><b>{all ? count(filter.count) : '-'}</b><span>{filter.label}</span><NavIcon name={FILTER_ICONS[filter.key]} size={16} /></button>
        ))}
      </div>

      {errors[tab] && <p className="pp-error" role="alert">{errors[tab]}</p>}
      <DataTable
        key={tab}
        className="pp-table"
        columns={columns}
        renderCard={card}
        data={shown}
        keyExtractor={(row) => row.userId}
        isLoading={!all && !errors[tab]}
        search={query}
        onSearchChange={(value) => { setQuery(value); setPage(0); }}
        searchPlaceholder={isUsers ? 'Search name or mobile' : 'Search shop or mobile'}
        page={page}
        pageSize={pageSize}
        totalItems={shown.length}
        onPageChange={setPage}
        onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
        onRowClick={open}
        emptyTitle="Nobody here"
        emptyDescription={all?.length ? 'Nobody matches your search or filter.' : 'New people come here when they sign up.'}
        toolbarRight={(
          <div className="pp-bulk">
            {canTick && pageTicked && picked.length < shown.length && <button type="button" className="pp-all" onClick={() => setTicked(new Set(shown.map((row) => row.userId)))}>{`Choose all ${count(shown.length)}`}</button>}
            {canTick && picked.length > 0 && <button type="button" className="pp-export is-main" onClick={() => setChanging(picked)}>{`Change settings of ${count(picked.length)}`}</button>}
            <button type="button" className="pp-export" disabled={!shown.length} onClick={exportCsv}>Export</button>
          </div>
        )}
      />

      <ConfirmDialog
        open={!!asking}
        variant="danger"
        title={asking ? `${asking.action === 'block' ? 'Block' : 'Delete'} ${title(asking.row)}?` : ''}
        message={asking?.action === 'block' ? 'They cannot use the app until you unblock them.' : 'The account is closed and its products and services are removed from the app. This cannot be undone here.'}
        confirmLabel={asking?.action === 'block' ? 'Block' : 'Delete'}
        onConfirm={confirm}
        onCancel={() => setAsking(null)}
      />
      {changing && <ManyShops token={token} rows={changing} onClose={() => setChanging(null)} onSaved={() => setTicked(new Set())} />}
      {adding && <CreateUserModal token={token} onClose={() => setAdding(false)} onSuccess={(text) => { setAdding(false); setBanner({ type: 'success', text }); load('users'); }} />}
    </div>
  );
}

export default PeoplePage;
