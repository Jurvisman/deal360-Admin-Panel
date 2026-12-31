// One business: Overview, KYC, products and services, orders and money, leads, settings.
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../components';
import {
  activateBusinessSubscription, assignSubscriptionPlan, createIndustry, fetchBusinessDetails, fetchCrmLeads, fetchOwnerConfirm, fetchPeople, getAddonHistory,
  getBusinessFeatureUsage, getBusinessLeadSummary, getBusinessOrderSummary, getBusinessPaymentSummary, getUserBusinessScore, listIndustries,
  listProductsByBusinessUser, listServicesByBusinessUser, listSubscriptionAssignments, listSubscriptionPlans, updateBusinessAccount,
  updateBusinessProfileStatus, updateCrmLead,
} from '../services/adminApi';
import BusinessKyc, { Rows } from './BusinessKyc';
import { ENTITY, SELLS_TO, initialsOf, lastFour, saveBusiness, segmentOf, toForm, canGivePlan, planTimes } from './businessForm';
import { statusOf } from './businessStatus';
import { Dialog, PhoneIcon, WhatsAppIcon, dateText as dayText, dateTimeText as timeText, whatsAppUrl } from './leadParts';
import OwnerConfirm from './OwnerConfirm';
import ShopSettings from './ShopSettings';
import { count, rupees } from './TodayCharts';
import './People.css';
import './Business.css';

const TABS = [['', 'Overview'], ['kyc', 'KYC'], ['products', 'Products and services'], ['money', 'Orders and money'], ['leads', 'Leads'], ['settings', 'Settings']];
const SOURCES = { META: 'Meta ads', WEBSITE: 'the website', APP: 'the app form', MANUAL: 'our team' };
// The server sends UTC times without saying so. A plain date stays as it is.
const utc = (value) => (/T[\d:.]+$/.test(value || '') ? `${value}Z` : value);
const dateText = (value) => dayText(utc(value));
const dateTimeText = (value) => timeText(utc(value));
const words = (code) => { const text = String(code || '').replace(/_/g, ' ').toLowerCase(); return text.charAt(0).toUpperCase() + text.slice(1); };
const isPaid = (payment) => /^(SUCCESS|PAID|CAPTURED|COMPLETED)$/i.test(payment.status || '');
const isGood = (status) => /^(APPROVED|ACTIVE|SUCCESS|PAID|COMPLETED|DELIVERED|ACCEPTED|LIVE)$/i.test(status || '');
const isBad = (status) => /REJECT|FAIL|CANCEL|EXPIRED/i.test(status || '');
const isPurchase = (order) => /PURCHASE|BUY/i.test(order.orderType || '');
const amountOf = (payment) => payment.finalPaidAmount ?? payment.amount ?? 0;
const byTime = (key, direction = 1) => (a, b) => (new Date(a[key] || 0) - new Date(b[key] || 0)) * direction;

const Tag = ({ status }) => <em className={`pp-tag ${isGood(status) ? 'is-green' : isBad(status) ? 'is-red' : ''}`}>{words(status) || 'Not known'}</em>;

const Steps = ({ steps }) => {
  const next = steps.findIndex((step) => !step.done);
  return (
    <ol className="bf-card bf-steps">
      {steps.map((step, i) => (
        <li key={step.name} className={step.done ? 'is-done' : i === next ? 'is-next' : ''}><i aria-hidden="true">{step.done ? '✓' : ''}</i><span><b>{step.name}</b><small>{step.text}</small></span></li>
      ))}
    </ol>
  );
};

/** A list that shows the first rows, and the rest on a click. */
const List = ({ items, empty, row, first = 8 }) => {
  const [all, setAll] = useState(false);
  if (!items) return <p className="bf-wait">Could not be loaded. Refresh the page.</p>;
  if (!items.length) return <p className="bf-wait">{empty}</p>;
  return (
    <>
      <ul className="bf-list">{(all ? items : items.slice(0, first)).map(row)}</ul>
      {!all && items.length > first && <button type="button" className="bf-link" onClick={() => setAll(true)}>{`Show all ${items.length}`}</button>}
    </>
  );
};
const Line = ({ image, title, sub, right, status, to }) => {
  const inside = <>{image !== undefined && (image ? <img src={image} alt="" loading="lazy" /> : <i aria-hidden="true" />)}<span><b>{title}</b><small>{sub}</small></span><div>{right && <strong>{right}</strong>}{status && <Tag status={status} />}</div></>;
  return <li>{to ? <Link to={to}>{inside}</Link> : <div>{inside}</div>}</li>;
};

const PlanDialog = ({ token, userId, current, onClose, onDone }) => {
  const [plans, setPlans] = useState(null);
  const [planId, setPlanId] = useState('');
  const [months, setMonths] = useState(1);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    listSubscriptionPlans(token).then((res) => setPlans((res?.data?.plans || []).filter(canGivePlan))).catch((error) => { setPlans([]); setProblem(error.message); });
  }, [token]);
  const plan = plans?.find((item) => String(item.id) === planId);
  const tiers = planTimes(plan);
  const save = async () => {
    setBusy(true); setProblem('');
    try {
      await assignSubscriptionPlan(token, { user_id: Number(userId), plan_id: Number(planId), ...(tiers ? { selected_duration_months: months } : {}) });
      onDone(`${plan.plan_name} is given`);
    } catch (error) { setProblem(error.message); setBusy(false); }
  };
  return (
    <Dialog label="Give a plan" className="t20l-box" onClose={onClose}>
      <div className="bf-dialog">
        <h2>{current ? 'Change plan' : 'Give a plan'}</h2>
        <p>{`${current ? `Now: ${current}. ` : ''}No money is taken here. Do this only when the payment is received or the plan is a gift.`}</p>
        <label>Plan<select value={planId} onChange={(e) => { setPlanId(e.target.value); setMonths(1); }}><option value="">{plans ? 'Choose' : 'Loading…'}</option>{plans?.map((item) => <option key={item.id} value={item.id}>{`${item.plan_name}, ${rupees(item.price)}`}</option>)}</select></label>
        {tiers && <label>For how long<select value={months} onChange={(e) => setMonths(Number(e.target.value))}>{tiers.map(([n, label]) => <option key={n} value={n}>{label}</option>)}</select></label>}
        {problem && <p className="bf-bad" role="alert">{problem}</p>}
        <footer><button type="button" className="bf-plain" onClick={onClose}>Cancel</button><button type="button" className="bf-main" disabled={!planId || busy} onClick={save}>{busy ? 'Saving…' : 'Give this plan'}</button></footer>
      </div>
    </Dialog>
  );
};

const ActivateDialog = ({ token, subscription, onClose, onDone }) => {
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true); setProblem('');
    try {
      await activateBusinessSubscription(token, subscription.id, { activationNote: note.trim() });
      onDone('The plan is started');
    } catch (error) { setProblem(error.message); setBusy(false); }
  };
  return (
    <Dialog label="Start the plan" className="t20l-box" onClose={onClose}>
      <div className="bf-dialog">
        <h2>{`Start ${subscription.plan_name || 'the plan'}?`}</h2>
        <p>The days of the plan are counted from now.</p>
        <label>Note (if needed)<textarea rows="2" value={note} onChange={(e) => setNote(e.target.value)} /></label>
        {problem && <p className="bf-bad" role="alert">{problem}</p>}
        <footer><button type="button" className="bf-plain" onClick={onClose}>Cancel</button><button type="button" className="bf-main" disabled={busy} onClick={save}>{busy ? 'Starting…' : 'Start plan'}</button></footer>
      </div>
    </Dialog>
  );
};

const IndustryDialog = ({ token, userId, profile, industries, canCreate, onClose, onDone }) => {
  const [choice, setChoice] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (name, isNew) => {
    setBusy(true); setProblem('');
    try {
      if (isNew) await createIndustry(token, { name, ordering: industries.length + 1, active: 1 });
      if (name !== profile.industry) await saveBusiness(token, userId, profile, { ...toForm(profile), industry: name }, ['industry'], false);
      onDone(isNew ? `${name} is added to the industry list` : `Industry changed to ${name}`);
    } catch (error) { setProblem(error.message); setBusy(false); }
  };
  return (
    <Dialog label="Industry" className="t20l-box" onClose={onClose}>
      <div className="bf-dialog">
        <h2>{`"${profile.industry}" is not in our industry list`}</h2>
        <label>Choose the right one<select value={choice} onChange={(e) => setChoice(e.target.value)}><option value="">Choose</option>{industries.map((name) => <option key={name}>{name}</option>)}</select></label>
        {problem && <p className="bf-bad" role="alert">{problem}</p>}
        <footer>{canCreate && <button type="button" className="bf-plain" disabled={busy} onClick={() => save(profile.industry.trim(), true)}>Add it to the list</button>}<button type="button" className="bf-main" disabled={!choice || busy} onClick={() => save(choice, false)}>Save</button></footer>
      </div>
    </Dialog>
  );
};

/** The note of the CRM about this person. */
const Note = ({ token, lead, onSaved }) => {
  const [text, setText] = useState(lead.notes || '');
  const [state, setState] = useState('');
  const save = async () => {
    setState('Saving…');
    try { await updateCrmLead(token, lead.phone, { notes: text.trim() }); onSaved({ ...lead, notes: text.trim() }); setState('Saved'); } catch (error) { setState(error.message); }
  };
  return (
    <div className="bf-talk">
      <textarea rows="2" aria-label="Write what they said" placeholder="Write what they said" value={text} onChange={(e) => { setText(e.target.value); setState(''); }} />
      <div><small role="status">{state}</small><button type="button" className="bf-main" disabled={text.trim() === (lead.notes || '').trim() || state === 'Saving…'} onClick={save}>Save</button></div>
    </div>
  );
};

function BusinessViewPage({ token, allowedActions, canSee = () => false }) {
  const { id } = useParams();
  const can = (code) => allowedActions.has(code);
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(([key]) => key === params.get('tab')) ? params.get('tab') : '';
  const [data, setData] = useState(null);
  const [more, setMore] = useState(null); // everything that is not the profile, null until loaded
  const [people, setPeople] = useState([]);
  const [industries, setIndustries] = useState([]);
  const [lead, setLead] = useState(null);
  const [owner, setOwner] = useState(null); // only for a shop made without OTP
  const [problem, setProblem] = useState('');
  const [said, setSaid] = useState('');
  const [dialog, setDialog] = useState('');
  const [menu, setMenu] = useState(false);
  const showCrm = canSee('/admin/crm');

  const load = useCallback(async () => {
    setProblem('');
    try {
      const details = (await fetchBusinessDetails(token, id))?.data;
      if (!details?.user) throw new Error('This business was not found.');
      setData(details);
    } catch (error) { setProblem(error.message); return; }
    fetchOwnerConfirm(token, id).then((res) => setOwner(res?.data?.state ? res.data : null)).catch(() => {});
    const get = (call, read) => call.then((res) => read(res?.data) ?? null).catch(() => null); // null: could not be loaded
    const [products, services, orders, payments, subs, usage, addons, leads, score] = await Promise.all([
      get(listProductsByBusinessUser(token, id), (d) => d?.products || []), get(listServicesByBusinessUser(token, id), (d) => d?.services || []),
      get(getBusinessOrderSummary(token, id), (d) => d || {}), get(getBusinessPaymentSummary(token, id), (d) => d || {}),
      get(listSubscriptionAssignments(token, { user_id: id }), (d) => d?.subscriptions || []), get(getBusinessFeatureUsage(token, id), (d) => d?.feature_usage || []),
      get(getAddonHistory(token, id), (d) => (Array.isArray(d) ? d : [])), get(getBusinessLeadSummary(token, id), (d) => d || {}), get(getUserBusinessScore(token, id), (d) => d),
    ]);
    setMore({ products, services, orders, payments, subs, usage, addons, leads, score });
  }, [token, id]);

  useEffect(() => { setData(null); setMore(null); setLead(null); setOwner(null); setMenu(false); setDialog(''); load(); }, [load]);
  useEffect(() => { setSaid(location.state?.saved || ''); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    fetchPeople(token, 'business').then((res) => setPeople(res?.data || [])).catch(() => {});
    listIndustries(token).then((res) => setIndustries((res?.data?.industries || res?.data || []).map((row) => row.name).filter(Boolean))).catch(() => {});
  }, [token, id]);
  // On a phone the tabs scroll sideways: the open one must be seen.
  useEffect(() => { document.querySelector('.bf-tabs [aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' }); }, [tab, data]);
  const phone = data?.user?.number?.replace(/\D/g, '').slice(-10) || '';
  useEffect(() => {
    if (!showCrm || !phone) return;
    fetchCrmLeads(token).then((res) => setLead((res?.data || []).find((row) => row.phone === phone) || null)).catch(() => {});
  }, [token, showCrm, phone]);
  useEffect(() => {
    if (!menu) return undefined;
    const close = (e) => { if (e.key === 'Escape' || (e.type === 'mousedown' && !e.target.closest('.bf-menu'))) setMenu(false); };
    window.addEventListener('mousedown', close); window.addEventListener('keydown', close);
    return () => { window.removeEventListener('mousedown', close); window.removeEventListener('keydown', close); };
  }, [menu]);

  if (!data) return <div className="bf">{problem ? <p className="bf-bad" role="alert">{problem} <button type="button" className="bf-plain" onClick={load}>Try again</button></p> : <p className="bf-wait">Loading…</p>}</div>;

  const { user } = data;
  const profile = data.businessProfile || {};
  const row = people.find((item) => String(item.userId) === String(id));
  const name = profile.businessName || user.name || phone;
  const status = String(profile.status || '').toUpperCase();
  const approved = status === 'VERIFIED';
  const toCheck = row ? row.toCheck : status === 'UNDER_REVIEW' || status === 'SUBMITTED';
  const blocked = user.active === 0 || !!row?.blocked;
  const unseen = !!owner && owner.state !== 'CONFIRMED'; // the owner has not answered in the app yet
  const held = unseen && owner.state !== 'LIVE';
  const [statusText, statusClass] = held && !blocked ? [owner.state === 'DENIED' ? 'Wrong number' : 'Not live', 'is-amber'] : toCheck ? ['KYC to check', 'is-amber'] : statusOf(blocked ? { active: 0 } : user, profile);
  const subs = [...(more?.subs || [])].sort(byTime('start_date', -1));
  const pending = subs.find((sub) => sub.status === 'PENDING_ACTIVATION');
  const plan = subs.find((sub) => sub.status === 'ACTIVE' && Number(sub.amount_paid) > 0) || subs.find((sub) => sub.status === 'ACTIVE');
  const products = more?.products || [];
  const services = more?.services || [];
  const payments = [...(more?.payments?.payments || [])].sort(byTime('paymentDate', -1));
  const orders = [...(more?.orders?.orders || [])].sort(byTime('createdAt', -1));
  const openPayment = payments.length && !isPaid(payments[0]) && !plan?.amount_paid ? payments[0] : null;
  const items = products.length + services.length;
  const salesOrders = more?.orders?.salesOrders || 0;
  const canApprove = can('ADMIN_BUSINESS_APPROVE');
  const canEdit = can('ADMIN_BUSINESS_KYC_UPDATE');
  const canPlan = can('ADMIN_SUBSCRIPTION_PLANS_CREATE');
  const canStart = can('ADMIN_SUBSCRIPTION_ACTIVATE');
  const go = (key) => { setSaid(''); setParams(key ? { tab: key } : {}); };
  const finish = (text) => { setDialog(''); setSaid(text); load(); fetchPeople(token, 'business').then((res) => setPeople(res?.data || [])).catch(() => {}); };
  const act = async (call, text) => {
    setMenu(false); setDialog(''); setProblem('');
    try { await call(); finish(text); } catch (error) { setProblem(error.message); }
  };
  const addLinks = [
    can('ADMIN_PRODUCTS_CREATE') && [`/admin/products/create?businessId=${id}`, 'Add product'],
    can('ADMIN_PRODUCTS_CREATE') && [`/admin/products/quick-add?businessId=${id}`, 'Quick add products'],
    can('ADMIN_CATALOG_MANAGER_READ') && [`/admin/services/create?businessId=${id}`, 'Add service'],
  ].filter(Boolean);

  const steps = more && [
    { name: 'Signed up', done: true, text: dateText(user.createdAt) },
    { name: 'KYC', done: approved, text: approved ? `Approved ${dateText(profile.approvedAt)}` : toCheck ? 'Waiting for our check' : status === 'REJECTED' ? 'Sent back' : 'Not finished' },
    { name: 'Product', done: items > 0, text: items ? [products.length && `${products.length} ${products.length === 1 ? 'product' : 'products'}`, services.length && `${services.length} ${services.length === 1 ? 'service' : 'services'}`].filter(Boolean).join(', ') : 'Not added' },
    { name: 'Plan', done: row ? row.paidPlan : Number(plan?.amount_paid) > 0, text: pending ? (approved ? 'Not started yet' : 'Paid, starts on approval') : openPayment ? 'Payment not done' : plan?.plan_name || 'No plan' },
    { name: 'First order', done: salesOrders > 0, text: salesOrders ? `${salesOrders} ${salesOrders === 1 ? 'order' : 'orders'}` : 'Not yet' },
    { name: 'First bill', done: row?.stage === 'RUNNING', text: row?.stage === 'RUNNING' ? 'Done' : row?.stage === 'BILL' ? 'Not yet' : '' },
  ];
  // The one thing to do now, in the order of importance.
  const todo = more && !(held && !blocked) && (
    (blocked && ['This business is blocked', 'They cannot use the app.', canApprove && <button type="button" className="bf-main" onClick={() => setDialog('unblock')}>Unblock</button>])
    || (pending && approved && [`${pending.plan_name || 'The plan'} is paid but not started`, 'Start it so they can use it.', canStart && <button type="button" className="bf-main" onClick={() => setDialog('activate')}>Start plan</button>])
    || (toCheck && ['KYC is waiting for our check', pending ? `Look at the papers and approve. ${pending.plan_name || 'The plan'} starts with it.` : 'Look at the papers and approve, or send it back.', <button type="button" className="bf-main" onClick={() => go('kyc')}>Check KYC</button>])
    || (openPayment && [`Payment of ${rupees(amountOf(openPayment))} was not finished`, dateTimeText(openPayment.paymentDate),
      <a className="bf-main is-wa" target="_blank" rel="noopener noreferrer" href={whatsAppUrl(phone, `નમસ્તે ${profile.ownerName || user.name || ''},\n\nતમારું ${rupees(amountOf(openPayment))} નું Deal360 પેમેન્ટ પૂરું થયું નથી.\n\nએપ ખોલીને ફરી પેમેન્ટ કરી શકો છો. કોઈ તકલીફ હોય તો આ નંબર પર જવાબ આપો.\n\nટીમ Deal360`)}><WhatsAppIcon />Remind them</a>])
    || (status === 'REJECTED' && ['KYC was sent back', profile.rejectionReason || 'No reason was written.', null])
    || (approved && !items && ['No product or service yet', 'You can add the first one for them.', addLinks[0] && <Link className="bf-main" to={addLinks[0][0]}>{addLinks[0][1]}</Link>])
  );
  const happened = more && [
    { at: user.createdAt, text: 'Signed up' },
    approved && { at: profile.approvedAt, text: `KYC approved${profile.approvedByName ? ` by ${profile.approvedByName}` : ''}` },
    ...payments.map((payment) => ({ at: payment.paymentDate, text: `${isPaid(payment) ? 'Paid' : 'Payment not finished,'} ${rupees(amountOf(payment))}` })),
    ...subs.filter((sub) => sub.status !== 'PENDING_ACTIVATION').map((sub) => ({ at: sub.activated_at || sub.start_date, text: `${sub.plan_name || 'A'} plan started` })),
    items && { at: [...products, ...services].map((item) => item.createdOn).filter(Boolean).sort()[0], text: 'First product or service added' },
    ...orders.slice(0, 3).map((order) => ({ at: order.createdAt, text: `${isPurchase(order) ? 'They bought for' : 'Order of'} ${rupees(order.amount)}, ${words(order.status).toLowerCase()}` })),
    { at: user.lastActive, text: 'Last opened the app' },
  ].filter((event) => event && event.at).sort(byTime('at', -1)).slice(0, 8);
  const from = lead?.visits?.length && SOURCES[lead.visits[lead.visits.length - 1].source];
  const unknownIndustry = industries.length > 0 && profile.industry && !industries.some((item) => item.trim().toLowerCase() === profile.industry.trim().toLowerCase());
  const next = people.filter((item) => item.toCheck && String(item.userId) !== String(id));
  const address = [profile.plotNo, profile.address || profile.formattedAddress, profile.area, profile.landmark, profile.cityName, profile.postalCode].filter(Boolean).filter((part, i, all) => !all.slice(0, i).some((old) => old.includes(part))).join(', ');
  const score = more?.score?.score ?? more?.score?.totalScore ?? more?.score?.businessScore;
  const tabCount = { products: items, leads: more?.leads?.totalLeads };

  return (
    <div className="bf">
      <header className="bf-top">
        {profile.resolvedProfileImage || profile.logo ? <img src={profile.resolvedProfileImage || profile.logo} alt="" /> : <i aria-hidden="true">{initialsOf(name)}</i>}
        <div>
          <h1>{name} <em className={`pp-tag ${statusClass}`}>{statusText}</em></h1>
          <p>{[profile.ownerName || user.name, profile.cityName].filter((part) => part && part !== name).join(', ')}{`${profile.ownerName || user.name || profile.cityName ? '. ' : ''}Joined ${dateText(user.createdAt)}${from ? ` from ${from}` : ''}.`}</p>
        </div>
        <nav aria-label="Contact and more">
          <a className="bf-plain" href={`tel:+91${phone}`}><PhoneIcon />Call</a>
          <a className="bf-plain is-wa" href={whatsAppUrl(phone)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />WhatsApp</a>
          <div className="bf-menu">
            <button type="button" className="bf-plain" aria-label="More" aria-expanded={menu} onClick={() => setMenu(!menu)}>⋯</button>
            {menu && (
              <div>
                {canEdit && <button type="button" onClick={() => navigate(`/admin/businesses/${id}/edit`)}>Edit</button>}
                {addLinks.map(([to, label]) => <button key={to} type="button" onClick={() => navigate(to)}>{label}</button>)}
                {canPlan && <button type="button" onClick={() => { setMenu(false); setDialog('plan'); }}>{plan ? 'Change plan' : 'Give a plan'}</button>}
                {canApprove && status !== 'UNDER_REVIEW' && profile.profileId && !approved && <button type="button" onClick={() => act(() => updateBusinessProfileStatus(token, profile.profileId, 'UNDER_REVIEW'), 'Marked as KYC to check')}>Mark as KYC to check</button>}
                {canApprove && <button type="button" className={blocked ? '' : 'is-bad'} onClick={() => { setMenu(false); setDialog(blocked ? 'unblock' : 'block'); }}>{blocked ? 'Unblock' : 'Block'}</button>}
              </div>
            )}
          </div>
        </nav>
      </header>
      {said && <p className="bf-said" role="status">{said}</p>}
      {problem && <p className="bf-bad" role="alert">{problem}</p>}
      {unseen && <OwnerConfirm token={token} userId={id} phone={phone} ownerName={profile.ownerName || user.name || ''} owner={owner} canChange={canApprove} onDone={finish} />}
      <div className="bf-tabs" role="tablist">
        {TABS.map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => go(key)}>{label}{tabCount[key] ? <span>{count(tabCount[key])}</span> : ''}</button>)}
      </div>

      {tab === 'kyc' && (
        <BusinessKyc profile={profile} pending={pending} canEdit={canEdit} canDecide={canApprove} approved={approved} next={next}
          editTo={`/admin/businesses/${id}/edit`} decide={async (value, reason) => { await updateBusinessProfileStatus(token, profile.profileId, value, reason); finish(value === 'VERIFIED' ? 'KYC approved' : 'KYC sent back'); }} />
      )}
      {tab === 'settings' && <ShopSettings key={id} token={token} userId={id} address={address} canEdit={canEdit} onChanged={() => fetchBusinessDetails(token, id).then((res) => res?.data?.user && setData(res.data)).catch(() => {})} />}
      {tab !== 'kyc' && tab !== 'settings' && !more && <p className="bf-wait">Loading…</p>}
      {tab === '' && more && (
        <div className="bf-two">
          <div className="bf-col">
            <Steps steps={steps} />
            {todo && <section className="bf-card bf-todo"><div><b>{todo[0]}</b><small>{todo[1]}</small></div>{todo[2]}</section>}
            <section className="bf-card">
              <h2>Shop {canEdit && <Link to={`/admin/businesses/${id}/edit`}>Edit</Link>}</h2>
              <Rows rows={[
                ['Type', ENTITY[profile.businessEntityType]], ['Sells to', SELLS_TO.find(([key]) => key === segmentOf(profile.businessSegment))?.[1]],
                ['Mobile', phone], ['Industry', profile.industry && (unknownIndustry && canEdit ? <button type="button" className="bf-link" onClick={() => setDialog('industry')}>{`${profile.industry} (not in our list)`}</button> : profile.industry)],
                ['WhatsApp', profile.whatsappNumber !== phone && profile.whatsappNumber], ['Email', profile.email], ['Opens', profile.hours], ['GST', profile.gstNumber],
                ['Bank', [profile.bankName, lastFour(profile.accountNumber)].filter(Boolean).join(', ')], ['Website', profile.website],
                ['Address', address && (profile.mapLink ? <a href={profile.mapLink} target="_blank" rel="noopener noreferrer">{address}</a> : address)], ['Selling', profile.cartEnabled === false && <button type="button" className="bf-link" onClick={() => go('settings')}>Online orders are off</button>],
              ]} />
              {profile.description && <p className="bf-about">{profile.description}</p>}
              {profile.galleryImages?.length > 0 && <div className="bf-shots">{profile.galleryImages.map((url) => <a key={url} href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt="Shop" loading="lazy" /></a>)}</div>}
            </section>
            <section className="bf-card bf-strip">
              <div><b>{more.leads ? count(more.leads.totalLeads) : '–'}</b><small>Leads</small></div>
              <div><b>{profile.rating ? Number(profile.rating).toFixed(1) : '–'}</b><small>{`Rating, ${count(profile.reviewCount)} ${profile.reviewCount === 1 ? 'review' : 'reviews'}`}</small></div>
              <div><b>{more.orders ? count(salesOrders) : '–'}</b><small>Orders from customers</small></div>
              <div><b>{score == null ? '–' : count(score)}</b><small>Business score</small></div>
            </section>
          </div>
          <aside className="bf-col">
            <section className="bf-card">
              <h2>What happened</h2>
              {lead && <Note key={lead.phone} token={token} lead={lead} onSaved={setLead} />}
              <ul className="bf-events">{happened.map((event, i) => <li key={`${event.text}${i}`}><b>{event.text}</b><small>{dateTimeText(event.at)}</small></li>)}</ul>
            </section>
          </aside>
        </div>
      )}
      {tab === 'products' && more && (
        <div className="bf-col">
          {addLinks.length > 0 && <div className="bf-adds">{addLinks.map(([to, label], i) => <Link key={to} className={i ? 'bf-plain' : 'bf-main'} to={to}>{label}</Link>)}</div>}
          <section className="bf-card"><h2>Products</h2>
            <List items={more.products} empty="No products yet." first={20} row={(item) => { const pid = item.productId || item.id; return <Line key={pid} to={`/admin/products/${pid}`} image={item.thumbnailImage || ''} title={item.productName || 'No name'} sub={[item.brandName, item.createdOn && `Added ${dateText(item.createdOn)}`].filter(Boolean).join(', ')} right={item.sellingPrice != null && rupees(item.sellingPrice)} status={item.approvalStatus} />; }} />
          </section>
          <section className="bf-card"><h2>Services</h2>
            <List items={more.services} empty="No services yet." first={20} row={(item) => { const sid = item.serviceId || item.id; return <Line key={sid} to={`/admin/services/${sid}`} image={item.serviceImageLogo || item.galleryImages?.[0] || ''} title={item.serviceName || 'No name'} sub={item.createdOn ? `Added ${dateText(item.createdOn)}` : ''} right={item.basePrice != null && rupees(item.basePrice)} status={item.approvalStatus} />; }} />
          </section>
        </div>
      )}
      {tab === 'money' && more && (
        <div className="bf-two">
          <div className="bf-col">
            <section className="bf-card"><h2>Orders</h2>
              {more.orders && <Rows rows={[['From customers', count(salesOrders)], ['They bought', count(more.orders.purchaseOrders)], ['Value of all orders', rupees(more.orders.totalOrderValue)]]} />}
              <List items={more.orders && orders} empty="No orders yet." row={(order) => <Line key={`${order.orderType}${order.orderId}`} title={order.productKeyword || `Order ${order.orderId}`} sub={[isPurchase(order) ? 'They bought' : 'From a customer', order.counterpartyName, dateText(order.createdAt)].filter(Boolean).join(', ')} right={rupees(order.amount)} status={order.status} />} />
            </section>
            <section className="bf-card"><h2>Payments to Deal360</h2>
              <List items={more.payments && payments} empty="No payments yet." row={(payment, i) => <Line key={payment.paymentId || i} title={words(payment.type) || 'Payment'} sub={[dateTimeText(payment.paymentDate), payment.couponCode && `Coupon ${payment.couponCode}`, payment.razorpayPaymentId].filter(Boolean).join(', ')} right={rupees(amountOf(payment))} status={payment.status} />} />
            </section>
          </div>
          <aside className="bf-col">
            <section className="bf-card"><h2>Plan {canPlan && <button type="button" className="bf-link" onClick={() => setDialog('plan')}>{plan ? 'Change' : 'Give a plan'}</button>}</h2>
              {pending && <div className="bf-pending"><b>{approved ? `${pending.plan_name} is not started` : `${pending.plan_name} starts when the KYC is approved`}</b>{approved && canStart && <button type="button" className="bf-main" onClick={() => setDialog('activate')}>Start plan</button>}</div>}
              <List items={more.subs && subs} empty="No plan yet." first={3} row={(sub) => <Line key={sub.id} title={sub.plan_name || 'Plan'} sub={[sub.start_date && dateText(sub.start_date), sub.end_date && `to ${dateText(sub.end_date)}`, sub.activation_note].filter(Boolean).join(' ')} right={sub.amount_paid != null && rupees(sub.amount_paid)} status={sub.status} />} />
            </section>
            {more.usage?.some((sub) => sub.features?.length) && (
              <section className="bf-card"><h2>Used from the plan</h2>
                <Rows rows={more.usage.filter((sub) => sub.status === 'ACTIVE').flatMap((sub) => (sub.features || []).map((feature) => [feature.feature_name || words(feature.feature_code), feature.total_limit == null ? `${count(feature.used_count)} used` : `${count(feature.used_count)} of ${count(feature.total_limit)}`]))} />
              </section>
            )}
            {more.addons?.length > 0 && <section className="bf-card"><h2>Add-ons</h2><List items={more.addons} row={(addon, i) => <Line key={addon.id || i} title={addon.addonName || addon.addon_name || addon.name || 'Add-on'} sub={dateText(addon.createdAt || addon.created_at || addon.purchasedAt)} right={addon.amount != null && rupees(addon.amount)} status={addon.status} />} /></section>}
          </aside>
        </div>
      )}
      {tab === 'leads' && more && (
        <div className="bf-col">
          {more.leads && <section className="bf-card bf-strip">{[['totalLeads', 'All'], ['respondedLeads', 'Answered'], ['pendingLeads', 'Waiting'], ['acceptedLeads', 'Accepted']].map(([key, label]) => <div key={key}><b>{count(more.leads[key])}</b><small>{label}</small></div>)}</section>}
          <section className="bf-card"><h2>Leads they got</h2>
            <List items={more.leads && (more.leads.leads || [])} empty="No leads yet." first={20} row={(item) => <Line key={item.id} title={item.requirement || 'No text'} sub={[item.buyerName, dateTimeText(item.createdAt)].filter(Boolean).join(', ')} status={item.status} />} />
          </section>
        </div>
      )}

      {dialog === 'plan' && <PlanDialog token={token} userId={id} current={plan?.plan_name} onClose={() => setDialog('')} onDone={finish} />}
      {dialog === 'activate' && pending && <ActivateDialog token={token} subscription={pending} onClose={() => setDialog('')} onDone={finish} />}
      {dialog === 'industry' && <IndustryDialog token={token} userId={id} profile={profile} industries={industries} canCreate={can('ADMIN_INDUSTRY_CREATE')} onClose={() => setDialog('')} onDone={finish} />}
      <ConfirmDialog open={dialog === 'block'} title={`Block ${name}?`} message="They cannot use the app until you unblock them." confirmLabel="Block" variant="danger" onConfirm={() => act(() => updateBusinessAccount(token, id, { active: 0 }), 'Blocked')} onCancel={() => setDialog('')} />
      <ConfirmDialog open={dialog === 'unblock'} title={`Unblock ${name}?`} message="They can use the app again." confirmLabel="Unblock" onConfirm={() => act(() => updateBusinessAccount(token, id, { active: 1 }), 'Unblocked')} onCancel={() => setDialog('')} />
    </div>
  );
}

export default BusinessViewPage;
