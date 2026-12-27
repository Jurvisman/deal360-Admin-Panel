import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banner, DataTable, TableRowActionMenu } from '../components';
import { fetchCrmLeads, fetchTop20Leads, fetchTop20VoteCounts, updateCrmLead } from '../services/adminApi';
import { cleanAnswers, shortAnswers } from './metaLeadFile';
import {
  Dialog, MessageBox, PhoneIcon, STATUSES, WhatsAppIcon, dateText, dateTimeText, isDue, isLate, keepMessage, savedMessage, today, uploadMetaFile, waLink,
} from './leadParts';
import Top20LeadsPage from './Top20LeadsPage';
import './Top20Leads.css';
import './MetaLeads.css';
import './Crm.css';

const REFRESH_MS = 60000;
const SOURCES = { META: 'Meta', WEBSITE: 'Website', APP: 'App' };

const TABS = { ...SOURCES, TOP20: 'Top 20' };

const title = (lead) => lead.shopName || lead.name || lead.phone;
const subtitle = (lead) => [lead.shopName && lead.name, lead.city].filter(Boolean).join(', ');
const cameFrom = (lead, source) => !source || lead.visits.some((visit) => visit.source === source);
// A person who bought a plan gets an empty WhatsApp, not the message that sells it.
const whatsApp = (lead, message) => waLink(lead, lead.paid ? '' : message);

// The numbers on top. Each one is also a filter: the list shows exactly the people that were counted.
const COUNTS = [
  { filter: '', label: 'Total people', test: () => true },
  { filter: 'TODAY', label: 'Came today', test: (lead) => String(lead.lastCameAt || '').slice(0, 10) === today() },
  { filter: 'NOT_CALLED', label: 'Not called yet', test: (lead) => ['NEW', 'WHATSAPP_SENT'].includes(lead.status) },
  { filter: 'NO_WHATSAPP', label: 'WhatsApp not sent', test: (lead) => lead.status === 'NEW' && !lead.whatsappAt },
  { filter: 'DUE', label: 'Follow up now', test: isDue, alert: true },
  { filter: 'DONE', label: 'Done', test: (lead) => lead.status === 'DONE' },
];
const matches = (lead, filter) => (COUNTS.find((c) => c.filter === filter)?.test(lead) ?? lead.status === filter);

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

const Reach = ({ lead, message, onWhatsApp }) => (
  <div className="ml-card-reach" onClick={(e) => e.stopPropagation()}>
    <a href={`tel:+91${lead.phone}`} aria-label={`Call ${title(lead)}`}><PhoneIcon />{lead.phone}</a>
    <a className="is-wa" href={whatsApp(lead, message)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${title(lead)}`} onClick={() => onWhatsApp(lead)}><WhatsAppIcon /><span>WhatsApp</span></a>
  </div>
);

/** One person: call or WhatsApp, write down what happened, and see every form they sent. */
const PersonDrawer = ({ lead, message, canEdit, onSave, onWhatsApp, onClose }) => {
  const [f, setF] = useState({ status: lead.status, nextFollowUpOn: lead.nextFollowUpOn || '', assignedTo: lead.assignedTo || '', notes: lead.notes || '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const put = (key) => (e) => setF((old) => ({ ...old, [key]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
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
      <Reach lead={lead} message={message} onWhatsApp={onWhatsApp} />
      {lead.whatsappAt && <small className="ml-card-seen">WhatsApp opened {dateTimeText(lead.whatsappAt)}</small>}
      <form onSubmit={save} className="crm-form">
        <fieldset disabled={!canEdit || busy}>
          <label>Status<select value={f.status} onChange={put('status')}>{Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          {cameFrom(lead, 'APP') && <p className="ml-hint">This person sees the status in the app too.</p>}
          <label>Next follow-up date<input type="date" value={f.nextFollowUpOn} onChange={put('nextFollowUpOn')} /></label>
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
            <div><span className="crm-from"><i>{SOURCES[visit.source] || visit.source}</i></span><b>{visit.what}</b></div>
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
  const [isLoading, setIsLoading] = useState(true);
  const [banner, setBanner] = useState({ type: 'info', text: '' });
  const [message, setMessage] = useState(savedMessage);
  const [editing, setEditing] = useState(false);
  const [uploading, setUploading] = useState(false);
  // In the address, so a refresh stays on the same tab.
  const [params, setParams] = useSearchParams();
  const source = TABS[params.get('tab')] ? params.get('tab') : '';
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [menuRow, setMenuRow] = useState(null);
  const [openPhone, setOpenPhone] = useState(null);
  const fileInput = useRef(null);

  const load = useCallback(async () => {
    try {
      setLeads((await fetchCrmLeads(token))?.data || []);
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not load the leads.' });
    } finally {
      setIsLoading(false);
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

  const save = async (phone, changes) => {
    const saved = await patch(phone, changes);
    setBanner({ type: 'success', text: `${title(saved)} is updated.` });
  };

  const failed = (err) => setBanner({ type: 'error', text: err.message || 'Could not save. Please try again.' });
  // Only ad leads keep the time when WhatsApp was opened.
  const onWhatsApp = (lead) => { if (canEdit && cameFrom(lead, 'META')) patch(lead.phone, { whatsappOpened: 'true' }).catch(failed); };
  const closeDrawer = useCallback(() => setOpenPhone(null), []);
  const closeEditor = useCallback(() => setEditing(false), []);
  const saveMessage = (text) => {
    setMessage(text);
    setEditing(false);
    setBanner(keepMessage(text));
  };

  const people = useMemo(() => new Map(leads.map((lead) => [lead.phone, lead])), [leads]);
  const fromSource = useMemo(() => leads.filter((lead) => cameFrom(lead, source)), [leads, source]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return fromSource.filter((lead) => matches(lead, status)
      && (!q || [lead.name, lead.shopName, lead.phone, lead.city, lead.email, lead.assignedTo, lead.notes, ...lead.visits.map((v) => v.details)].some((v) => (v || '').toLowerCase().includes(q))));
  }, [fromSource, status, query]);

  const openLead = leads.find((lead) => lead.phone === openPhone);
  const pick = (setter) => (value) => { setter(value); setPage(0); };

  const followUp = (lead) => (lead.nextFollowUpOn ? `${dateText(lead.nextFollowUpOn)}${isLate(lead) ? ', late' : ''}` : '');
  const answers = (lead) => shortAnswers(lead.visits.filter((v) => v.source === 'META').map((v) => v.details).join('\n').split('\n').filter((line) => !/^(Ad|Form): /.test(line)).join('\n'));

  const columns = [
    { key: 'name', header: 'Name', sortable: true, render: (_, lead) => <div className="ml-name"><b>{title(lead)}</b><small>{subtitle(lead) || answers(lead)}</small></div> },
    { key: 'visits', header: 'Came from', render: (_, lead) => <From lead={lead} shop={shops.get(lead.phone)} /> },
    { key: 'status', header: 'Status', sortable: true, render: (_, lead) => <StatusChip lead={lead} /> },
    {
      key: 'nextFollowUpOn',
      header: 'Follow-up',
      sortable: true,
      render: (_, lead) => <div><span className={isLate(lead) ? 't20l-late' : ''}>{followUp(lead) || '-'}</span>{lead.assignedTo && <small>{lead.assignedTo}</small>}</div>,
    },
    { key: 'lastCameAt', header: 'Last came', sortable: true, render: (_, lead) => dateTimeText(lead.lastCameAt) || '-' },
    { key: 'phone', header: 'Contact', render: (_, lead) => <Reach lead={lead} message={message} onWhatsApp={onWhatsApp} /> },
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
              ...(canEdit ? Object.entries(STATUSES).filter(([value]) => value !== lead.status).map(([value, label]) => ({ label: `Mark: ${label}`, onClick: () => save(lead.phone, { status: value }).catch(failed) })) : []),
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
          <small><StatusChip lead={lead} /> {dateTimeText(lead.lastCameAt)}</small>
        </div>
        {actions}
      </div>
      <From lead={lead} shop={shops.get(lead.phone)} />
      {(lead.notes || answers(lead)) && <p className="crm-note">{lead.notes || answers(lead)}</p>}
      {lead.nextFollowUpOn && <p className={isLate(lead) ? 't20l-late' : ''}>Follow-up: {followUp(lead)}{lead.assignedTo ? `, ${lead.assignedTo}` : ''}</p>}
      <Reach lead={lead} message={message} onWhatsApp={onWhatsApp} />
      {lead.whatsappAt && <small className="ml-card-seen">WhatsApp opened {dateTimeText(lead.whatsappAt)}</small>}
    </div>
  );

  const count = (value) => (value === 'TOP20' ? shops.size : leads.filter((lead) => cameFrom(lead, value)).length);
  const tabs = (
    <div className="crm-tabs">
      {Object.entries({ '': 'All', ...TABS }).map(([value, label]) => (
        <button type="button" key={label} aria-pressed={source === value} onClick={() => { setParams(value ? { tab: value } : {}, { replace: true }); setPage(0); }}>{label}<span>{count(value)}</span></button>
      ))}
    </div>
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
      <Banner message={banner} />
      <div className="ml-counts">
        {COUNTS.map(({ filter, label, test, alert }) => {
          const count = fromSource.filter(test).length;
          return (
            <button type="button" key={label} className={alert && count > 0 ? 'is-alert' : ''} aria-pressed={!!filter && status === filter} onClick={() => pick(setStatus)(status === filter ? '' : filter)}>
              <span>{label}</span>
              <b>{isLoading ? '-' : count}</b>
            </button>
          );
        })}
      </div>
      <DataTable
        columns={columns}
        renderCard={card}
        data={shown}
        keyExtractor={(lead) => lead.phone}
        isLoading={isLoading}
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
        emptyDescription={leads.length ? 'No lead matches your search or filter.' : 'New leads from ads, the website and the app come here.'}
        toolbarLeft={(
          <select className="t20l-select" value={status} onChange={(e) => pick(setStatus)(e.target.value)} aria-label="Filter by status">
            <option value="">All leads</option>
            {Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            {COUNTS.filter((c) => c.filter && !STATUSES[c.filter]).map((c) => <option key={c.filter} value={c.filter}>{c.label}</option>)}
          </select>
        )}
        toolbarRight={(
          <div className="ml-tools">
            <button type="button" className="t20l-plain" onClick={() => setEditing(true)}>Edit message</button>
            {canUpload && <button type="button" className="t20l-main" disabled={uploading} title="Leads file from Meta" onClick={() => fileInput.current.click()}>{uploading ? 'Uploading' : 'Upload CSV'}</button>}
            <input ref={fileInput} type="file" accept=".csv,.tsv,.txt,.xls,.xlsx" hidden onChange={upload} aria-label="Lead file from Meta" />
          </div>
        )}
      />
      {editing && <MessageBox message={message} onSave={saveMessage} onClose={closeEditor} />}
      {openLead && <PersonDrawer key={openLead.phone} lead={openLead} message={message} canEdit={canEdit} onSave={save} onWhatsApp={onWhatsApp} onClose={closeDrawer} />}
    </div>
  );
}

export default CrmPage;
