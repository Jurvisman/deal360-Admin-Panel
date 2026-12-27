import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Banner, DataTable, TableRowActionMenu } from '../components';
import { fetchMetaLeads, updateMetaLead } from '../services/adminApi';
import { cleanAnswers, shortAnswers } from './metaLeadFile';
import {
  Dialog, MessageBox, PhoneIcon, STATUSES, WhatsAppIcon, dateText, dateTimeText, isDue, isLate, keepMessage, savedMessage, today, uploadMetaFile, waLink,
} from './leadParts';
import './Top20Leads.css';
import './MetaLeads.css';
import './Crm.css';

const REFRESH_MS = 60000;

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
      const result = await uploadMetaFile(token, file);
      await load();
      setBanner({ type: 'success', text: result });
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
    setBanner(keepMessage(text));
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
