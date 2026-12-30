import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banner, DataTable, TableRowActionMenu } from '../components';
import { fetchCrmLeads, fetchNoWhatsApp, fetchPopupCounts, fetchTop20Leads, fetchTop20VoteCounts, fetchUnknownLeads, setNoWhatsApp, updateCrmLead, updateUnknownLead } from '../services/adminApi';
import { cleanAnswers, shortAnswers } from './metaLeadFile';
import {
  Dialog, PhoneIcon, STATUSES, WhatsAppIcon, dateText, dateTimeText, isDue, isLate, today, tomorrow, uploadMetaFile,
} from './leadParts';
import Top20LeadsPage from './Top20LeadsPage';
import { KNOWN_SORTS, saveSort, savedSort, sortLeads, UNKNOWN_SORTS } from './crmSort';
import FollowUpFor, { hasFollowUp, isFor, REASON_ERROR, reasonMissing, reasonOf, REASONS } from './FollowUpFor';
import LeadAddForm from './LeadAddForm';
import UnknownUpload from './UnknownUpload';
import WhatsAppTemplates from './WhatsAppTemplates';
import { readUnknownLeads } from './unknownLeadFile';
import './Top20Leads.css';
import './MetaLeads.css';
import './Crm.css';

const REFRESH_MS = 60000;
const POPUP = { SEEN: 'Saw it', YES: 'Said yes', NUMBER: 'Gave number', NOT_NOW: 'Not now', NONE: 'No answer' };
// Before "yes" was counted, a number was the only sign of a yes.
const popupCount = (counts, key) => (key === 'NONE'
  ? Math.max(0, counts.SEEN - counts.NOT_NOW - Math.max(counts.YES || 0, counts.NUMBER)) : counts[key] || 0);
const SOURCES = { META: 'Meta', WEBSITE: 'Website', APP: 'App', MANUAL: 'Manual' };
const stayOpen = () => {}; // the drawer under an open WhatsApp box
const UNKNOWN = 'UNKNOWN'; // the second list: numbers from Excel, of people who do not know Deal360

const TABS = { ...SOURCES, TOP20: 'Top 20' };

const title = (lead) => lead.shopName || lead.name || lead.phone;
// The short forms of the website send the shop name as the name, and "Unknown" as the city.
const subtitle = (lead) => [lead.name !== lead.shopName && lead.shopName && lead.name, lead.city !== 'Unknown' && lead.city].filter(Boolean).join(', ');
const cameFrom = (lead, source) => !source || lead.visits.some((visit) => visit.source === source);
// A number from a list, in the same form as the other leads.
const fromList = (lead) => ({ ...lead, unknown: true, lastCameAt: lead.createdAt, visits: [{ source: 'LIST', what: lead.listName || 'Uploaded list', at: lead.createdAt, details: lead.details }] });

// The numbers on top. Each one is also a filter: the list shows exactly the people that were counted.
const COUNTS = [
  { filter: '', label: 'Total people', test: () => true },
  { filter: 'TODAY', label: 'Came today', test: (lead) => String(lead.lastCameAt || '').slice(0, 10) === today() },
  { filter: 'NOT_CALLED', label: 'Not called yet', test: (lead) => ['NEW', 'WHATSAPP_SENT'].includes(lead.status) },
  { filter: 'NO_WHATSAPP', label: 'WhatsApp not sent', test: (lead) => lead.status === 'NEW' && !lead.whatsappAt && !lead.noWhatsApp },
  { filter: 'DUE', label: 'Follow up now', test: isDue, alert: true },
  { filter: 'DONE', label: 'Done', test: (lead) => lead.status === 'DONE' },
];
const NO_WA = 'NOT_ON_WHATSAPP';
// "Call not received" can be marked again when the next call is due: it then moves to the next day.
const canCallAgain = (lead) => !lead.paid && !['DONE', 'NOT_INTERESTED'].includes(lead.status) && (lead.status !== 'NO_ANSWER' || !lead.nextFollowUpOn || isDue(lead));
// Keeps a later date that was already planned.
const nextCall = (date) => (date > today() ? date : tomorrow());
const FOR = 'FOR:'; // filter on what the follow-up is for
const matches = (lead, filter) => (filter.startsWith(FOR) ? isFor(lead, filter.slice(FOR.length)) : filter === NO_WA ? lead.noWhatsApp : COUNTS.find((c) => c.filter === filter)?.test(lead) ?? lead.status === filter);

const StatusChip = ({ lead }) => <span className={`t20l-chip ${lead.status}`}>{STATUSES[lead.status] || lead.status}</span>;

const shopLabel = ({ contest, winnerRank, votes }) => {
  if (winnerRank) return `Top 20, winner #${winnerRank}`;
  if (!contest) return 'Top 20, OTP not done';
  return contest === 'APPROVED' ? `Top 20, ${votes} ${votes === 1 ? 'vote' : 'votes'}` : 'Top 20, rejected';
};

const From = ({ lead, shop }) => (
  <span className="crm-from">
    {Object.keys(SOURCES).filter((source) => cameFrom(lead, source)).map((source) => <i key={source}>{SOURCES[source]}</i>)}
    {lead.paid && <i className="is-paid">Paid</i>}
    {shop && <i className="is-top20">{shopLabel(shop)}</i>}
  </span>
);

// iconsOnly: on the card of a phone. The number is then written in the card.
const Reach = ({ lead, onWhatsApp, iconsOnly }) => {
  const blocked = lead.unknown && lead.status === 'NOT_INTERESTED';
  return (
    <div className={`ml-card-reach ${iconsOnly ? 'is-icons' : ''}`} onClick={(e) => e.stopPropagation()}>
      <a href={`tel:+91${lead.phone}`} aria-label={`Call ${title(lead)}`}><PhoneIcon />{!iconsOnly && lead.phone}</a>
      {blocked && !iconsOnly && <em>Do not message</em>}
      {lead.noWhatsApp && !blocked && !iconsOnly && <em>Not on WhatsApp</em>}
      {!blocked && !lead.noWhatsApp && <button type="button" className="is-wa" aria-label={`WhatsApp ${title(lead)}`} onClick={() => onWhatsApp(lead)}><WhatsAppIcon />{!iconsOnly && <span>WhatsApp</span>}</button>}
    </div>
  );
};

/** When WhatsApp was opened, and one tap to mark a number that is not on WhatsApp. */
const Seen = ({ lead, onNoWhatsApp, onNoAnswer, showPhone }) => {
  if (!showPhone && !lead.whatsappAt && !lead.noWhatsApp && !onNoWhatsApp) return null;
  return (
    <div className="crm-seen" onClick={(e) => e.stopPropagation()}>
      <div>
        {showPhone && <span>{lead.phone}</span>}
        {lead.noWhatsApp ? showPhone && <b>Not on WhatsApp</b> : lead.whatsappAt && <small>WhatsApp opened {dateTimeText(lead.whatsappAt)}</small>}
      </div>
      {onNoAnswer && canCallAgain(lead) && <button type="button" onClick={() => onNoAnswer(lead)}>Not received?</button>}
      {onNoWhatsApp && <button type="button" onClick={() => onNoWhatsApp(lead)}>{lead.noWhatsApp ? 'Undo' : 'No WhatsApp?'}</button>}
    </div>
  );
};

/** One person: call or WhatsApp, write down what happened, and see every form they sent. */
// startStatus: chosen in the menu of the row, but it needs an answer before it can be saved.
const PersonDrawer = ({ lead, startStatus, canEdit, onSave, onWhatsApp, onNoWhatsApp, onClose }) => {
  const [f, setF] = useState({ status: startStatus || lead.status, nextFollowUpOn: lead.nextFollowUpOn || '', followUpFor: lead.followUpFor || '', assignedTo: lead.assignedTo || '', notes: lead.notes || '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const put = (key) => (e) => setF((old) => ({ ...old, [key]: e.target.value }));

  // Shows the date of the next call right away, so it can still be changed.
  const putStatus = ({ target: { value } }) => setF((old) => ({ ...old, status: value, ...(value === 'NO_ANSWER' && { nextFollowUpOn: nextCall(old.nextFollowUpOn) }) }));

  const save = async (e) => {
    e.preventDefault();
    if (reasonMissing(f)) {
      setErr(REASON_ERROR);
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await onSave(lead.phone, f);
      onClose();
    } catch (e2) {
      setErr(e2.message || 'Could not save. Please try again.');
      setBusy(false);
    }
  };

  return (
    <Dialog label={title(lead)} className="t20l-drawer" onClose={onClose}>
      <header>
        <div>
          <h2>{title(lead)}</h2>
          <small>{[subtitle(lead), lead.email].filter(Boolean).join(', ')}</small>
        </div>
        <button type="button" className="t20l-x" aria-label="Close" onClick={onClose}>✕</button>
      </header>
      {lead.paid && <p className="crm-paid">This person already bought a plan. Do not call to sell it again.</p>}
      <Reach lead={lead} onWhatsApp={onWhatsApp} />
      <Seen lead={lead} onNoWhatsApp={onNoWhatsApp} />
      <form onSubmit={save} className="crm-form">
        <fieldset disabled={!canEdit || busy}>
          <label>Status<select value={f.status} onChange={putStatus}>{Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          {cameFrom(lead, 'APP') && <p className="ml-hint">This person sees the status in the app too.</p>}
          <label>Next follow-up date<input type="date" value={f.nextFollowUpOn} onChange={put('nextFollowUpOn')} /></label>
          {hasFollowUp(f) && <FollowUpFor value={f.followUpFor} onChange={(value) => { setF((old) => ({ ...old, followUpFor: value })); setErr(''); }} />}
          <label>Assigned to<input value={f.assignedTo} onChange={put('assignedTo')} maxLength={120} placeholder="Who will call?" /></label>
          <label>Notes<textarea rows={4} value={f.notes} onChange={put('notes')} maxLength={4000} placeholder="What did they say?" /></label>
          {err && <p className="t20l-err" role="alert">{err}</p>}
          {canEdit && <button className="t20l-save">{busy ? 'Saving' : 'Save'}</button>}
        </fieldset>
      </form>
      <h3>Where this person came from</h3>
      <ul className="crm-visits">
        {lead.visits.map((visit) => (
          <li key={`${visit.source}-${visit.what}-${visit.at}-${visit.details}`}>
            <div><span className="crm-from"><i>{SOURCES[visit.source] || 'List'}</i></span><b>{visit.what}</b></div>
            <small>{dateTimeText(visit.at)}</small>
            <p className="ml-lines">{cleanAnswers(visit.details)}</p>
          </li>
        ))}
      </ul>
    </Dialog>
  );
};

/** Everyone who may buy Deal360, from ads, the website and the app. One mobile number is one person. */
function CrmPage({ token, canEdit, canUpload, canEditContest }) {
  const [leads, setLeads] = useState([]);
  const [shops, setShops] = useState(new Map()); // Top 20 shops by mobile number
  const [unknownLeads, setUnknownLeads] = useState(null); // null until loaded
  const [noWhatsApp, setNoWhatsAppPhones] = useState(new Set()); // mobile numbers that are not on WhatsApp
  const [popup, setPopup] = useState(null); // counts of the Diva AI popup on the website
  const [unknownError, setUnknownError] = useState('');
  const [chosenFile, setChosenFile] = useState(null); // an Excel list that was read, before it is saved
  const [isLoading, setIsLoading] = useState(true);
  const [banner, setBanner] = useState({ type: 'info', text: '' });
  const [chat, setChat] = useState(null); // the person to send a WhatsApp message to
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [uploading, setUploading] = useState(false);
  // In the address, so a refresh stays on the same tab.
  const [params, setParams] = useSearchParams();
  const unknown = params.get('tab') === UNKNOWN;
  const source = TABS[params.get('tab')] ? params.get('tab') : '';
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState(params.get('q') || '');
  const [sorts, setSorts] = useState(() => ({ known: savedSort(false), unknown: savedSort(true) }));
  const sort = unknown ? sorts.unknown : sorts.known;
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [menuRow, setMenuRow] = useState(null);
  const [openPhone, setOpenPhone] = useState(null);
  const [startStatus, setStartStatus] = useState('');
  const fileInput = useRef(null);

  // Text from the search in the top bar.
  const asked = params.get('q');
  useEffect(() => { if (asked) { setQuery(asked); setPage(0); } }, [asked]);

  const load = useCallback(async () => {
    try {
      setLeads((await fetchCrmLeads(token))?.data || []);
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not load the leads.' });
    } finally {
      setIsLoading(false);
    }
    try {
      setNoWhatsAppPhones(new Set((await fetchNoWhatsApp(token))?.data || []));
    } catch {
      // Only the "Not on WhatsApp" marks are missing then.
    }
    try {
      setPopup((await fetchPopupCounts(token))?.data || null);
    } catch {
      // Only the counts of the popup are missing then.
    }
    try {
      const [shopLeads, votes] = await Promise.all([fetchTop20Leads(token), fetchTop20VoteCounts(token)]);
      setShops(new Map((shopLeads?.data || []).filter((lead) => lead.type === 'SHOP')
        .map((lead) => [lead.phone.slice(-10), { ...lead, votes: votes?.data?.[lead.id] || 0 }])));
    } catch {
      // Only the Top 20 labels are missing then. The Top 20 tab shows its own error.
    }
  }, [token]);

  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  // This list only changes when our team changes it, so it is not loaded every minute.
  const loadUnknown = useCallback(async () => {
    try {
      setUnknownLeads(((await fetchUnknownLeads(token))?.data || []).map(fromList));
      setUnknownError('');
    } catch (err) {
      setUnknownError(err.message || 'Could not load the unknown leads.');
    }
  }, [token]);

  useEffect(() => { loadUnknown(); }, [loadUnknown]);

  const chooseList = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      setChosenFile({ listName: file.name, ...(await readUnknownLeads(file)) });
      setBanner({ type: 'info', text: '' });
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
    setUploading(false);
  };
  const closeUpload = useCallback(() => setChosenFile(null), []);
  const listSaved = async (text) => {
    await loadUnknown();
    setChosenFile(null);
    setBanner({ type: 'success', text });
  };

  const upload = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // so the same file can be chosen again
    if (!file) return;
    setUploading(true);
    try {
      const result = await uploadMetaFile(token, file);
      await load();
      setBanner({ type: 'success', text: result });
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not upload the file. Please try again.' });
    }
    setUploading(false);
  };

  const patch = useCallback(async (phone, changes) => {
    const saved = (await updateCrmLead(token, phone, changes)).data;
    setLeads((old) => old.map((lead) => (lead.phone === phone ? saved : lead)));
    return saved;
  }, [token]);

  const patchUnknown = async (phone, changes) => {
    const saved = fromList((await updateUnknownLead(token, phone, changes)).data);
    setUnknownLeads((old) => old.map((lead) => (lead.phone === phone ? saved : lead)));
    return saved;
  };

  const save = async (phone, changes) => {
    const saved = await (unknown ? patchUnknown : patch)(phone, changes);
    setBanner({ type: 'success', text: `${title(saved)} is updated.` });
  };

  const failed = (err) => setBanner({ type: 'error', text: err.message || 'Could not save. Please try again.' });
  // Only ad leads, numbers from a list and people we added keep the time when WhatsApp was opened.
  const whatsAppOpened = (lead) => { if (canEdit && (lead.unknown || cameFrom(lead, 'META') || cameFrom(lead, 'MANUAL'))) (lead.unknown ? patchUnknown : patch)(lead.phone, { whatsappOpened: 'true' }).catch(failed); };
  const markNoAnswer = async (lead) => {
    const nextFollowUpOn = nextCall(lead.nextFollowUpOn || '');
    try {
      await save(lead.phone, { status: 'NO_ANSWER', nextFollowUpOn });
      setBanner({ type: 'success', text: `${title(lead)}: call not received. Call again on ${dateText(nextFollowUpOn)}.` });
    } catch (err) {
      failed(err);
    }
  };
  // A message cannot have reached a number without WhatsApp, so "WhatsApp sent" goes back to New.
  const toggleNoWhatsApp = async (lead) => {
    const marked = !lead.noWhatsApp;
    try {
      await setNoWhatsApp(token, lead.phone, marked);
      setNoWhatsAppPhones((old) => { const next = new Set(old); next[marked ? 'add' : 'delete'](lead.phone); return next; });
      if (marked && lead.status === 'WHATSAPP_SENT') await (lead.unknown ? patchUnknown : patch)(lead.phone, { status: 'NEW' });
      setBanner({ type: 'success', text: marked ? `${title(lead)} is marked: not on WhatsApp.` : `${title(lead)} has WhatsApp again.` });
    } catch (err) {
      failed(err);
    }
  };
  const closeDrawer = useCallback(() => { setOpenPhone(null); setStartStatus(''); }, []);
  // A follow-up needs an answer first: what for?
  const mark = (lead, value) => {
    if (value === 'NO_ANSWER') markNoAnswer(lead);
    else if (reasonMissing({ ...lead, status: value })) { setStartStatus(value); setOpenPhone(lead.phone); }
    else save(lead.phone, { status: value }).catch(failed);
  };
  const closeAdd = useCallback(() => setAdding(false), []);
  // Shows the new person, also when another tab, filter or search was on.
  const showPerson = (phone, text) => {
    setAdding(false);
    setParams({}, { replace: true });
    setStatus('');
    setQuery('');
    setPage(0);
    if (text) setBanner({ type: 'success', text });
    else setOpenPhone(phone);
  };
  const added = (lead) => {
    setLeads((old) => [lead, ...old.filter((one) => one.phone !== lead.phone)]);
    loadUnknown(); // the number may have been in the Excel list
    showPerson(lead.phone, `${title(lead)} is added.`);
  };
  const closeEditor = useCallback(() => setEditing(false), []);
  const closeChat = useCallback(() => setChat(null), []);

  const people = useMemo(() => new Map(leads.map((lead) => [lead.phone, lead])), [leads]);
  const fromSource = useMemo(() => (unknown ? unknownLeads || [] : leads.filter((lead) => cameFrom(lead, source)))
    .map((lead) => (noWhatsApp.has(lead.phone) ? { ...lead, noWhatsApp: true } : lead)), [leads, source, unknown, unknownLeads, noWhatsApp]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortLeads(fromSource.filter((lead) => matches(lead, status)
      && (!q || [lead.name, lead.shopName, lead.phone, lead.city, lead.email, lead.assignedTo, lead.notes, reasonOf(lead), ...lead.visits.map((v) => v.details)].some((v) => (v || '').toLowerCase().includes(q)))), sort);
  }, [fromSource, status, query, sort]);

  const openLead = fromSource.find((lead) => lead.phone === openPhone);
  const changeSort = (value) => { setSorts((old) => ({ ...old, [unknown ? 'unknown' : 'known']: value })); saveSort(unknown, value); setPage(0); };
  const pick = (setter) => (value) => { setter(value); setPage(0); };

  const followUp = (lead) => (lead.nextFollowUpOn ? `${dateText(lead.nextFollowUpOn)}${isLate(lead) ? ', late' : ''}` : '');
  const answers = (lead) => (lead.unknown ? '' : shortAnswers(lead.visits.filter((v) => v.source === 'META').map((v) => v.details).join('\n').split('\n').filter((line) => !/^(Ad|Form): /.test(line)).join('\n')));

  const columns = [
    { key: 'name', header: 'Name', sortable: true, render: (_, lead) => <div className="ml-name"><b>{title(lead)}</b><small>{subtitle(lead) || answers(lead)}</small></div> },
    unknown
      ? { key: 'listName', header: 'List', render: (_, lead) => <span className="crm-list">{lead.listName || '-'}</span> }
      : { key: 'visits', header: 'Came from', render: (_, lead) => <From lead={lead} shop={shops.get(lead.phone)} /> },
    { key: 'status', header: 'Status', sortable: true, render: (_, lead) => <StatusChip lead={lead} /> },
    {
      key: 'nextFollowUpOn',
      header: 'Follow-up',
      sortable: true,
      render: (_, lead) => <div><span className={isLate(lead) ? 't20l-late' : ''}>{followUp(lead) || '-'}</span>{reasonOf(lead) && <small className="fu-text">{reasonOf(lead)}</small>}{lead.assignedTo && <small>{lead.assignedTo}</small>}</div>,
    },
    unknown
      ? { key: 'whatsappAt', header: 'WhatsApp opened', sortable: true, render: (_, lead) => dateTimeText(lead.whatsappAt) || '-' }
      : { key: 'lastCameAt', header: 'Last came', sortable: true, render: (_, lead) => dateTimeText(lead.lastCameAt) || '-' },
    { key: 'phone', header: 'Contact', render: (_, lead) => <Reach lead={lead} onWhatsApp={setChat} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (_, lead) => (
        <div className="table-actions" onClick={(e) => e.stopPropagation()}>
          <TableRowActionMenu
            rowId={lead.phone}
            openRowId={menuRow}
            onToggle={setMenuRow}
            actions={[
              { label: 'Open details', onClick: () => setOpenPhone(lead.phone) },
              ...(canEdit ? [{ label: lead.noWhatsApp ? 'Has WhatsApp' : 'Not on WhatsApp', onClick: () => toggleNoWhatsApp(lead) }] : []),
              ...(canEdit ? Object.entries(STATUSES).filter(([value]) => (value === 'NO_ANSWER' ? canCallAgain(lead) : value !== lead.status)).map(([value, label]) => ({ label: `Mark: ${label}`, onClick: () => mark(lead, value) })) : []),
            ]}
          />
        </div>
      ),
    },
  ];

  const card = (lead, actions) => (
    <div className="ml-card">
      <div className="ml-card-head">
        <div>
          <b>{title(lead)}</b>
          <small><StatusChip lead={lead} /> {lead.unknown ? subtitle(lead) : dateTimeText(lead.lastCameAt)}</small>
        </div>
        <Reach lead={lead} onWhatsApp={setChat} iconsOnly />
        {actions}
      </div>
      {!lead.unknown && <From lead={lead} shop={shops.get(lead.phone)} />}
      {(lead.notes || answers(lead)) && <p className="crm-note">{lead.notes || answers(lead)}</p>}
      {lead.nextFollowUpOn && <p className={isLate(lead) ? 't20l-late' : ''}>Follow-up: {followUp(lead)}{lead.assignedTo ? `, ${lead.assignedTo}` : ''}</p>}
      {reasonOf(lead) && <p className="fu-text">Follow-up for: {reasonOf(lead)}</p>}
      {lead.unknown && lead.status === 'NOT_INTERESTED' && <p className="crm-stop">Do not message</p>}
      <Seen lead={lead} onNoWhatsApp={canEdit ? toggleNoWhatsApp : undefined} onNoAnswer={canEdit ? markNoAnswer : undefined} showPhone />
    </div>
  );

  const count = (value) => (value === 'TOP20' ? shops.size : leads.filter((lead) => cameFrom(lead, value)).length);
  const go = (tab) => { setParams(tab ? { tab } : {}, { replace: true }); setPage(0); setStatus(''); setQuery(''); setOpenPhone(null); setBanner({ type: 'info', text: '' }); };
  const tabs = (
    <>
    <div className="crm-lists">
      <button type="button" aria-pressed={!unknown} onClick={() => go('')}><b>Known leads</b><span>{leads.length}</span><small>They came to Deal360</small></button>
      <button type="button" aria-pressed={unknown} onClick={() => { go(UNKNOWN); loadUnknown(); }}><b>Unknown leads</b><span>{unknownLeads ? unknownLeads.length : '-'}</span><small>Numbers from your Excel</small></button>
    </div>
    {!unknown && <div className="crm-tabs">
      {Object.entries({ '': 'All', ...TABS }).map(([value, label]) => (
        <button type="button" key={label} aria-pressed={source === value} onClick={() => { setParams(value ? { tab: value } : {}, { replace: true }); setPage(0); }}>{label}<span>{count(value)}</span></button>
      ))}
    </div>}
    </>
  );

  if (source === 'TOP20') {
    return (
      <div className="users-page ml-page">
        {tabs}
        <Top20LeadsPage token={token} canEdit={canEditContest} people={people} onPersonSave={canEdit ? patch : undefined} />
      </div>
    );
  }

  return (
    <div className="users-page t20l ml-page">
      {tabs}
      <Banner message={unknown && unknownError ? { type: 'error', text: unknownError } : banner} />
      {source === 'WEBSITE' && popup && (
        <dl className="crm-popup" aria-label="Diva AI popup on the website">
          <div><dt>Diva popup</dt><dd>Until now</dd><dd>Today</dd></div>
          {Object.entries(POPUP).map(([key, label]) => <div key={key}><dt>{label}</dt><dd><b>{popupCount(popup.total, key)}</b></dd><dd>{popupCount(popup.today, key)}</dd></div>)}
        </dl>
      )}
      <div className="ml-counts">
        {COUNTS.map(({ filter, label, test, alert }) => {
          const count = fromSource.filter(test).length;
          return (
            <button type="button" key={label} className={alert && count > 0 ? 'is-alert' : ''} aria-pressed={!!filter && status === filter} onClick={() => pick(setStatus)(status === filter ? '' : filter)}>
              <span>{unknown && filter === 'TODAY' ? 'Added today' : label}</span>
              <b>{(unknown ? !unknownLeads && !unknownError : isLoading) ? '-' : count}</b>
            </button>
          );
        })}
      </div>
      <DataTable
        columns={columns}
        renderCard={card}
        data={shown}
        keyExtractor={(lead) => lead.phone}
        isLoading={unknown ? !unknownLeads && !unknownError : isLoading}
        sort={{ value: sort, options: unknown ? UNKNOWN_SORTS : KNOWN_SORTS, onChange: changeSort }}
        search={query}
        onSearchChange={pick(setQuery)}
        searchPlaceholder="Search name, mobile, city, notes"
        page={page}
        pageSize={pageSize}
        totalItems={shown.length}
        onPageChange={setPage}
        onPageSizeChange={pick(setPageSize)}
        onRowClick={(lead) => setOpenPhone(lead.phone)}
        emptyTitle="No leads here"
        emptyDescription={fromSource.length ? 'No lead matches your search or filter.' : unknown ? 'Upload an Excel or CSV file that has mobile numbers.' : 'New leads from ads, the website and the app come here.'}
        toolbarLeft={(
          <select className="t20l-select" value={status} onChange={(e) => pick(setStatus)(e.target.value)} aria-label="Filter by status">
            <option value="">All leads</option>
            {Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            {COUNTS.filter((c) => c.filter && !STATUSES[c.filter]).map((c) => <option key={c.filter} value={c.filter}>{c.label}</option>)}
            <option value={NO_WA}>Not on WhatsApp</option>
            <optgroup label="Follow-up for">{REASONS.map((reason) => <option key={reason} value={FOR + reason}>{reason}</option>)}</optgroup>
          </select>
        )}
        toolbarRight={(
          <div className="ml-tools">
            <button type="button" className="t20l-plain" onClick={() => setEditing(true)}>Messages</button>
            {canUpload && !unknown && <button type="button" className="t20l-plain" disabled={uploading} title="Leads file from Meta" onClick={() => fileInput.current.click()}>{uploading ? 'Uploading' : 'Upload CSV'}</button>}
            <input ref={fileInput} type="file" accept=".csv,.tsv,.txt,.xls,.xlsx" hidden onChange={upload} aria-label="Lead file from Meta" />
            {canEdit && !unknown && <button type="button" className="t20l-main crm-add-open" onClick={() => setAdding(true)}>+ Add lead</button>}
            {canEdit && unknown && (
              <label className={`t20l-main crm-file ${uploading ? 'is-busy' : ''}`}>{uploading ? 'Reading' : 'Upload Excel'}
                <input type="file" accept=".xlsx,.xls,.csv,.txt" disabled={uploading} onChange={chooseList} />
              </label>
            )}
          </div>
        )}
      />
      {adding && <LeadAddForm token={token} people={people} onAdded={added} onOpen={showPerson} onClose={closeAdd} />}
      {editing && <WhatsAppTemplates unknown={unknown} onClose={closeEditor} />}
      {chosenFile && <UnknownUpload token={token} file={chosenFile} onDone={listSaved} onClose={closeUpload} />}
      {openLead && <PersonDrawer key={openLead.phone} lead={openLead} startStatus={startStatus} canEdit={canEdit} onSave={save} onWhatsApp={setChat} onNoWhatsApp={canEdit ? toggleNoWhatsApp : undefined} onClose={chat ? stayOpen : closeDrawer} />}
      {chat && <WhatsAppTemplates key={chat.phone} lead={chat} unknown={unknown} onOpened={() => whatsAppOpened(chat)} onClose={closeChat} />}
    </div>
  );
}

export default CrmPage;
