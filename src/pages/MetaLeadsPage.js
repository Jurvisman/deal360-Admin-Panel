import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Banner, DataTable, TableRowActionMenu } from '../components';
import { fetchMetaLeads, importMetaLeads, updateMetaLead } from '../services/adminApi';
import { cleanAnswers, decodeFile, isAdReport, readLeads, shortAnswers } from './metaLeadFile';
import './Top20Leads.css';
import './MetaLeads.css';

const STATUSES = { NEW: 'New', WHATSAPP_SENT: 'WhatsApp sent', CALLED: 'Called', FOLLOW_UP: 'Follow up', DONE: 'Done', NOT_INTERESTED: 'Not interested' };
const REFRESH_MS = 60000;
const MESSAGE_KEY = 'deal360_meta_lead_message'; // kept in this browser only

const DEFAULT_MESSAGE = `નમસ્તે {name},

Deal360 માં રસ દાખવવા બદલ આભાર.

Deal360 થી તમારી દુકાનનું બિલિંગ, સ્ટોક અને ઓનલાઇન ઓર્ડર, બધું મોબાઇલમાં મેનેજ થાય છે.

અમારું લોન્ચિંગ 1 જાન્યુઆરીએ છે. એ પહેલાં Top 20 માં દુકાન રજીસ્ટર કરો અને Marketplace + MPOS 1 વર્ષ ફ્રી જીતવાની તક મેળવો.

ફ્રી રજીસ્ટ્રેશન:
https://www.thedeal360.com/top20

સૌથી વધુ વોટ મેળવનાર 20 દુકાનો જીતશે. વોટિંગ 31 ડિસેમ્બર સુધી છે.

તમારી દુકાન શેની છે અને કયા વિસ્તારમાં છે?

ટીમ Deal360`;

const savedMessage = () => {
  try {
    return localStorage.getItem(MESSAGE_KEY) || DEFAULT_MESSAGE;
  } catch {
    return DEFAULT_MESSAGE;
  }
};

const dateText = (value) => (value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const dateTimeText = (value) => (value ? new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
const today = () => new Date().toLocaleDateString('en-CA'); // yyyy-mm-dd, local time
const isLate = (lead) => !!lead.nextFollowUpOn && lead.nextFollowUpOn < today() && !['DONE', 'NOT_INTERESTED'].includes(lead.status);
const isDue = (lead) => !!lead.nextFollowUpOn && lead.nextFollowUpOn <= today() && !['DONE', 'NOT_INTERESTED'].includes(lead.status);
const cameToday = (lead) => String(lead.receivedAt || '').slice(0, 10) === today();
const title = (lead) => lead.name || lead.phone;

// The numbers on top. Each one is also a filter: the list shows exactly the leads that were counted.
const COUNTS = [
  { filter: '', label: 'Total leads', test: () => true },
  { filter: 'TODAY', label: 'Came today', test: cameToday },
  { filter: 'NOT_CALLED', label: 'Not called yet', test: (lead) => ['NEW', 'WHATSAPP_SENT'].includes(lead.status) },
  { filter: 'NO_WHATSAPP', label: 'WhatsApp not opened', test: (lead) => !lead.whatsappAt && lead.status !== 'WHATSAPP_SENT' },
  { filter: 'DUE', label: 'Follow up now', test: isDue, alert: true },
  { filter: 'DONE', label: 'Done', test: (lead) => lead.status === 'DONE', percent: true },
];
const matches = (lead, filter) => (COUNTS.find((c) => c.filter === filter)?.test(lead) ?? lead.status === filter);
const fill = (message, lead) => message.replace(/ ?\{name\}/g, lead.name ? ` ${lead.name}` : '').trim();
const waLink = (lead, message) => `https://wa.me/91${lead.phone}?text=${encodeURIComponent(fill(message, lead))}`;

const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.920v3a2 2 0 0 1-2.180 2 19.790 19.790 0 0 1-8.630-3.070 19.500 19.500 0 0 1-6-6 19.790 19.790 0 0 1-3.070-8.670A2 2 0 0 1 4.110 2h3a2 2 0 0 1 2 1.720c.127.960.361 1.903.7 2.810a2 2 0 0 1-.45 2.110L8.090 9.910a16 16 0 0 0 6 6l1.270-1.270a2 2 0 0 1 2.110-.45c.907.339 1.850.573 2.810.7A2 2 0 0 1 22 16.920Z" />
  </svg>
);

const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
    <path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.1-1.3A10 10 0 1 0 12 2Zm0 18.2a8.200 8.200 0 0 1-4.200-1.150l-.3-.18-3 .8.8-2.950-.2-.3A8.200 8.200 0 1 1 12 20.200Zm4.500-6.100c-.25-.13-1.460-.72-1.690-.8-.22-.08-.39-.13-.55.12-.16.25-.63.8-.78.970-.14.160-.29.180-.53.060a6.700 6.700 0 0 1-3.350-2.930c-.25-.43.250-.4.720-1.340.080-.16.040-.3-.02-.42l-.76-1.830c-.2-.48-.4-.41-.55-.42h-.47a.9.900 0 0 0-.65.300 2.750 2.750 0 0 0-.86 2.040c0 1.200.88 2.370 1 2.530.12.160 1.730 2.640 4.190 3.700 1.560.670 2.170.730 2.950.610.470-.07 1.460-.6 1.660-1.170.21-.58.210-1.070.150-1.170-.06-.11-.22-.17-.47-.29Z" />
  </svg>
);

const Dialog = ({ label, className, onClose, children }) => {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className={`t20l-back ${className === 't20l-box' ? 't20l-mid' : ''}`} role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`${className} t20l`} role="dialog" aria-modal="true" aria-label={label}>{children}</div>
    </div>
  );
};

/** The text that is already typed when WhatsApp opens. */
const MessageBox = ({ message, onSave, onClose }) => {
  const [text, setText] = useState(message);
  return (
    <Dialog label="WhatsApp message" className="t20l-box" onClose={onClose}>
      <h2>WhatsApp message</h2>
      <p className="ml-hint">{'{name}'} becomes the name of the lead. The message is saved on this computer.</p>
      <textarea className="ml-text" rows={14} value={text} onChange={(e) => setText(e.target.value)} aria-label="Message" />
      <div className="t20l-result-act">
        <button type="button" className="t20l-plain" onClick={() => setText(DEFAULT_MESSAGE)}>Use first message</button>
        <button type="button" className="t20l-main" disabled={!text.trim()} onClick={() => onSave(text.trim())}>Save</button>
      </div>
    </Dialog>
  );
};

/** One lead: call or WhatsApp it, then write down what happened. */
const LeadDrawer = ({ lead, message, canEdit, onSave, onWhatsApp, onClose }) => {
  const [f, setF] = useState({ status: lead.status, nextFollowUpOn: lead.nextFollowUpOn || '', assignedTo: lead.assignedTo || '', notes: lead.notes || '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const put = (key) => (e) => setF((old) => ({ ...old, [key]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await onSave(lead.id, f);
      onClose();
    } catch (e2) {
      setErr(e2.message || 'Could not save. Please try again.');
      setBusy(false);
    }
  };

  const facts = [
    ['Mobile', lead.phone],
    ['Form', lead.formName],
    ['Ad', lead.adName],
    ['Answers', cleanAnswers(lead.answers) && <span className="ml-lines">{cleanAnswers(lead.answers)}</span>],
    ['Received', dateTimeText(lead.receivedAt)],
    ['WhatsApp', lead.whatsappAt && `Opened ${dateTimeText(lead.whatsappAt)}`],
  ].filter(([, value]) => value);

  return (
    <Dialog label={title(lead)} className="t20l-drawer" onClose={onClose}>
      <header>
        <h2>{title(lead)}</h2>
        <button type="button" className="t20l-x" aria-label="Close" onClick={onClose}>✕</button>
      </header>
      <div className="t20l-act">
        <a href={`tel:+91${lead.phone}`}>Call</a>
        <a href={waLink(lead, message)} target="_blank" rel="noopener noreferrer" onClick={() => onWhatsApp(lead)}>WhatsApp</a>
      </div>
      <dl>{facts.map(([label, value]) => [<dt key={label}>{label}</dt>, <dd key={`${label}-v`}>{value}</dd>])}</dl>
      <form onSubmit={save}>
        <fieldset disabled={!canEdit || busy} style={{ border: 0, padding: 0, margin: 0 }}>
          <label>Status<select value={f.status} onChange={put('status')}>{Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Next follow-up date<input type="date" value={f.nextFollowUpOn} onChange={put('nextFollowUpOn')} /></label>
          <label>Assigned to<input value={f.assignedTo} onChange={put('assignedTo')} maxLength={120} placeholder="Who will call?" /></label>
          <label>Notes<textarea rows={4} value={f.notes} onChange={put('notes')} maxLength={4000} placeholder="What did they say?" /></label>
          {err && <p className="t20l-err" role="alert">{err}</p>}
          {canEdit && <button className="t20l-save">{busy ? 'Saving' : 'Save'}</button>}
        </fieldset>
      </form>
    </Dialog>
  );
};

/** Leads from Facebook and Instagram ads, uploaded with the file from Meta. */
function MetaLeadsPage({ token, canEdit }) {
  const [leads, setLeads] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [banner, setBanner] = useState({ type: 'info', text: '' });
  const [message, setMessage] = useState(savedMessage);
  const [editing, setEditing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [menuRow, setMenuRow] = useState(null);
  const [openId, setOpenId] = useState(null);
  const fileInput = useRef(null);

  const load = useCallback(async () => {
    try {
      setLeads((await fetchMetaLeads(token))?.data || []);
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not load the leads.' });
    } finally {
      setIsLoading(false);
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
      if (/\.xlsx?$/i.test(file.name)) throw new Error('This is an Excel file. In Meta, download the leads as CSV.');
      const text = decodeFile(await file.arrayBuffer());
      if (isAdReport(text)) throw new Error('This file is the ad report (spend and reach). It has no leads in it. Download the leads from Leads Centre in Meta Business Suite.');
      const rows = readLeads(text);
      if (!rows.some((row) => row.phone)) throw new Error('No mobile number was found in this file. Upload the CSV exactly as Meta gives it, without opening it in Excel.');
      const { added, alreadyThere, unreadable } = (await importMetaLeads(token, rows)).data;
      await load();
      const parts = [`${added} new ${added === 1 ? 'lead' : 'leads'} added.`];
      if (alreadyThere) parts.push(`${alreadyThere} already here.`);
      if (unreadable) parts.push(`${unreadable} left out: no proper Indian mobile number.`);
      setBanner({ type: 'success', text: parts.join(' ') });
    } catch (err) {
      setBanner({ type: 'error', text: err.message || 'Could not upload the file. Please try again.' });
    }
    setUploading(false);
  };

  const patch = useCallback(async (id, changes) => {
    const saved = (await updateMetaLead(token, id, changes)).data;
    setLeads((old) => old.map((lead) => (lead.id === id ? saved : lead)));
    return saved;
  }, [token]);

  const save = async (id, changes) => {
    const saved = await patch(id, changes);
    setBanner({ type: 'success', text: `${title(saved)} is updated.` });
  };

  const failed = (err) => setBanner({ type: 'error', text: err.message || 'Could not save. Please try again.' });
  const onWhatsApp = (lead) => { if (canEdit) patch(lead.id, { whatsappOpened: 'true' }).catch(failed); };
  const closeDrawer = useCallback(() => setOpenId(null), []);
  const closeEditor = useCallback(() => setEditing(false), []);

  const saveMessage = (text) => {
    setMessage(text);
    setEditing(false);
    try {
      localStorage.setItem(MESSAGE_KEY, text);
      setBanner({ type: 'success', text: 'The message is saved.' });
    } catch {
      setBanner({ type: 'error', text: 'This browser could not save the message. It works until you close the page.' });
    }
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((lead) => matches(lead, status)
      && (!q || [lead.name, lead.phone, lead.formName, lead.adName, lead.answers, lead.assignedTo, lead.notes].some((v) => (v || '').toLowerCase().includes(q))));
  }, [leads, status, query]);

  const openLead = leads.find((lead) => lead.id === openId);
  const pick = (setter) => (value) => { setter(value); setPage(0); };

  const columns = [
    { key: 'name', header: 'Name', sortable: true, render: (_, lead) => <div className="ml-name"><b>{lead.name || 'No name'}</b><small className="ml-lines">{cleanAnswers(lead.answers)}</small></div> },
    { key: 'phone', header: 'Mobile', render: (_, lead) => <a href={`tel:+91${lead.phone}`} className="bdt-phone-link" onClick={(e) => e.stopPropagation()}>{lead.phone}</a> },
    {
      key: 'whatsappAt',
      header: 'WhatsApp',
      sortable: true,
      render: (_, lead) => (
        <div className="ml-wa" onClick={(e) => e.stopPropagation()}>
          <a href={waLink(lead, message)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${title(lead)}`} title="Open WhatsApp with the message" onClick={() => onWhatsApp(lead)}><WhatsAppIcon /></a>
          <small>{lead.whatsappAt ? `Opened ${dateTimeText(lead.whatsappAt)}` : 'Not opened yet'}</small>
        </div>
      ),
    },
    { key: 'status', header: 'Status', sortable: true, render: (_, lead) => <span className={`t20l-chip ${lead.status}`}>{STATUSES[lead.status] || lead.status}</span> },
    {
      key: 'nextFollowUpOn',
      header: 'Follow-up',
      sortable: true,
      render: (_, lead) => (
        <div>
          <span className={isLate(lead) ? 't20l-late' : ''}>{lead.nextFollowUpOn ? `${dateText(lead.nextFollowUpOn)}${isLate(lead) ? ', late' : ''}` : '-'}</span>
          {lead.assignedTo && <small>{lead.assignedTo}</small>}
        </div>
      ),
    },
    { key: 'receivedAt', header: 'Received', sortable: true, render: (_, lead) => <div>{dateTimeText(lead.receivedAt) || '-'}<small>{lead.adName || lead.formName}</small></div> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (_, lead) => (
        <div className="table-actions" onClick={(e) => e.stopPropagation()}>
          <TableRowActionMenu
            rowId={lead.id}
            openRowId={menuRow}
            onToggle={setMenuRow}
            actions={[
              { label: 'Open details', onClick: () => setOpenId(lead.id) },
              ...(canEdit ? Object.entries(STATUSES).filter(([value]) => value !== lead.status).map(([value, label]) => ({ label: `Mark: ${label}`, onClick: () => save(lead.id, { status: value }).catch(failed) })) : []),
            ]}
          />
        </div>
      ),
    },
  ];

  // On a phone: who it is, what they answered, and two big buttons to reach them.
  const leadCard = (lead, actions) => (
    <div className="ml-card">
      <div className="ml-card-head">
        <div>
          <b>{lead.name || 'No name'}</b>
          <small><span className={`t20l-chip ${lead.status}`}>{STATUSES[lead.status] || lead.status}</span> {dateTimeText(lead.receivedAt)}</small>
        </div>
        {actions}
      </div>
      {shortAnswers(lead.answers) && <p>{shortAnswers(lead.answers)}</p>}
      {lead.nextFollowUpOn && <p className={isLate(lead) ? 't20l-late' : ''}>Follow-up: {dateText(lead.nextFollowUpOn)}{isLate(lead) ? ', late' : ''}{lead.assignedTo ? `, ${lead.assignedTo}` : ''}</p>}
      <div className="ml-card-reach" onClick={(e) => e.stopPropagation()}>
        <a href={`tel:+91${lead.phone}`} aria-label={`Call ${title(lead)}`}><PhoneIcon />{lead.phone}</a>
        <a className="is-wa" href={waLink(lead, message)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${title(lead)}`} onClick={() => onWhatsApp(lead)}><WhatsAppIcon />WhatsApp</a>
      </div>
      {lead.whatsappAt && <small className="ml-card-seen">WhatsApp opened {dateTimeText(lead.whatsappAt)}</small>}
    </div>
  );

  return (
    <div className="users-page t20l ml-page">
      <Banner message={banner} />
      <div className="ml-counts">
        {COUNTS.map(({ filter, label, test, alert, percent }) => {
          const count = leads.filter(test).length;
          return (
            <button type="button" key={label} className={alert && count > 0 ? 'is-alert' : ''} aria-pressed={!!filter && status === filter} onClick={() => pick(setStatus)(status === filter ? '' : filter)}>
              <span>{label}</span>
              <b>{isLoading ? '-' : count}{percent && count > 0 && <small>{Math.round((count / leads.length) * 100)}%</small>}</b>
            </button>
          );
        })}
      </div>
      <DataTable
        columns={columns}
        renderCard={leadCard}
        data={shown}
        isLoading={isLoading}
        search={query}
        onSearchChange={pick(setQuery)}
        searchPlaceholder="Search name, mobile, notes..."
        page={page}
        pageSize={pageSize}
        totalItems={shown.length}
        onPageChange={setPage}
        onPageSizeChange={pick(setPageSize)}
        onRowClick={(lead) => setOpenId(lead.id)}
        emptyTitle="No leads here"
        emptyDescription={leads.length ? 'No lead matches your search or filter.' : 'In Meta Leads Centre, download the leads as CSV. Then upload that file here.'}
        toolbarLeft={(
          <select className="t20l-select" value={status} onChange={(e) => pick(setStatus)(e.target.value)} aria-label="Filter by status">
            <option value="">All leads</option>
            <option value="NO_WHATSAPP">WhatsApp not opened yet</option>
            {Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            <option value="DUE">Follow up now (today or late)</option>
            <option value="TODAY">Came today</option>
            <option value="NOT_CALLED">Not called yet</option>
          </select>
        )}
        toolbarRight={(
          <div className="ml-tools">
            <button type="button" className="t20l-plain" onClick={() => setEditing(true)}>Edit message</button>
            {canEdit && <button type="button" className="t20l-main" disabled={uploading} onClick={() => fileInput.current.click()}>{uploading ? 'Uploading' : 'Upload CSV'}</button>}
            <input ref={fileInput} type="file" accept=".csv,.tsv,.txt,.xls,.xlsx" hidden onChange={upload} aria-label="Lead file from Meta" />
          </div>
        )}
      />
      {editing && <MessageBox message={message} onSave={saveMessage} onClose={closeEditor} />}
      {openLead && <LeadDrawer key={openLead.id} lead={openLead} message={message} canEdit={canEdit} onSave={save} onWhatsApp={onWhatsApp} onClose={closeDrawer} />}
    </div>
  );
}

export default MetaLeadsPage;
