import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../components';
import { fetchCrmLeads, fetchNoWhatsApp, getDashboardOverview, updateCrmLead } from '../services/adminApi';
import { PhoneIcon, WhatsAppIcon, dateText, isDue, isLate, savedMessage, today, waLink } from './leadParts';
import './Today.css';

const REFRESH_MS = 60000;
const ROWS = 8;

const number = (value) => Number(value) || 0;
const count = (value) => number(value).toLocaleString('en-IN');
const rupees = (value) => `₹${number(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const title = (lead) => lead.shopName || lead.name || lead.phone;
const initials = (lead) => title(lead).split(/\s+/).map((word) => word[0]).slice(0, 2).join('').toUpperCase();
const cameToday = (lead) => String(lead.lastCameAt || '').slice(0, 10) === today();

/** People to call now: first the ones we promised to call, the latest promise last, then the newest people. */
export const callList = (leads) => {
  const open = leads.filter((lead) => !lead.paid);
  const due = open.filter((lead) => isDue(lead) || (lead.status === 'NO_ANSWER' && !lead.nextFollowUpOn))
    .sort((a, b) => (a.nextFollowUpOn || today()).localeCompare(b.nextFollowUpOn || today()));
  const fresh = open.filter((lead) => ['NEW', 'WHATSAPP_SENT'].includes(lead.status) && !isDue(lead) && !lead.nextFollowUpOn)
    .sort((a, b) => String(b.lastCameAt || '').localeCompare(String(a.lastCameAt || '')));
  return { due, fresh, all: [...due, ...fresh] };
};

const why = (lead) => {
  if (isLate(lead)) return { tag: 'Late', tone: 'is-red', text: `Call was planned for ${dateText(lead.nextFollowUpOn)}` };
  if (lead.status === 'NO_ANSWER') return { tag: 'Call back', tone: 'is-blue', text: 'The last call was not received' };
  if (isDue(lead)) return { tag: 'Call back', tone: 'is-blue', text: 'Call is planned for today' };
  const from = lead.visits?.[0]?.what;
  return { tag: 'New', tone: 'is-amber', text: `${cameToday(lead) ? 'Came today' : `Came on ${dateText(lead.lastCameAt)}`}${from ? `, ${from}` : ''}` };
};

const CallRow = ({ lead, message, onWhatsApp }) => {
  const { tag, tone, text } = why(lead);
  return (
    <li>
      <span className="td-face" aria-hidden="true">{initials(lead)}</span>
      <div className="td-who">
        <b>{title(lead)}</b>
        <small>{text}</small>
        {lead.notes && <small className="td-note">{lead.notes}</small>}
      </div>
      <span className={`td-tag ${tone}`}>{tag}</span>
      <div className="td-do">
        <a href={`tel:+91${lead.phone}`} aria-label={`Call ${title(lead)}`}><PhoneIcon /><span>Call</span></a>
        {lead.noWhatsApp ? <em>Not on WhatsApp</em> : <a className="is-wa" href={waLink(lead, message)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${title(lead)}`} onClick={() => onWhatsApp(lead)}><WhatsAppIcon /><span>WhatsApp</span></a>}
      </div>
    </li>
  );
};

const Card = ({ heading, link, to, children }) => (
  <section className="td-card">
    <header><h3>{heading}</h3>{to && <Link to={to}>{link}</Link>}</header>
    {children}
  </section>
);

/** Rows with a bar: every bar is compared with the biggest number. */
const Bars = ({ rows, format = count }) => {
  const most = Math.max(...rows.map((row) => number(row.value)), 1);
  return (
    <dl className="td-bars">
      {rows.map((row) => (
        <div key={row.label}>
          <dt>{row.label}</dt>
          <dd><i style={{ width: `${(number(row.value) / most) * 100}%` }} /></dd>
          <dd>{format(row.value)}</dd>
        </div>
      ))}
    </dl>
  );
};

/** The first page: whom to call, what waits for us, and the numbers of the business. */
function AdminDashboardPage({ token, canSee, canEditLeads }) {
  const showCrm = canSee('/admin/crm');
  const [overview, setOverview] = useState(null);
  const [leads, setLeads] = useState(null); // null until loaded
  const [noWhatsApp, setNoWhatsApp] = useState(new Set());
  const [banner, setBanner] = useState({ type: 'info', text: '' });
  const [leadsError, setLeadsError] = useState('');
  const [message] = useState(() => savedMessage());
  const [filter, setFilter] = useState('all');
  const loading = useRef(false);

  const load = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    await Promise.all([
      getDashboardOverview(token)
        .then((res) => { setOverview(res?.data || {}); setBanner({ type: 'info', text: '' }); })
        .catch((err) => setBanner({ type: 'error', text: err.message || 'Could not load the numbers.' })),
      showCrm && fetchCrmLeads(token)
        .then((res) => { setLeads(res?.data || []); setLeadsError(''); })
        .catch((err) => setLeadsError(err.message || 'Could not load the call list.')),
      showCrm && fetchNoWhatsApp(token).then((res) => setNoWhatsApp(new Set(res?.data || []))).catch(() => {}), // only the marks are missing then
    ]);
    loading.current = false;
  }, [token, showCrm]);

  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  // Only ad leads keep the time when WhatsApp was opened, the same as on the CRM page.
  const onWhatsApp = (lead) => {
    if (!canEditLeads || !lead.visits?.some((visit) => visit.source === 'META')) return;
    updateCrmLead(token, lead.phone, { whatsappOpened: 'true' })
      .then((res) => setLeads((old) => old.map((one) => (one.phone === lead.phone ? res.data : one))))
      .catch((err) => setBanner({ type: 'error', text: err.message || 'Could not save that WhatsApp was opened.' }));
  };

  const { accounts = {}, products = {}, leads: buyers = {}, revenue = {} } = overview || {};
  const people = callList((leads || []).map((lead) => (noWhatsApp.has(lead.phone) ? { ...lead, noWhatsApp: true } : lead)));
  const shown = people[filter];
  const heading = !showCrm || !leads ? 'Today' : `${people.all.length} ${people.all.length === 1 ? 'person' : 'people'} to call`;
  const months = (revenue.monthlyTrend || []).slice(-6).map((point) => ({ label: point.month, value: point.revenue }));
  const plans = (revenue.topPlans || []).slice(0, 4);

  return (
    <div className="td-page">
      <Banner message={banner} />
      <div className="td-head">
        <h2>{heading}</h2>
        <p>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      </div>

      {number(products.pendingReview) > 0 && canSee('/admin/products') && (
        <Link className="td-wait" to="/admin/products"><b>{count(products.pendingReview)}</b> {number(products.pendingReview) === 1 ? 'product is' : 'products are'} waiting for your check<span>Open</span></Link>
      )}

      <div className={`td-grid ${showCrm ? '' : 'is-plain'}`}>
        {showCrm && (
          <Card heading="Call list" link="Open CRM" to="/admin/crm">
            <div className="td-chips">
              {[['all', 'All'], ['due', 'Call back'], ['fresh', 'New']].map(([key, label]) => (
                <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label} {leads ? people[key].length : ''}</button>
              ))}
            </div>
            {leadsError && <p className="td-none" role="alert">{leadsError}</p>}
            {!leads && !leadsError && <p className="td-none">Loading</p>}
            {leads && !shown.length && <p className="td-none">Nobody to call in this list.</p>}
            <ul className="td-calls">{shown.slice(0, ROWS).map((lead) => <CallRow key={lead.phone} lead={lead} message={message} onWhatsApp={onWhatsApp} />)}</ul>
            {shown.length > ROWS && <Link className="td-more" to="/admin/crm">See all {shown.length} in CRM</Link>}
          </Card>
        )}

        {overview && (
          <div className="td-side">
            <Card heading="Money this month" link="Details" to={canSee('/admin/revenue/subscription') && '/admin/revenue/subscription'}>
              <p className="td-big">{rupees(revenue.thisMonthRevenue)}</p>
              <p className="td-small">{rupees(revenue.totalRevenue)} in total, {count(revenue.activeSubscriptions)} plans running</p>
              {months.length > 1 && <Bars rows={months} format={rupees} />}
            </Card>
            <Card heading="Accounts and products">
              <dl className="td-facts">
                <div><dt>Businesses</dt><dd>{count(accounts.businessProfiles)}</dd></div>
                <div><dt>Users</dt><dd>{count(accounts.individualUsers)}</dd></div>
                <div><dt>Products in the app</dt><dd>{count(products.liveOnApp)}</dd></div>
                <div><dt>Products on the website</dt><dd>{count(products.websiteLive)}</dd></div>
              </dl>
            </Card>
            <Card heading="Buyer leads" link="Open" to={canSee('/admin/inquiry/leads') && '/admin/inquiry/leads'}>
              <Bars rows={[
                { label: 'Asked by buyers', value: buyers.totalGenerated },
                { label: 'Sent to sellers', value: buyers.totalCirculated },
                { label: 'Contact opened', value: buyers.contactsUnlocked },
                { label: 'Price offers', value: buyers.quotationsSent },
                { label: 'Deals closed', value: buyers.dealsClosed },
              ]} />
            </Card>
            {plans.length > 0 && <Card heading="Plans that earned most"><Bars rows={plans.map((plan) => ({ label: plan.planName || plan.name, value: plan.revenue }))} format={rupees} /></Card>}
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminDashboardPage;
