import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banner, ConfirmDialog } from '../components';
import { getErpChanges, getErpPlans, updateErpPlan } from '../services/adminApi';
import { usePermissions } from '../shared/permissions';
import { formatDateTime, groupFeatures, rupees } from './erpUi';
import './ErpAdmin.css';

/**
 * Deal360 ERP plan table: price, on / off features and limits per plan. Saved on the ERP server;
 * every shop on that plan gets the change within a minute, the website price within 30 seconds.
 */

/** editable copy of a plan: header fields + feature code → {enabled, limit} */
const toDraft = (p) => ({
  name: p.name,
  pricePerYear: String(p.pricePerYear ?? 0),
  sellable: p.sellable,
  features: Object.fromEntries(p.features.map((f) => [f.code, { enabled: f.enabled, limit: f.limit ?? 0 }])),
});

const featureChanged = (f, d) => !!d && (d.enabled !== f.enabled || (f.type === 'COUNT' && Number(d.limit) !== Number(f.limit ?? 0)));

/** what changed in one plan, as the ERP's PUT body (null = nothing) */
function diff(plan, draft) {
  const body = {};
  if (draft.name.trim() !== plan.name) body.name = draft.name.trim();
  if (Number(draft.pricePerYear) !== Number(plan.pricePerYear)) body.pricePerYear = Number(draft.pricePerYear);
  if (draft.sellable !== plan.sellable) body.sellable = draft.sellable;
  const features = plan.features
    .filter((f) => featureChanged(f, draft.features[f.code]))
    .map((f) => {
      const d = draft.features[f.code];
      return f.type === 'COUNT'
        ? { featureId: f.featureId, enabled: d.enabled, limit: Math.max(0, Math.round(Number(d.limit) || 0)) }
        : { featureId: f.featureId, enabled: d.enabled };
    });
  if (features.length) body.features = features;
  return Object.keys(body).length ? body : null;
}

/** how many boxes a PUT body touches */
const cellCount = (body) => ['name', 'pricePerYear', 'sellable'].filter((k) => k in body).length + (body.features?.length || 0);

/** chips for one logged change: "Price ₹4,999 → ₹5,499", "Journal entries on" */
function changeChips(d, names) {
  if (!d?.before || !d?.after) return [];
  const out = [];
  if (d.before.name !== d.after.name) out.push({ text: `Name ${d.before.name} → ${d.after.name}` });
  if (Number(d.before.pricePerYear) !== Number(d.after.pricePerYear)) {
    out.push({ text: `Price ${rupees(d.before.pricePerYear)} → ${rupees(d.after.pricePerYear)}` });
  }
  if (d.before.sellable !== d.after.sellable) {
    out.push({ text: d.after.sellable ? 'Put on sale' : 'Taken off sale', tone: d.after.sellable ? 'on' : 'off' });
  }
  Object.keys(d.after.features || {}).forEach((k) => {
    const a = d.after.features[k];
    const b = d.before.features?.[k];
    if (a === b) return;
    const name = names[k] || k;
    if (typeof a === 'boolean') out.push({ text: `${name} ${a ? 'on' : 'off'}`, tone: a ? 'on' : 'off' });
    else out.push({ text: `${name} ${b} → ${a}` });
  });
  return out.length ? out : [{ text: 'No change' }];
}

function Switch({ checked, onChange, disabled, label }) {
  return (
    <label className="erp-switch" title={checked ? 'On' : 'Off'}>
      <input type="checkbox" checked={checked} disabled={disabled} aria-label={label} onChange={(e) => onChange(e.target.checked)} />
      <span />
    </label>
  );
}

function ErpPlansPage({ token }) {
  const { hasPermission } = usePermissions();
  const canUpdate = hasPermission('ADMIN_ERP_PLANS_UPDATE');
  const [plans, setPlans] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [changes, setChanges] = useState([]);
  const [tab, setTab] = useState('table');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState({ type: 'info', text: '' });

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const [p, c] = await Promise.all([getErpPlans(token), getErpChanges(token, { action: 'plan.update', size: 50 })]);
      const list = p?.data || [];
      setPlans(list);
      setDrafts(Object.fromEntries(list.map((x) => [x.planId, toDraft(x)])));
      setChanges(c?.data?.items || []);
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Could not load ERP plans.' });
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const pending = useMemo(
    () => plans.map((p) => ({ plan: p, body: drafts[p.planId] ? diff(p, drafts[p.planId]) : null })).filter((x) => x.body),
    [plans, drafts],
  );
  const cells = pending.reduce((n, x) => n + cellCount(x.body), 0);
  const shopsHit = pending.reduce((s, x) => s + (x.plan.shops || 0), 0);
  const pendingNames = pending.map((x) => x.plan.name).join(', ');

  const groups = useMemo(() => groupFeatures(plans[0]?.features || []), [plans]);
  const names = useMemo(() => Object.fromEntries((plans[0]?.features || []).map((f) => [f.code, f.name])), [plans]);

  const setDraft = (planId, fn) => setDrafts((d) => ({ ...d, [planId]: fn(d[planId]) }));
  const setFeature = (planId, code, patch) =>
    setDraft(planId, (d) => ({ ...d, features: { ...d.features, [code]: { ...d.features[code], ...patch } } }));
  const discard = () => setDrafts(Object.fromEntries(plans.map((x) => [x.planId, toDraft(x)])));

  const save = async () => {
    setConfirming(false);
    setIsSaving(true);
    try {
      for (const x of pending) {
        // one plan at a time, so a refusal names the plan
        try {
          await updateErpPlan(token, x.plan.planId, x.body);
        } catch (e) {
          throw new Error(`${x.plan.name}: ${e.message}`);
        }
      }
      setMessage({ type: 'success', text: 'Plans saved. Shops get the change within a minute; the website price within 30 seconds.' });
      await load();
    } catch (e) {
      setMessage({ type: 'error', text: e.message || 'Could not save.' });
      await load();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="erp-page">
      <div className="erp-toolbar">
        <div className="erp-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'table'} onClick={() => setTab('table')}>
            Plan table
          </button>
          <button type="button" role="tab" aria-selected={tab === 'log'} onClick={() => setTab('log')}>
            Change log<span className="count">{changes.length}</span>
          </button>
        </div>
        {pending.length && tab === 'table' ? (
          <div className="erp-pending" role="status">
            <span className="dot" />
            <span>
              <b>
                {cells} unsaved change{cells === 1 ? '' : 's'}
              </b>{' '}
              in {pendingNames}
            </span>
            <button type="button" className="erp-btn" onClick={discard} disabled={isSaving}>
              Discard
            </button>
            {canUpdate ? (
              <button type="button" className="erp-btn primary" onClick={() => setConfirming(true)} disabled={isSaving}>
                {isSaving ? 'Saving...' : 'Save changes'}
              </button>
            ) : null}
          </div>
        ) : (
          <div className="erp-head-actions">
            <span className="erp-muted">Shops get a change within a minute · website price within 30 seconds</span>
            <button type="button" className="erp-btn" onClick={load} disabled={isLoading || isSaving}>
              {isLoading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        )}
      </div>

      <Banner message={message} />

      {tab === 'table' ? (
        <>
          <div className="erp-card">
            {!plans.length ? (
              <p className="erp-empty">{isLoading ? 'Loading plans...' : 'No plans. Is the ERP server reachable?'}</p>
            ) : (
              <div className="erp-matrix-scroll">
                <table className="erp-matrix">
                  <thead>
                    <tr>
                      <th className="feat">
                        <span className="erp-muted">Change any box, then press Save changes at the top.</span>
                      </th>
                      {plans.map((p) => {
                        const d = drafts[p.planId];
                        if (!d) return <th key={p.planId} />;
                        const trial = p.code === 'trial';
                        const priceChanged = Number(d.pricePerYear) !== Number(p.pricePerYear);
                        return (
                          <th key={p.planId} className={`plan-${p.code} ${trial ? 'trial-col' : ''}`}>
                            <div className="erp-plan-head">
                              <input
                                className={`name ${d.name.trim() !== p.name ? 'is-changed' : ''}`}
                                value={d.name}
                                maxLength={50}
                                disabled={!canUpdate}
                                aria-label={`${p.name} name`}
                                onChange={(e) => setDraft(p.planId, (x) => ({ ...x, name: e.target.value }))}
                              />
                              {trial ? (
                                <div className="row" style={{ justifyContent: 'center' }}>
                                  <span className="erp-badge blue plain">Free · not sold</span>
                                </div>
                              ) : (
                                <>
                                  <div className={`erp-money ${priceChanged ? 'is-changed' : ''}`}>
                                    <span>₹</span>
                                    <input
                                      className="erp-input"
                                      type="number"
                                      min="0"
                                      value={d.pricePerYear}
                                      disabled={!canUpdate}
                                      aria-label={`${p.name} price per year`}
                                      onChange={(e) => setDraft(p.planId, (x) => ({ ...x, pricePerYear: e.target.value }))}
                                    />
                                  </div>
                                  <div className="row">
                                    <span>{priceChanged ? `was ${rupees(p.pricePerYear)}` : 'per year + GST'}</span>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                      On sale
                                      <Switch
                                        checked={d.sellable}
                                        disabled={!canUpdate}
                                        label={`${p.name} on sale`}
                                        onChange={(v) => setDraft(p.planId, (x) => ({ ...x, sellable: v }))}
                                      />
                                    </span>
                                  </div>
                                </>
                              )}
                              <div className="row" style={{ justifyContent: 'center' }}>
                                <span className={`erp-badge plain ${p.shops ? 'violet' : 'grey'}`}>
                                  {p.shops} shop{p.shops === 1 ? '' : 's'}
                                </span>
                              </div>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((g) => (
                      <GroupRows key={g.title} group={g} plans={plans} drafts={drafts} canUpdate={canUpdate} setFeature={setFeature} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </>
      ) : (
        <div className="erp-card">
          {changes.length === 0 ? (
            <p className="erp-empty">No changes yet.</p>
          ) : (
            <ul className="erp-log">
              {changes.map((c) => (
                <li key={c.auditId}>
                  <div className="top">
                    <b>{c.detail?.after?.name || c.detail?.before?.name || `Plan #${c.planId}`}</b>
                    <span className="erp-muted">
                      {formatDateTime(c.at)} · {c.actor}
                    </span>
                  </div>
                  <div className="chips">
                    {changeChips(c.detail, names).map((x, i) => (
                      <span key={i} className={`erp-chip ${x.tone || ''}`}>
                        {x.text}
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirming}
        title="Save plan changes?"
        message={`${cells} change${cells === 1 ? '' : 's'} in ${pendingNames}. ${shopsHit} shop${shopsHit === 1 ? '' : 's'} on ${
          pending.length === 1 ? 'this plan' : 'these plans'
        } get the change within a minute.`}
        confirmLabel="Save changes"
        onConfirm={save}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}

function GroupRows({ group, plans, drafts, canUpdate, setFeature }) {
  return (
    <>
      <tr className="group">
        <td colSpan={plans.length + 1}>{group.title}</td>
      </tr>
      {group.items.map((f) => (
        <tr key={f.code}>
          <td className="feat">
            <b>{f.name}</b>
            <small>{f.type === 'COUNT' ? 'How many' : 'On / off'}</small>
          </td>
          {plans.map((p) => {
            const d = drafts[p.planId]?.features?.[f.code];
            const orig = p.features.find((x) => x.code === f.code);
            if (!d || !orig) return <td key={p.planId} />;
            const cls = [featureChanged(orig, d) ? 'changed' : '', p.code === 'trial' ? 'trial-col' : ''].join(' ').trim();
            return (
              <td key={p.planId} className={cls}>
                {f.type === 'COUNT' ? (
                  <input
                    className="erp-input erp-num"
                    type="number"
                    min="0"
                    max="10000"
                    value={d.enabled ? d.limit : 0}
                    disabled={!canUpdate}
                    aria-label={`${p.name} ${f.name}`}
                    onChange={(e) => {
                      const n = Math.max(0, Math.round(Number(e.target.value) || 0));
                      setFeature(p.planId, f.code, { limit: n, enabled: n > 0 });
                    }}
                  />
                ) : (
                  <Switch
                    checked={d.enabled}
                    disabled={!canUpdate}
                    label={`${p.name} ${f.name}`}
                    onChange={(v) => setFeature(p.planId, f.code, { enabled: v })}
                  />
                )}
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}

export default ErpPlansPage;
