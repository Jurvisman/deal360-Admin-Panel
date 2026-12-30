import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../components';
import { fetchCrmLeads, fetchNoWhatsApp, fetchToday, fetchTodayNumbers, getDashboardOverview, saveMerchantCall, undoMerchantCall, updateCrmLead } from '../services/adminApi';
import { PhoneIcon, STATUSES, WhatsAppIcon, dateText, isDue, isLate, today, tomorrow, waLink } from './leadParts';
import { reasonOf } from './FollowUpFor';
import WhatsAppTemplates from './WhatsAppTemplates';
import { Bars, Columns, Donut, PIE, count, rupees, useSeen } from './TodayCharts';
import TodayOverview from './TodayOverview';
import './Today.css';

const REFRESH_MS = 60000;
const ROWS = 6;

const number = (value) => Number(value) || 0;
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

// Merchants, by the reason to call. The backend gives each merchant only the most important one.
const REASONS = {
  PAYMENT: { chip: 'Payment not done', tone: 'is-red', say: 'તમારું Deal360 પ્લાનનું પેમેન્ટ પૂરું થયું નથી. પેમેન્ટમાં કોઈ મુશ્કેલી આવી હોય તો અહીં જણાવો, અમે મદદ કરીશું.' },
  PLAN: { chip: 'Plan ending', tone: 'is-violet', say: 'તમારા Deal360 પ્લાન વિશે યાદ અપાવવા આ મેસેજ કર્યો છે. પ્લાન ચાલુ રાખવા એપમાંથી રિન્યૂ કરી શકો છો. મદદ જોઈએ તો અહીં જણાવો.' },
  KYC: { chip: 'KYC stuck', tone: 'is-amber', say: 'Deal360 માં તમારું KYC હજુ પૂરું થયું નથી. તેમાં મદદ જોઈએ તો અહીં જણાવો, અમે ફોન પર સાથે રહીને પૂરું કરાવી આપીશું.' },
  PRODUCT: { chip: 'No product', tone: 'is-amber', say: 'તમારું Deal360 KYC મંજૂર થઈ ગયું છે. હવે તમારી પહેલી પ્રોડક્ટ ઉમેરો, જેથી ગ્રાહકો તેને જોઈ શકે. મદદ જોઈએ તો અહીં જણાવો.' },
  QUIET: { chip: 'Went quiet', tone: 'is-grey', say: 'તમે થોડા દિવસથી Deal360 એપ ખોલી નથી. એપ વાપરવામાં કોઈ મુશ્કેલી હોય તો અહીં જણાવો, અમે મદદ કરીશું.' },
};
const CHIPS = [['PAYMENT', REASONS.PAYMENT.chip], ['due', 'Call back'], ...['PLAN', 'KYC', 'PRODUCT', 'QUIET'].map((kind) => [kind, REASONS[kind].chip]), ['fresh', 'New leads']];
const merchantMessage = ({ kind }) => `નમસ્તે {name},\n\n${REASONS[kind].say}\n\nટીમ Deal360`;

/** Merchants and leads in one list. Who is already a merchant is not called as a lead too. */
export const workList = (merchants, leads) => {
  const known = new Set(merchants.map((merchant) => merchant.phone));
  const { due, fresh } = callList(leads.filter((lead) => !known.has(lead.phone)));
  const groups = { due, fresh };
  Object.keys(REASONS).forEach((kind) => { groups[kind] = merchants.filter((merchant) => merchant.kind === kind); });
  return { ...groups, all: CHIPS.flatMap(([key]) => groups[key]) };
};

const SOURCES = [['META', 'Meta ads', '#5B34E6'], ['WEBSITE', 'Website', '#0E9F6E'], ['APP', 'App', '#E08A00'], ['MANUAL', 'Added by us', '#2F80C2']];

/** How many people came for the first time on each of the last days, by where they came from. */
export const newPeople = (leads, days = 14) => {
  const points = Array.from({ length: days }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (days - 1 - index));
    return { key: date.toLocaleDateString('en-CA'), label: date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), full: date.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' }), values: SOURCES.map(() => 0) };
  });
  const byDay = new Map(points.map((point) => [point.key, point]));
  leads.forEach((lead) => {
    const first = (lead.visits || []).filter((visit) => visit.at && visit.source !== 'LIST').sort((a, b) => a.at.localeCompare(b.at))[0];
    const point = first && byDay.get(first.at.slice(0, 10));
    const source = SOURCES.findIndex(([key]) => key === first?.source);
    if (point && source >= 0) point.values[source] += 1;
  });
  return points;
};

const CallRow = ({ person, onWhatsApp, onCall }) => {
  const { tag, tone, text } = person.kind ? { tag: REASONS[person.kind].chip, tone: REASONS[person.kind].tone, text: person.text } : why(person);
  // A lead that we already talked to needs a new status or date, so that is done in the CRM.
  const canFinish = person.kind || ['NEW', 'WHATSAPP_SENT', 'NO_ANSWER'].includes(person.status);
  return (
    <li>
      <span className="td-face" aria-hidden="true">{initials(person)}</span>
      <div className="td-who">
        <Link to={person.kind ? `/admin/businesses/${person.userId}` : `/admin/crm?q=${person.phone}`}>{title(person)}</Link>
        <small>{text}</small>
        {!person.kind && reasonOf(person) && <small>Follow-up for: {reasonOf(person)}</small>}
        {person.notes && <small className="td-note">{person.notes}</small>}
        {onCall && (
          <div className="td-after">
            {canFinish && <button type="button" onClick={() => onCall(person, true)}>Called</button>}
            <button type="button" onClick={() => onCall(person, false)}>Not received</button>
          </div>
        )}
      </div>
      <span className={`td-tag ${tone}`}>{tag}</span>
      <div className="td-do">
        <a href={`tel:+91${person.phone}`} aria-label={`Call ${title(person)}`}><PhoneIcon /><span>Call</span></a>
        {person.noWhatsApp && <em>Not on WhatsApp</em>}
        {!person.noWhatsApp && person.kind && <a className="is-wa" href={waLink(person, merchantMessage(person))} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${title(person)}`}><WhatsAppIcon /><span>WhatsApp</span></a>}
        {!person.noWhatsApp && !person.kind && <button type="button" className="is-wa" aria-label={`WhatsApp ${title(person)}`} onClick={() => onWhatsApp(person)}><WhatsAppIcon /><span>WhatsApp</span></button>}
      </div>
    </li>
  );
};

const Card = ({ heading, note, link, to, className = '', children }) => {
  const [ref, seen] = useSeen();
  return (
    <section ref={ref} className={`td-card ${seen ? 'is-seen' : ''} ${className}`}>
      <header><h3>{heading}</h3>{note && <small>{note}</small>}{to && <Link to={to}>{link}</Link>}</header>
      {children}
    </section>
  );
};

// Good, needs care, bad, still open: the same colours in every pie chart that shows a status.
const STATUS_COLORS = [PIE[1], PIE[2], PIE[3], PIE[0]];
const PLANS = 4; // the other plans are together in one slice
const statusSlices = (parts) => parts?.map((part, index) => ({ ...part, color: STATUS_COLORS[index] }));
export const planSlices = (parts = []) => {
  const rest = parts.slice(PLANS).reduce((sum, part) => sum + number(part.value), 0);
  return [...parts.slice(0, PLANS), ...(rest ? [{ name: 'Other plans', value: rest }] : [])].map((part, index) => ({ ...part, color: PIE[index] }));
};

const firstVisit = (lead) => (lead.visits || []).filter((visit) => visit.at && visit.source !== 'LIST').sort((a, b) => a.at.localeCompare(b.at))[0];
/** People by where they came from first: the source for the pie chart, and the exact place for the bars. */
export const leadSources = (leads) => {
  const places = {};
  leads.forEach((lead) => { const place = firstVisit(lead)?.what; if (place) places[place] = (places[place] || 0) + 1; });
  return {
    sources: SOURCES.map(([key, name, color]) => ({ name, color, value: leads.filter((lead) => firstVisit(lead)?.source === key).length })),
    places: Object.entries(places).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 7),
  };
};

/** The first page: whom to call, what waits for us, and the numbers of the business. */
function AdminDashboardPage({ token, canSee, canEditLeads, canCallMerchants }) {
  const showCrm = canSee('/admin/crm');
  const [overview, setOverview] = useState(null);
  const [leads, setLeads] = useState(null); // null until loaded
  const [work, setWork] = useState(null); // merchants to call, null until loaded
  const [numbers, setNumbers] = useState(null);
  const [numbersError, setNumbersError] = useState('');
  const [workError, setWorkError] = useState('');
  const [last, setLast] = useState(null); // the last saved call, for Undo
  const [rows, setRows] = useState(ROWS);
  const [noWhatsApp, setNoWhatsApp] = useState(new Set());
  const [banner, setBanner] = useState({ type: 'info', text: '' });
  const [leadsError, setLeadsError] = useState('');
  const [chat, setChat] = useState(null); // the lead to send a WhatsApp message to
  const closeChat = useCallback(() => setChat(null), []);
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
      canCallMerchants && fetchToday(token)
        .then((res) => { setWork(res?.data || { merchants: [] }); setWorkError(''); })
        .catch(() => setWorkError('Could not load the merchants to call.')),
      canCallMerchants && fetchTodayNumbers(token)
        .then((res) => { setNumbers(res?.data || null); setNumbersError(''); })
        .catch(() => setNumbersError('Could not load the numbers of this month.')),
      showCrm && fetchNoWhatsApp(token).then((res) => setNoWhatsApp(new Set(res?.data || []))).catch(() => {}), // only the marks are missing then
    ]);
    loading.current = false;
  }, [token, showCrm, canCallMerchants]);

  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  // Only ad leads keep the time when WhatsApp was opened, the same as on the CRM page.
  const whatsAppOpened = (lead) => {
    if (!canEditLeads || !lead.visits?.some((visit) => visit.source === 'META')) return;
    updateCrmLead(token, lead.phone, { whatsappOpened: 'true' })
      .then((res) => setLeads((old) => old.map((one) => (one.phone === lead.phone ? res.data : one))))
      .catch((err) => setBanner({ type: 'error', text: err.message || 'Could not save that WhatsApp was opened.' }));
  };

  const saveLead = (lead, changes) => updateCrmLead(token, lead.phone, changes)
    .then((res) => setLeads((old) => old.map((one) => (one.phone === lead.phone ? res.data : one))));

  // A merchant is hidden by the backend: 3 days after a talk, 1 day when the call was not received.
  const onCall = async (person, received) => {
    const back = received ? '' : ' Comes back tomorrow.';
    try {
      if (person.kind) {
        await saveMerchantCall(token, person.userId, received);
        setWork((old) => ({ ...old, calledToday: number(old.calledToday) + 1, merchants: old.merchants.filter((one) => one.userId !== person.userId) }));
      } else {
        await saveLead(person, received ? { status: 'CALLED', nextFollowUpOn: '' } : { status: 'NO_ANSWER', nextFollowUpOn: tomorrow() });
      }
      setLast({ person, text: `${title(person)}: ${received ? `called.${person.kind ? ' Comes back in 3 days if it is not solved.' : ' Open the CRM to plan the next call.'}` : `call not received.${back}`}` });
      setBanner({ type: 'info', text: '' });
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not save the call.' });
    }
  };
  const undo = async () => {
    const { person } = last;
    try {
      if (person.kind) {
        await undoMerchantCall(token, person.userId);
        setWork((old) => ({ ...old, calledToday: Math.max(number(old.calledToday) - 1, 0), merchants: [person, ...old.merchants] }));
      } else {
        await saveLead(person, { status: person.status, nextFollowUpOn: person.nextFollowUpOn || '' });
      }
      setLast(null);
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not undo.' });
    }
  };

  const { accounts = {}, products = {}, leads: buyers = {}, revenue = {} } = overview || {};
  const mark = (person) => (noWhatsApp.has(person.phone) ? { ...person, noWhatsApp: true } : person);
  const people = workList((work?.merchants || []).map(mark), (leads || []).map(mark));
  const shown = people[filter];
  const showCalls = showCrm || canCallMerchants;
  const loaded = (!showCrm || leads || leadsError) && (!canCallMerchants || work || workError);
  const came = leads?.length > 0 ? leadSources(leads) : null;
  const pies = [
    came && ['Where leads came from', came.sources, 'leads', '/admin/crm'],
    ['Running plans', planSlices(numbers?.plans), 'plans', '/admin/revenue/subscription'],
    ['KYC of businesses', statusSlices(numbers?.kyc), 'businesses', '/admin/businesses'],
    ['Products', statusSlices(numbers?.products), 'products', '/admin/products'],
    ['Services', statusSlices(numbers?.services), 'services', '/admin/services'],
    ['Orders, last 30 days', statusSlices(numbers?.orders), 'orders'],
  ].filter((pie) => pie && pie[1]?.length > 0);
  const trend = (revenue.monthlyTrend || []).slice(-6);
  const plans = (revenue.topPlans || []).filter((plan) => number(plan.activeCount) > 0);
  const steps = work?.steps;
  const newcomers = leads && newPeople(leads);
  const fromSource = (index) => newcomers.reduce((sum, point) => sum + point.values[index], 0);
  const waiting = [
    [work?.kycToCheck, 'KYC to check', '/admin/businesses?show=check'],
    [products.pendingReview, number(products.pendingReview) === 1 ? 'product to check' : 'products to check', '/admin/products'],
  ].filter(([value, , path]) => number(value) > 0 && canSee(path.split('?')[0]));

  return (
    <div className="td-page">
      <Banner message={banner} />
      {chat && <WhatsAppTemplates key={chat.phone} lead={chat} onOpened={() => whatsAppOpened(chat)} onClose={closeChat} />}
      <div className="td-head">
        <h2>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
        {showCalls && loaded && <button type="button" onClick={() => document.querySelector('.td-grid').scrollIntoView({ behavior: 'smooth' })}><b>{people.all.length}</b> to call</button>}
        {waiting.map(([value, text, path]) => <Link key={path} to={path}><b>{count(value)}</b> {text}</Link>)}
        {canCallMerchants && canSee('/admin/businesses') && <Link className="td-add" to="/admin/businesses/create">Add business</Link>}
      </div>

      {numbersError && <p className="td-none" role="alert">{numbersError}</p>}
      {numbers && <TodayOverview numbers={numbers} leads={leads} />}

      {(numbers || numbersError || !canCallMerchants) && pies.length > 0 && (
        <div className="td-pies">
          {pies.map(([name, slices, unit, path]) => (
            <Card key={name} heading={name} link="Open" to={path && canSee(path) && path}><Donut title={name} slices={slices} unit={unit} /></Card>
          ))}
        </div>
      )}

      <div className={`td-grid ${showCalls ? '' : 'is-plain'}`}>
        {showCalls && (
          <Card heading="Call list" note={number(work?.calledToday) > 0 && `${count(work.calledToday)} called today`} link="Open CRM" to={showCrm && '/admin/crm'}>
            <div className="td-chips">
              {[['all', 'All'], ...CHIPS].filter(([key]) => key === 'all' || key === filter || people[key].length > 0).map(([key, label]) => (
                <button key={key} type="button" aria-pressed={filter === key} onClick={() => { setFilter(key); setRows(ROWS); }}>{label} {loaded ? people[key].length : ''}</button>
              ))}
            </div>
            {last && <p className="td-last" role="status">{last.text}<button type="button" onClick={undo}>Undo</button></p>}
            {[leadsError, workError].filter(Boolean).map((text) => <p key={text} className="td-none" role="alert">{text}</p>)}
            {!loaded && <p className="td-none">Loading</p>}
            {loaded && !shown.length && <p className="td-none">Nobody to call in this list.</p>}
            <ul className="td-calls">
              {shown.slice(0, rows).map((person) => <CallRow key={person.phone || person.userId} person={person} onWhatsApp={setChat} onCall={person.kind || canEditLeads ? onCall : undefined} />)}
            </ul>
            {shown.length > rows && <button type="button" className="td-more" onClick={() => setRows(rows + 20)}>Show more ({shown.length - rows} left)</button>}
          </Card>
        )}

        <div className="td-side">
          {steps && (
            <Card heading="From sign-up to paying" note="Last 30 days">
              <Bars rows={[
                { label: 'Signed up', value: steps.signedUp },
                { label: 'KYC done', value: steps.kycDone },
                { label: 'Product added', value: steps.productAdded },
                { label: 'Plan bought', value: steps.planBought },
                { label: 'First order', value: steps.firstOrder },
              ]} />
            </Card>
          )}
          {overview && (
            <Card heading="Money by month" link="Details" to={canSee('/admin/revenue/subscription') && '/admin/revenue/subscription'}>
              <p className="td-small">{rupees(revenue.totalRevenue)} in total, {count(revenue.activeSubscriptions)} plans running.</p>
              {trend.length > 1 && <Columns title="Money by month" caps format={rupees} parts={[{ name: 'Received', color: SOURCES[0][2] }]} points={trend.map((point) => ({ label: point.month, full: point.month, values: [point.revenue] }))} />}
            </Card>
          )}
          {newcomers && (
            <Card heading="New people" note="Last 14 days">
              <ul className="td-legend">
                {SOURCES.map(([key, name, color], index) => <li key={key}><i style={{ background: color }} />{name}<b>{count(fromSource(index))}</b></li>)}
              </ul>
              <Columns title="New people by day" parts={SOURCES.map(([, name, color]) => ({ name, color }))} points={newcomers} everyLabel={4} />
            </Card>
          )}
        </div>
      </div>

      <div className="td-graphs">
        {came?.places.length > 0 && <Card heading="Leads by form and page"><Bars rows={came.places} /></Card>}
        {leads?.length > 0 && (
          <Card heading="Leads by status" link="Open CRM" to="/admin/crm">
            <Bars rows={Object.entries(STATUSES).map(([status, label]) => ({ label, value: leads.filter((lead) => lead.status === status).length }))} />
          </Card>
        )}
        {[
          ['Businesses by city', numbers?.cities, 'Most'],
          ['Products by category', numbers?.categories, 'Live'],
          ['Opened the app', numbers?.openedApp, 'People'],
        ].filter(([, parts]) => parts?.length > 0).map(([name, parts, note]) => (
          <Card key={name} heading={name} note={note}>
            <Bars rows={parts.map((part) => ({ label: part.name, value: part.value }))} />
          </Card>
        ))}
        {overview && (
          <>
            {!numbers && plans.length > 0 && <Card heading="People on each plan"><Bars rows={plans.map((plan) => ({ label: plan.planName, value: plan.activeCount }))} /></Card>}
            <Card heading="Buyer leads" link="Open" to={canSee('/admin/inquiry/leads') && '/admin/inquiry/leads'}>
              <Bars rows={[
                { label: 'Asked by buyers', value: buyers.totalGenerated },
                { label: 'Sent to sellers', value: buyers.totalCirculated },
                { label: 'Contact opened', value: buyers.contactsUnlocked },
                { label: 'Price offers', value: buyers.quotationsSent },
                { label: 'Deals closed', value: buyers.dealsClosed },
              ]} />
            </Card>
            {!numbers && <Card heading="Accounts and products">
              <dl className="td-facts">
                <div><dt>Businesses</dt><dd>{count(accounts.businessProfiles)}</dd></div>
                <div><dt>Users</dt><dd>{count(accounts.individualUsers)}</dd></div>
                <div><dt>Products in the app</dt><dd>{count(products.liveOnApp)}</dd></div>
                <div><dt>Products on the website</dt><dd>{count(products.websiteLive)}</dd></div>
              </dl>
            </Card>}
          </>
        )}
      </div>
    </div>
  );
}

export default AdminDashboardPage;
