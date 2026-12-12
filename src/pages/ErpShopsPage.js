import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banner, ConfirmDialog, DataTable } from '../components';
import {
  blockErpShop,
  getErpChanges,
  getErpPlans,
  getErpShop,
  getErpShops,
  setErpShopAddons,
  setErpShopPlan,
  setErpShopTrial,
  unblockErpShop,
} from '../services/adminApi';
import { usePermissions } from '../shared/permissions';
import {
  ACTIONS,
  EndsCell,
  STATUS,
  StatusBadge,
  dayFromNow,
  endOfDayIst,
  formatDate,
  formatDateTime,
  groupFeatures,
  leftText,
  rupees,
} from './erpUi';
import './ErpAdmin.css';

/** Deal360 ERP shops (a separate product from the Deal360 App): plan, trial, add-ons, block — saved on the ERP server. */

const PLAN_TONE = { trial: 'blue', starter: 'grey', pro: 'violet', enterprise: 'amber' };

function PlanBadge({ code, name }) {
  return <span className={`erp-badge plain ${PLAN_TONE[code] || 'grey'}`}>{name}</span>;
}

function ErpShopsPage({ token }) {
  const { hasPermission } = usePermissions();
  const canUpdate = hasPermission('ADMIN_ERP_SHOPS_UPDATE');

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [plan, setPlan] = useState('');
  const [plans, setPlans] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState({ type: 'info', text: '' });
  const [openId, setOpenId] = useState(null);

  // typing waits a moment before asking the server
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(query.trim());
      setPage(0);
    }, 350);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getErpShops(token, { q: search, status, plan, page, size: pageSize });
      setRows(res?.data?.items || []);
      setTotal(res?.data?.total || 0);
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Could not load ERP shops.' });
    } finally {
      setIsLoading(false);
    }
  }, [token, search, status, plan, page, pageSize]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    getErpPlans(token)
      .then((res) => setPlans(res?.data || []))
      .catch(() => setPlans([]));
  }, [token]);

  const sellable = useMemo(() => plans.filter((p) => p.sellable), [plans]);

  // how many shops in each status (one small call each, total only)
  const [stats, setStats] = useState({});
  const loadStats = useCallback(async () => {
    const keys = ['', ...Object.keys(STATUS)];
    const res = await Promise.all(keys.map((k) => getErpShops(token, { status: k, page: 0, size: 1 }).catch(() => null)));
    setStats(Object.fromEntries(keys.map((k, i) => [k || 'all', res[i]?.data?.total ?? null])));
  }, [token]);
  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return (
    <div className="erp-page">
      <div className="erp-stats" role="tablist" aria-label="Shops by status">
        {[{ value: '', label: 'All shops', tone: 'violet' }, ...Object.entries(STATUS).map(([value, v]) => ({ value, ...v }))].map((x) => (
          <button
            key={x.value || 'all'}
            type="button"
            role="tab"
            aria-selected={status === x.value}
            className={`erp-stat ${x.tone}`}
            onClick={() => {
              setStatus(x.value);
              setPage(0);
            }}
          >
            <span>{x.label}</span>
            <strong>{stats[x.value || 'all'] ?? '–'}</strong>
          </button>
        ))}
      </div>

      <Banner message={message} />

      <div className="erp-card" style={{ padding: 4 }}>
        <DataTable
          columns={[
            {
              key: 'businessName',
              header: 'Shop',
              render: (val, s) => (
                <div>
                  <span className="erp-shop-name">{val}</span>
                  <div className="erp-muted">
                    {s.slug}.deal360.com · {s.businessType || '-'}
                  </div>
                </div>
              ),
            },
            {
              key: 'ownerName',
              header: 'Owner',
              render: (val, s) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{val}</div>
                  <div className="erp-muted">{s.mobile}</div>
                </div>
              ),
            },
            {
              key: 'planName',
              header: 'Plan',
              render: (val, s) => <PlanBadge code={s.status === 'trial' ? 'trial' : s.planCode} name={s.status === 'trial' ? 'Free trial' : val} />,
            },
            { key: 'status', header: 'Status', render: (val) => <StatusBadge status={val} /> },
            { key: 'endsAt', header: 'Ends', render: (val, s) => (s.status === 'blocked' && !val ? '-' : <EndsCell value={val} />) },
            { key: 'createdAt', header: 'Joined', render: (val) => formatDate(val) },
          ]}
          data={rows}
          isLoading={isLoading}
          search={query}
          onSearchChange={setQuery}
          searchPlaceholder="Search shop, address or mobile..."
          toolbarRight={
            <div className="erp-filters">
              <select
                className="erp-select"
                value={plan}
                onChange={(e) => {
                  setPlan(e.target.value);
                  setPage(0);
                }}
                aria-label="Plan"
              >
                <option value="">All plans</option>
                {sellable.map((p) => (
                  <option key={p.planId} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="erp-btn"
                onClick={() => {
                  load();
                  loadStats();
                }}
                disabled={isLoading}
              >
                {isLoading ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>
          }
          page={page}
          pageSize={pageSize}
          totalItems={total}
          onPageChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(0);
          }}
          pageSizeOptions={[25, 50, 100]}
          onRowClick={(s) => setOpenId(s.tenantId)}
          keyExtractor={(s) => s.tenantId}
          emptyTitle="No ERP shops found"
          emptyDescription="No shop matches this search."
        />
      </div>

      {openId ? (
        <ShopDrawer
          token={token}
          tenantId={openId}
          plans={sellable}
          canUpdate={canUpdate}
          onClose={() => setOpenId(null)}
          onChanged={(text) => {
            setMessage({ type: 'success', text });
            load();
            loadStats();
          }}
        />
      ) : null}
    </div>
  );
}

function ShopDrawer({ token, tenantId, plans, canUpdate, onClose, onChanged }) {
  const [detail, setDetail] = useState(null);
  const [changes, setChanges] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [tab, setTab] = useState('overview');
  const [planId, setPlanId] = useState('');
  const [planEnd, setPlanEnd] = useState(dayFromNow(365));
  const [note, setNote] = useState('');
  const [trialEnd, setTrialEnd] = useState(dayFromNow(14));
  const [addons, setAddons] = useState({});
  const [reason, setReason] = useState('');
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const [d, c] = await Promise.all([getErpShop(token, tenantId), getErpChanges(token, { tenantId, size: 50 })]);
      const data = d?.data;
      setDetail(data);
      setChanges(c?.data?.items || []);
      const current = plans.find((p) => p.code === data?.plan?.planCode);
      setPlanId(String(current && data?.shop?.status !== 'trial' ? current.planId : plans[0]?.planId || ''));
      const a = {};
      (data?.addons || []).forEach((x) => {
        a[x.featureId] = x.extraQty;
      });
      setAddons(a);
    } catch (e) {
      setError(e.message || 'Could not load this shop.');
    }
  }, [token, tenantId, plans]);

  useEffect(() => {
    load();
  }, [load]);

  // Esc closes the panel (unless a confirm box is open)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !confirm) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, confirm]);

  const run = async (key, fn, done) => {
    setBusy(key);
    setError('');
    setNotice('');
    try {
      await fn();
      await load();
      setNotice(done);
      onChanged(done);
    } catch (e) {
      setError(e.message || 'Could not save.');
    } finally {
      setBusy('');
    }
  };

  const shop = detail?.shop;
  const p = detail?.plan;
  const counts = (p?.features || []).filter((f) => f.type === 'COUNT');
  // add-ons are saved by feature id; the plan list has the ids of outlets / godowns / staff
  const countIds = useMemo(() => {
    const m = {};
    (plans[0]?.features || []).forEach((f) => {
      m[f.code] = f.featureId;
    });
    return m;
  }, [plans]);
  const isTrial = shop?.status === 'trial' || (shop?.status === 'readonly' && p?.planCode === 'trial');
  const planName = isTrial ? 'Free trial' : p?.planName;
  const left = leftText(p?.endsAt);
  const chosen = plans.find((x) => String(x.planId) === String(planId));
  const savedAddons = (detail?.addons || []).reduce((m, x) => ({ ...m, [x.featureId]: x.extraQty }), {});
  const addonsChanged = Object.keys({ ...savedAddons, ...addons }).some((k) => Number(addons[k] || 0) !== Number(savedAddons[k] || 0));

  const saveAddons = () =>
    run(
      'addons',
      () =>
        setErpShopAddons(token, tenantId, {
          addons: Object.entries(addons)
            .map(([featureId, qty]) => ({ featureId: Number(featureId), extraQty: Math.max(0, Math.round(Number(qty) || 0)) }))
            .filter((x) => x.extraQty > 0),
          note,
        }),
      'Add-ons saved.',
    );

  const tabs = [
    { value: 'overview', label: 'Overview' },
    ...(canUpdate ? [{ value: 'plan', label: 'Plan & trial' }, { value: 'addons', label: 'Add-ons' }] : []),
    { value: 'log', label: 'Change log', count: changes.length },
  ];

  return (
    <>
      <div className="erp-drawer-backdrop" onClick={onClose} />
      <aside className="erp-drawer erp-page" role="dialog" aria-modal="true" aria-label={shop?.businessName || 'ERP shop'}>
        <div className="erp-drawer-head">
          <div>
            <h3>{shop?.businessName || 'Loading...'}</h3>
            {shop ? (
              <div className="erp-muted">
                {shop.slug}.deal360.com · {shop.ownerName} · {shop.mobile}
              </div>
            ) : null}
            {p ? (
              <div className="badges">
                <PlanBadge code={isTrial ? 'trial' : p.planCode} name={planName} />
                <StatusBadge status={p.status} />
                {left ? <span className={`erp-badge plain ${left.tone === 'over' ? 'red' : left.tone === 'soon' ? 'amber' : 'green'}`}>{left.text}</span> : null}
              </div>
            ) : null}
          </div>
          <button type="button" className="erp-icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="erp-drawer-tabs">
          <div className="erp-tabs" role="tablist">
            {tabs.map((t) => (
              <button key={t.value} type="button" role="tab" aria-selected={tab === t.value} onClick={() => setTab(t.value)}>
                {t.label}
                {t.count != null ? <span className="count">{t.count}</span> : null}
              </button>
            ))}
          </div>
        </div>

        <div className="erp-drawer-body">
          {error ? <Banner message={{ type: 'error', text: error }} /> : null}
          {notice ? <Banner message={{ type: 'success', text: notice }} /> : null}

          {tab === 'overview' && p ? (
            <>
              <div className="erp-section">
                <div className="erp-tiles">
                  <div className="erp-tile">
                    <span>Plan</span>
                    <strong>{planName}</strong>
                  </div>
                  <div className="erp-tile">
                    <span>Ends</span>
                    <strong>{formatDate(p.endsAt)}</strong>
                  </div>
                  <div className="erp-tile">
                    <span>Joined</span>
                    <strong>{formatDate(shop?.createdAt)}</strong>
                  </div>
                </div>
              </div>

              {p.notice ? (
                <div className="erp-section">
                  <div className="erp-notice">{p.notice}</div>
                </div>
              ) : null}

              <div className="erp-section">
                <h4>Usage</h4>
                <div className="erp-usage">
                  {counts.map((f) => {
                    const used = f.used ?? 0;
                    const limit = f.limit ?? 0;
                    const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : used ? 100 : 0;
                    const tone = used > limit ? 'over' : limit && used >= limit ? 'full' : '';
                    return (
                      <div key={f.code}>
                        <div className="top">
                          <span>{f.name}</span>
                          <strong>
                            {used} of {limit} used
                          </strong>
                        </div>
                        <div className="bar">
                          <i className={tone} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="erp-section">
                <h4>Features in this plan</h4>
                {groupFeatures(p.features.filter((f) => f.type === 'ACCESS')).map((g) => (
                  <div key={g.title} style={{ marginBottom: 10 }}>
                    <div className="erp-muted" style={{ marginBottom: 6, fontWeight: 600 }}>
                      {g.title}
                    </div>
                    <div className="erp-feature-list">
                      {g.items.map((f) => (
                        <span
                          key={f.code}
                          className={`erp-chip ${f.enabled ? 'on' : 'off'}`}
                          title={f.enabled ? 'Included' : `In the ${f.minPlan || 'higher'} plan`}
                        >
                          {f.name}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="erp-section">
                <h4>Shop details</h4>
                <dl className="erp-details">
                  <dt>Address</dt>
                  <dd>{shop.slug}.deal360.com</dd>
                  <dt>Owner</dt>
                  <dd>{shop.ownerName}</dd>
                  <dt>Mobile</dt>
                  <dd>{shop.mobile}</dd>
                  <dt>State</dt>
                  <dd>{shop.state || '-'}</dd>
                  <dt>Business type</dt>
                  <dd>{shop.businessType || '-'}</dd>
                </dl>
              </div>

              {canUpdate ? (
                <div className={`erp-danger ${shop.active ? '' : 'unblock'}`}>
                  <div className="erp-section" style={{ marginBottom: 0 }}>
                    <h4>{shop.active ? 'Block this shop' : 'This shop is blocked'}</h4>
                    <p className="hint">
                      {shop.active
                        ? 'Nobody can sign in or use the shop until you unblock it. Its data stays as it is.'
                        : 'Unblock to let the owner and staff sign in again. Nothing was deleted.'}
                    </p>
                    <div className="erp-inline">
                      <label className="erp-field">
                        {shop.active ? 'Reason (required)' : 'Note (optional)'}
                        <input
                          className="erp-input"
                          value={reason}
                          maxLength={300}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder={shop.active ? 'Unpaid / misuse…' : ''}
                        />
                      </label>
                      {shop.active ? (
                        <button
                          type="button"
                          className="erp-btn danger"
                          disabled={!!busy || !reason.trim()}
                          onClick={() =>
                            setConfirm({
                              title: `Block ${shop.businessName}?`,
                              message: 'Nobody will be able to sign in until you unblock it. The data stays as it is.',
                              label: 'Block shop',
                              danger: true,
                              go: () => run('block', () => blockErpShop(token, tenantId, reason.trim()), 'Shop blocked.'),
                            })
                          }
                        >
                          {busy === 'block' ? 'Blocking...' : 'Block shop'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="erp-btn primary"
                          disabled={!!busy}
                          onClick={() => run('unblock', () => unblockErpShop(token, tenantId, reason.trim() || null), 'Shop unblocked.')}
                        >
                          {busy === 'unblock' ? 'Saving...' : 'Unblock'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}

          {tab === 'plan' && shop ? (
            <>
              <div className="erp-section">
                <h4>Set plan (after payment)</h4>
                <p className="hint">The shop moves to this plan at once and stays on it till the date below.</p>
                <div className="erp-plan-options" role="radiogroup" aria-label="Plan">
                  {plans.map((x) => {
                    const on = String(x.planId) === String(planId);
                    const current = !isTrial && x.code === p?.planCode;
                    return (
                      <label key={x.planId} className={`erp-plan-option ${on ? 'on' : ''}`}>
                        <input type="radio" name="erp-plan" checked={on} onChange={() => setPlanId(String(x.planId))} />
                        {current ? <span className="erp-badge green plain now">Now</span> : null}
                        <b>{x.name}</b>
                        <span>{rupees(x.pricePerYear)} / year</span>
                      </label>
                    );
                  })}
                </div>
                <div className="erp-form-grid">
                  <label className="erp-field">
                    Valid till
                    <input className="erp-input" type="date" value={planEnd} min={dayFromNow(1)} onChange={(e) => setPlanEnd(e.target.value)} />
                    <span className="erp-quick">
                      {[
                        ['1 year', 365],
                        ['2 years', 730],
                        ['3 years', 1095],
                      ].map(([label, days]) => (
                        <button key={label} type="button" className="erp-btn small" onClick={() => setPlanEnd(dayFromNow(days))}>
                          {label}
                        </button>
                      ))}
                    </span>
                  </label>
                  <label className="erp-field">
                    Note (payment ref, who sold)
                    <input className="erp-input" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="UPI ref 4521…, sold by Ravi" />
                  </label>
                </div>
                <div className="erp-actions">
                  <button
                    type="button"
                    className="erp-btn primary"
                    disabled={!!busy || !planId || !planEnd}
                    onClick={() =>
                      setConfirm({
                        title: `Put ${shop.businessName} on ${chosen?.name || 'this plan'}?`,
                        message: `${chosen?.name} (${rupees(chosen?.pricePerYear)}/year) till ${formatDate(planEnd)}. The shop gets it within a minute.`,
                        label: 'Save plan',
                        go: () =>
                          run('plan', () => setErpShopPlan(token, tenantId, { planId: Number(planId), endsAt: endOfDayIst(planEnd), note }), 'Plan set.'),
                      })
                    }
                  >
                    {busy === 'plan' ? 'Saving...' : 'Save plan'}
                  </button>
                </div>
              </div>

              {isTrial ? (
                <div className="erp-section">
                  <h4>Free trial</h4>
                  <p className="hint">Trial now ends on {formatDate(p?.endsAt)}. You can move it up to 90 days from today.</p>
                  <div className="erp-inline">
                    <label className="erp-field">
                      Trial ends on (up to 90 days)
                      <input
                        className="erp-input"
                        type="date"
                        value={trialEnd}
                        min={dayFromNow(1)}
                        max={dayFromNow(90)}
                        onChange={(e) => setTrialEnd(e.target.value)}
                      />
                    </label>
                    <button
                      type="button"
                      className="erp-btn"
                      disabled={!!busy || !trialEnd}
                      onClick={() => run('trial', () => setErpShopTrial(token, tenantId, { endsAt: endOfDayIst(trialEnd), note }), 'Trial moved.')}
                    >
                      {busy === 'trial' ? 'Saving...' : 'Move trial'}
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}

          {tab === 'addons' && shop ? (
            <div className="erp-section">
              <h4>Add-ons (on top of the plan)</h4>
              <p className="hint">Extra outlets, godowns or staff logins for this shop only. The plan stays the same.</p>
              {counts.map((f) => {
                const id = countIds[f.code];
                const extra = id ? Number(addons[id] || 0) : 0;
                const base = Math.max(0, (f.limit ?? 0) - Number(savedAddons[id] || 0));
                const set = (n) => setAddons((a) => ({ ...a, [id]: Math.max(0, Math.min(1000, n)) }));
                return (
                  <div className="erp-addon-row" key={f.code}>
                    <div>
                      <b>{f.name}</b>
                      <span className="erp-muted">
                        Plan gives {base} · total {base + extra} · {f.used ?? 0} used
                      </span>
                    </div>
                    <div className="erp-stepper">
                      <button type="button" aria-label={`Fewer ${f.name}`} disabled={!id || extra <= 0} onClick={() => set(extra - 1)}>
                        −
                      </button>
                      <input
                        type="number"
                        min="0"
                        max="1000"
                        value={id ? addons[id] ?? 0 : 0}
                        disabled={!id}
                        aria-label={`Extra ${f.name}`}
                        onChange={(e) => setAddons((a) => ({ ...a, [id]: e.target.value }))}
                      />
                      <button type="button" aria-label={`More ${f.name}`} disabled={!id || extra >= 1000} onClick={() => set(extra + 1)}>
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
              <div className="erp-actions">
                <button type="button" className="erp-btn primary" disabled={!!busy || !addonsChanged} onClick={saveAddons}>
                  {busy === 'addons' ? 'Saving...' : addonsChanged ? 'Save add-ons' : 'No changes'}
                </button>
              </div>
            </div>
          ) : null}

          {tab === 'log' ? (
            changes.length === 0 ? (
              <p className="erp-empty">No changes yet.</p>
            ) : (
              <ul className="erp-log" style={{ padding: 0 }}>
                {changes.map((c) => (
                  <li key={c.auditId}>
                    <div className="top">
                      <b>{ACTIONS[c.action] || c.action}</b>
                      <span className="erp-muted">
                        {formatDateTime(c.at)} · {c.actor}
                      </span>
                    </div>
                    <div className="chips">
                      {describe(c).map((t, i) => (
                        <span key={i} className="erp-chip">
                          {t}
                        </span>
                      ))}
                    </div>
                    {c.detail?.note ? <div className="note">Note: {c.detail.note}</div> : null}
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </div>
      </aside>

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.label}
        variant={confirm?.danger ? 'danger' : 'default'}
        onConfirm={() => {
          const go = confirm?.go;
          setConfirm(null);
          if (go) go();
        }}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}

const planLabel = (x) => `${x.planCode || 'trial'} (${STATUS[x.status]?.label || x.status}, ends ${formatDate(x.endsAt)})`;

/** chips for a change: before → after */
function describe(c) {
  const d = c.detail || {};
  if (d.before && d.after && d.before.planCode !== undefined) return [`${planLabel(d.before)} → ${planLabel(d.after)}`];
  if (Array.isArray(d.after)) {
    const fmt = (list) => (list || []).map((x) => `+${x.extraQty} ${x.name}`).join(', ') || 'none';
    return [`${fmt(d.before)} → ${fmt(d.after)}`];
  }
  return [];
}

export default ErpShopsPage;
