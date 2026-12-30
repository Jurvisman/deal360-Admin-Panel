import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banner, DataTable, TableRowActionMenu } from '../components';
import { API_ORIGIN } from '../config/runtime';
import {
  announceTop20Winners,
  fetchTop20Contest,
  fetchTop20Leads,
  fetchTop20VoteCounts,
  fetchTop20Votes,
  hideTop20Winners,
  setTop20VoteCounted,
  updateTop20Lead,
} from '../services/adminApi';
import FollowUpFor, { hasFollowUp, REASON_ERROR, reasonMissing, reasonOf } from './FollowUpFor';
import { PhoneIcon, STATUSES, whatsAppUrl } from './leadParts';
import { WhatsAppBox, WhatsAppCell, guideWaits, shopLink, thanksWaits } from './Top20WhatsApp';
import './Top20Leads.css';
import './MetaLeads.css';
import './Crm.css';

const TABS = { '': 'All leads', DEMO: 'Demo requests', SHOP: 'Shop registrations', ERP: 'ERP interest', GIFT: 'Gift box' };
const TYPES = { DEMO: 'Demo request', SHOP: 'Shop registration', ERP: 'ERP interest', GIFT: 'Gift box' };
const SHOP_TYPES = ['Kirana', 'Medical', 'Bakery', 'Fashion', 'Mobile', 'Hardware', 'Electronics', 'Restaurant', 'Stationery', 'Other']; // same list as the website
const REFRESH_MS = 60000;

const photoSrc = (url) => (url && url.startsWith('/') ? `${API_ORIGIN}${url}` : url);
const dayText = (value) => (value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '');
const timeText = (value) => (value ? new Date(value).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '');
const dateTimeText = (value) => (value ? new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
const today = () => new Date().toLocaleDateString('en-CA'); // yyyy-mm-dd, local time
const isLate = (lead) => !!lead.nextFollowUpOn && lead.nextFollowUpOn < today() && !['DONE', 'NOT_INTERESTED'].includes(lead.status);
const title = (lead) => lead.shopName || lead.name || lead.phone;
const giftText = (lead) => `${lead.giftDiscount}% off, ${lead.name ? 'claimed' : 'opened, not claimed yet'}`;
const about = (lead) => {
  if (lead.type === 'SHOP') return [lead.shopType, lead.area].filter(Boolean).join(', ');
  if (lead.type === 'DEMO') return lead.phoneVerified ? 'Wants a demo call' : 'Wants a demo call, OTP not done';
  return lead.type === 'GIFT' ? giftText(lead) : 'Wants the ERP';
};

const votesText = (count) => `${count} ${count === 1 ? 'vote' : 'votes'}`;
const isWaiting = (lead) => lead.type === 'SHOP' && !lead.contest; // registered, but stopped before the OTP
const photoWaits = (lead) => lead.contest === 'APPROVED' && !!lead.photoUrl && !lead.photoOk;
// Filters next to the statuses.
const FILTERS = {
  WAITING: { label: 'Shops to check', test: (lead) => isWaiting(lead) || photoWaits(lead) },
  NO_OTP: { label: 'OTP not done', test: isWaiting },
  PHOTO: { label: 'Photo to check', test: photoWaits },
  NO_THANKS: { label: 'Thank you not sent', test: thanksWaits },
  NO_GUIDE: { label: 'Vote guide not sent', test: guideWaits },
  WINNER: { label: 'Winners', test: (lead) => !!lead.winnerRank },
  LATE: { label: 'Follow-up is late', test: isLate },
};

const ContestChip = ({ lead }) => {
  if (lead.type !== 'SHOP') return '-';
  if (lead.winnerRank) return <span className="t20l-chip WINNER">Winner #{lead.winnerRank}</span>;
  if (isWaiting(lead)) return <span className="t20l-chip FOLLOW_UP">OTP not done</span>;
  if (photoWaits(lead)) return <span className="t20l-chip FOLLOW_UP">Check photo</span>;
  return lead.contest === 'APPROVED' ? <span className="t20l-chip DONE">On website</span> : <span className="t20l-chip NOT_INTERESTED">Rejected</span>;
};

const StatusChip = ({ status }) => <span className={`t20l-chip ${status}`}>{STATUSES[status] || status}</span>;

/** The votes of one shop, newest first, with a way to take out fake ones. */
const Votes = ({ token, leadId, canEdit, onChanged }) => {
  const [votes, setVotes] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    let live = true;
    fetchTop20Votes(token, leadId)
      .then((res) => { if (live) setVotes(res?.data || []); })
      .catch((e) => { if (live) setErr(e.message || 'Could not load the votes.'); });
    return () => { live = false; };
  }, [token, leadId]);

  const toggle = async (vote) => {
    setErr('');
    try {
      const saved = (await setTop20VoteCounted(token, vote.id, !vote.counted)).data;
      setVotes((old) => old.map((v) => (v.id === vote.id ? saved : v)));
      onChanged();
    } catch (e) {
      setErr(e.message || 'Could not save. Please try again.');
    }
  };

  const perNetwork = (votes || []).reduce((all, v) => ({ ...all, [v.ip]: (all[v.ip] || 0) + 1 }), {});
  return (
    <div className="t20l-votes">
      <h3>Votes {votes && <span>{votes.filter((v) => v.counted).length}</span>}</h3>
      {err && <p className="t20l-err" role="alert">{err}</p>}
      {votes && !votes.length && <p>No votes yet.</p>}
      <ul>
        {(votes || []).map((vote) => (
          <li key={vote.id} className={vote.counted ? '' : 'off'}>
            <div><b>{vote.phone}</b><small>{dateTimeText(vote.createdAt)}{vote.ip && perNetwork[vote.ip] > 2 ? `, ${perNetwork[vote.ip]} votes from this network` : ''}</small></div>
            {canEdit && <button type="button" onClick={() => toggle(vote)}>{vote.counted ? 'Remove' : 'Count again'}</button>}
          </li>
        ))}
      </ul>
    </div>
  );
};

/** When voting closes, and after that the list of winners with the button that shows them on the website. */
const Winners = ({ contest, canEdit, onAnnounce, onHide }) => {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const { closed, announced, winners } = contest;

  const run = async (job) => {
    setBusy(true);
    setErr('');
    try {
      await job();
      setOpen(false);
    } catch (e) {
      setErr(e.message || 'Could not save. Please try again.');
    }
    setBusy(false);
  };

  return (
    <div className="t20l-result">
      <div>
        <b>
          {!closed && `Voting is open until ${dateTimeText(contest.closesAt)}`}
          {closed && !announced && 'Voting is closed'}
          {announced && 'The winners are on the website'}
        </b>
        <p>
          {!closed && 'After that, you can check the votes and announce the winners here.'}
          {closed && !announced && 'Open each shop, remove fake votes, then announce the winners.'}
          {announced && 'If you remove a vote or a shop now, announce again to update the list.'}
        </p>
      </div>
      {closed && canEdit && (
        <div className="t20l-result-act">
          {announced && <button type="button" className="t20l-plain" disabled={busy} onClick={() => run(onHide)}>Hide winners</button>}
          <button type="button" className="t20l-main" disabled={busy} onClick={() => { setErr(''); setOpen(true); }}>{announced ? 'Announce again' : 'Announce winners'}</button>
        </div>
      )}
      {err && !open && <p className="t20l-err" role="alert">{err}</p>}
      {open && (
        <div className="t20l-back t20l-mid" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) setOpen(false); }}>
          <div className="t20l-box" role="dialog" aria-modal="true" aria-label="Announce winners">
            <h2>{winners.length ? `Announce ${winners.length} ${winners.length === 1 ? 'winner' : 'winners'}?` : 'No shop has a vote yet'}</h2>
            {winners.length > 0 && <p>Everyone will see this list on the website. A shop without votes does not win.</p>}
            <ol>
              {winners.map((w) => <li key={w.id}><span><b>{w.shopName}</b><small>{w.area}, {w.phone}</small></span><em>{w.votes} {w.votes === 1 ? 'vote' : 'votes'}</em></li>)}
            </ol>
            {err && <p className="t20l-err" role="alert">{err}</p>}
            <div className="t20l-result-act">
              <button type="button" className="t20l-plain" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
              {winners.length > 0 && <button type="button" className="t20l-main" disabled={busy} onClick={() => run(onAnnounce)}>Show on website</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/** One lead: call or WhatsApp it, then write down what happened. */
const LeadDrawer = ({ lead, startStatus, asksReason, token, canEdit, onSave, onVotesChanged, onWhatsApp, onClose }) => {
  const [f, setF] = useState({
    status: startStatus || lead.status,
    nextFollowUpOn: lead.nextFollowUpOn || '',
    ...(asksReason && { followUpFor: lead.followUpFor || '' }),
    assignedTo: lead.assignedTo || '',
    notes: lead.notes || '',
    ...(lead.type === 'SHOP' && { shopName: lead.shopName, shopType: lead.shopType || '', area: lead.area || '' }),
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const put = (key) => (e) => setF((old) => ({ ...old, [key]: e.target.value }));

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const save = async (e) => {
    e.preventDefault();
    if (asksReason && reasonMissing(f)) {
      setErr(REASON_ERROR);
      return;
    }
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

  // Approving also saves what was typed in the form, so a corrected name goes live corrected.
  const change = async (extra) => {
    setBusy(true);
    setErr('');
    try {
      await onSave(lead.id, { ...f, ...extra });
    } catch (e2) {
      setErr(e2.message || 'Could not save. Please try again.');
    }
    setBusy(false);
  };

  const facts = [
    ['Lead', TYPES[lead.type]],
    ['Owner', lead.name],
    ['Mobile', <>{lead.phone} {lead.phoneVerified && <span className="t20l-ok">✓ OTP checked</span>}</>],
    ['Gift', lead.giftDiscount && giftText(lead)],
    ['Gift code', lead.giftCode],
    ['Came from', lead.cameFrom],
    ['Received', dateTimeText(lead.createdAt)],
  ].filter(([, value]) => value);

  return (
    <div className="t20l-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="t20l-drawer t20l" role="dialog" aria-modal="true" aria-label={title(lead)}>
        <header>
          <h2>{title(lead)}</h2>
          <button type="button" className="t20l-x" aria-label="Close" onClick={onClose}>✕</button>
        </header>
        {lead.photoUrl && <a href={photoSrc(lead.photoUrl)} target="_blank" rel="noopener noreferrer"><img className="t20l-photo" src={photoSrc(lead.photoUrl)} alt={title(lead)} /></a>}
        <div className="t20l-act">
          <a href={`tel:+91${lead.phone}`}>Call</a>
          {lead.type === 'SHOP'
            ? <button type="button" className="t20w-open" onClick={() => onWhatsApp(lead.id)}>WhatsApp</button>
            : <a href={whatsAppUrl(lead.phone)} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
        </div>
        <dl>{facts.map(([label, value]) => [<dt key={label}>{label}</dt>, <dd key={`${label}-v`}>{value}</dd>])}</dl>
        {lead.type === 'SHOP' && (
          <div className="t20l-contest">
            <div><b>Top 20 contest</b><ContestChip lead={lead} /></div>
            <p>
              {isWaiting(lead) && 'The shop stopped before the OTP, so it is not on the website. Call them, or approve it yourself after checking the name and photo.'}
              {photoWaits(lead) && 'The shop is on the website without its photo. Look at the photo above and choose. '}
              {lead.contest === 'APPROVED' && <>Send the shop its link with the WhatsApp button above. <a href={shopLink(lead)} target="_blank" rel="noopener noreferrer">Open the shop page</a></>}
              {lead.contest === 'REJECTED' && 'This shop is not shown on the website. Its votes are kept.'}
            </p>
            {canEdit && (
              <div className="t20l-act">
                {lead.contest !== 'APPROVED' && <button type="button" className="ok" disabled={busy} onClick={() => change({ contest: 'APPROVED', photoOk: 'true' })}>Approve</button>}
                {photoWaits(lead) && <button type="button" className="ok" disabled={busy} onClick={() => change({ photoOk: 'true' })}>Show photo</button>}
                {lead.contest !== 'REJECTED' && <button type="button" className="no" disabled={busy} onClick={() => change({ contest: 'REJECTED' })}>{lead.contest ? 'Take off website' : 'Reject'}</button>}
                {lead.photoUrl && <button type="button" className="no" disabled={busy} onClick={() => change({ removePhoto: 'true' })}>Remove photo</button>}
              </div>
            )}
            {err && err !== REASON_ERROR && <p className="t20l-err" role="alert">{err}</p>}
          </div>
        )}
        <form onSubmit={save}>
          <fieldset disabled={!canEdit || busy} style={{ border: 0, padding: 0, margin: 0 }}>
            {lead.type === 'SHOP' && (
              <>
                <label>Shop name<input value={f.shopName} onChange={put('shopName')} maxLength={80} /></label>
                <label>Shop type<select value={f.shopType} onChange={put('shopType')}>{[...new Set([f.shopType, ...SHOP_TYPES])].map((t) => <option key={t}>{t}</option>)}</select></label>
                <label>Area<input value={f.area} onChange={put('area')} maxLength={80} /></label>
              </>
            )}
            <label>Status<select value={f.status} onChange={put('status')}>{Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>Next follow-up date<input type="date" value={f.nextFollowUpOn} onChange={put('nextFollowUpOn')} /></label>
            {asksReason && hasFollowUp(f) && <FollowUpFor value={f.followUpFor} onChange={(value) => { setF((old) => ({ ...old, followUpFor: value })); setErr(''); }} />}
            {asksReason && err === REASON_ERROR && <p className="t20l-err" role="alert">{err}</p>}
            <label>Assigned to<input value={f.assignedTo} onChange={put('assignedTo')} maxLength={120} placeholder="Who will call?" /></label>
            <label>Notes<textarea rows={4} value={f.notes} onChange={put('notes')} maxLength={4000} placeholder="What did they say?" /></label>
            {err && lead.type !== 'SHOP' && <p className="t20l-err" role="alert">{err}</p>}
            {canEdit && <button className="t20l-save">{busy ? 'Saving' : 'Save'}</button>}
          </fieldset>
        </form>
        {lead.type === 'SHOP' && <Votes token={token} leadId={lead.id} canEdit={canEdit} onChanged={onVotesChanged} />}
      </div>
    </div>
  );
};

// What the team wrote about a person. In the CRM it is the same for every form of that person.
const FOLLOW_UP_FIELDS = ['status', 'notes', 'assignedTo', 'nextFollowUpOn', 'followUpFor'];
const only = (source, keys) => Object.fromEntries(keys.filter((key) => key in source).map((key) => [key, source[key]]));

/**
 * Everyone who left their number on the website: "Book a demo" and the Top 20 contest page.
 * With `people` (CRM leads by mobile number) it is the Top 20 tab of the CRM: only the shops, with the CRM's status and notes.
 */
function Top20LeadsPage({ token, canEdit, people, onPersonSave }) {
  const [rows, setRows] = useState([]);
  const [votes, setVotes] = useState({}); // counted votes by lead id
  const [contest, setContest] = useState(null); // { closesAt, closed, announced, winners }
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState({ type: 'info', text: '' });
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [menuRow, setMenuRow] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [startStatus, setStartStatus] = useState(''); // a follow-up from the menu first needs its reason
  const [chatId, setChatId] = useState(null); // the shop whose WhatsApp messages are open

  const load = useCallback(async () => {
    try {
      const [leadsRes, votesRes, contestRes] = await Promise.all([fetchTop20Leads(token), fetchTop20VoteCounts(token), fetchTop20Contest(token)]);
      setRows(leadsRes?.data || []);
      setVotes(votesRes?.data || {});
      setContest(contestRes?.data || null);
      setMessage((old) => (old.type === 'error' ? { type: 'info', text: '' } : old));
    } catch (err) {
      setMessage({ type: 'error', text: err.message || 'Could not load the leads.' });
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const save = useCallback(async (id, changes) => {
    const saved = (await updateTop20Lead(token, id, changes)).data;
    setRows((old) => old.map((lead) => (lead.id === id ? saved : lead)));
    const followUp = only(changes, FOLLOW_UP_FIELDS);
    if (onPersonSave && Object.keys(followUp).length) await onPersonSave(saved.phone.slice(-10), followUp);
    setMessage({ type: 'success', text: `${title(saved)} is updated.` });
    load(); // the list of winners can change with it
  }, [token, load, onPersonSave]);

  const setLeadStatus = useCallback((id, next) => {
    save(id, { status: next }).catch((err) => setMessage({ type: 'error', text: err.message || 'Could not save. Please try again.' }));
  }, [save]);

  // The box stays open and shows the tick. A follow-up status is not touched.
  const whatsAppOpened = (lead, kind) => {
    if (!canEdit) return;
    updateTop20Lead(token, lead.id, { whatsappOpened: kind })
      .then(({ data }) => setRows((old) => old.map((row) => (row.id === lead.id ? data : row))))
      .catch((err) => setMessage({ type: 'error', text: `WhatsApp opened, but the date was not saved. ${err.message || ''}`.trim() }));
  };

  const closeDrawer = useCallback(() => { setOpenId(null); setStartStatus(''); }, []);
  const closeChat = useCallback(() => setChatId(null), []);
  const announce = async () => {
    await announceTop20Winners(token);
    await load();
    setMessage({ type: 'success', text: 'The winners are on the website.' });
  };
  const hideWinners = async () => {
    await hideTop20Winners(token);
    await load();
    setMessage({ type: 'success', text: 'The winners are hidden from the website.' });
  };

  const leads = useMemo(() => rows
    .filter((lead) => !people || lead.type === 'SHOP')
    .map((lead) => ({ ...lead, ...only(people?.get(lead.phone.slice(-10)) || {}, FOLLOW_UP_FIELDS), votes: votes[lead.id] || 0 })), [rows, people, votes]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((lead) => (!type || lead.type === type)
      && (!status || (FILTERS[status]?.test(lead) ?? lead.status === status))
      && (!q || [lead.name, lead.shopName, lead.phone, lead.area, lead.shopType, lead.giftCode, lead.assignedTo].some((v) => (v || '').toLowerCase().includes(q))));
  }, [leads, type, status, query]);

  const openLead = leads.find((lead) => lead.id === openId);
  const chatLead = leads.find((lead) => lead.id === chatId);
  const photo = (lead) => (lead.photoUrl ? <img src={photoSrc(lead.photoUrl)} alt="" loading="lazy" /> : <i>{(lead.shopName || lead.name || '?').charAt(0).toUpperCase()}</i>);
  const place = (lead) => [lead.shopType, lead.area].filter(Boolean).join(', ');
  const followUp = (lead) => (
    <>
      {lead.nextFollowUpOn && <small className={isLate(lead) ? 't20l-late' : ''}>{isLate(lead) ? 'Late' : 'Follow-up'}: {dayText(lead.nextFollowUpOn)}</small>}
      {reasonOf(lead) && <small className="fu-text">For: {reasonOf(lead)}</small>}
    </>
  );

  const columns = [
    {
      key: 'shopName',
      header: 'Shop',
      sortable: true,
      render: (_, lead) => (
        <div className="t20l-shop">
          {photo(lead)}
          <div><b>{lead.shopName || 'Not given yet'}</b><small>{[lead.name, people && place(lead)].filter(Boolean).join(', ')}</small></div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Mobile',
      render: (_, lead) => (
        <div>
          <a href={`tel:+91${lead.phone}`} className="bdt-phone-link" onClick={(e) => e.stopPropagation()}>{lead.phone}</a>
          {lead.phoneVerified && <small className="t20l-ok">✓ OTP checked</small>}
        </div>
      ),
    },
    ...(people ? [] : [{ key: 'type', header: 'Lead', sortable: true, render: (_, lead) => <div>{TYPES[lead.type]}<small>{about(lead)}</small></div> }]),
    {
      key: 'votes',
      header: people ? 'Votes' : 'Contest',
      sortable: true,
      render: (_, lead) => <div><ContestChip lead={lead} />{lead.contest && <small>{votesText(lead.votes)}</small>}</div>,
    },
    { key: 'whatsapp', header: 'WhatsApp', render: (_, lead) => <WhatsAppCell lead={lead} onOpen={setChatId} /> },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (_, lead) => <div><StatusChip status={lead.status} />{followUp(lead)}{lead.assignedTo && <small>{lead.assignedTo}</small>}</div>,
    },
    { key: 'createdAt', header: 'Received', sortable: true, render: (_, lead) => <div>{dayText(lead.createdAt)}<small>{timeText(lead.createdAt)}</small></div> },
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
              ...(canEdit ? Object.entries(STATUSES).filter(([value]) => value !== lead.status).map(([value, label]) => ({ label: `Mark: ${label}`, onClick: () => { if (onPersonSave && reasonMissing({ ...lead, status: value })) { setStartStatus(value); setOpenId(lead.id); } else setLeadStatus(lead.id, value); } })) : []),
            ]}
          />
        </div>
      ),
    },
  ];

  const card = (lead, actions) => (
    <div className="ml-card">
      <div className="ml-card-head">
        <div className="t20l-shop">{photo(lead)}<div><b>{lead.shopName || lead.name || 'Not given yet'}</b><small>{place(lead) || about(lead)}</small></div></div>
        {actions}
      </div>
      <div className="t20l-chips"><ContestChip lead={lead} />{lead.contest && <span>{votesText(lead.votes)}</span>}<StatusChip status={lead.status} /></div>
      {followUp(lead)}
      <div className="t20l-reach">
        <WhatsAppCell lead={lead} onOpen={setChatId} />
        <a href={`tel:+91${lead.phone}`} onClick={(e) => e.stopPropagation()}><PhoneIcon />{lead.phone}</a>
      </div>
    </div>
  );

  const pick = (setter) => (value) => { setter(value); setPage(0); };

  return (
    <div className={people ? 't20l' : 'users-page t20l'}>
      <Banner message={message} />
      {contest && <Winners contest={contest} canEdit={canEdit} onAnnounce={announce} onHide={hideWinners} />}
      {!people && <div className="t20l-tabs">
        {Object.entries(TABS).map(([value, label]) => {
          const list = value ? leads.filter((lead) => lead.type === value) : leads;
          const fresh = list.filter((lead) => lead.status === 'NEW').length;
          return (
            <button type="button" key={value} aria-pressed={type === value} onClick={() => pick(setType)(value)}>
              {label}<b>{list.length}</b>{fresh > 0 && <em>{fresh} new</em>}
            </button>
          );
        })}
      </div>}
      <DataTable
        columns={columns}
        renderCard={card}
        data={shown}
        isLoading={isLoading}
        search={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search shop or mobile"
        page={page}
        pageSize={pageSize}
        totalItems={shown.length}
        onPageChange={setPage}
        onPageSizeChange={pick(setPageSize)}
        onRowClick={(lead) => setOpenId(lead.id)}
        emptyTitle="No leads here"
        emptyDescription={leads.length ? 'No lead matches your search or filter.' : people ? 'Shops that join the contest will show here.' : 'Leads from the website will show here.'}
        toolbarLeft={(
          <select className="t20l-select" value={status} onChange={(e) => pick(setStatus)(e.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            {Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            {Object.entries(FILTERS).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
          </select>
        )}
      />
      {openLead && <LeadDrawer key={openLead.id} lead={openLead} startStatus={startStatus} asksReason={!!onPersonSave} token={token} canEdit={canEdit} onSave={save} onVotesChanged={load} onWhatsApp={setChatId} onClose={chatId ? undefined : closeDrawer} />}
      {chatLead && <WhatsAppBox key={`wa${chatLead.id}`} lead={chatLead} votingClosed={!!contest?.closed} onOpened={(kind) => whatsAppOpened(chatLead, kind)} onClose={closeChat} />}
    </div>
  );
}

export default Top20LeadsPage;
