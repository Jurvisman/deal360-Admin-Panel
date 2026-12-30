// "Add lead" in the CRM: someone who called us, or whom our team met.
import { useState } from 'react';
import { addCrmLead } from '../services/adminApi';
import FollowUpFor, { hasFollowUp, REASON_ERROR, reasonMissing } from './FollowUpFor';
import { Dialog, STATUSES } from './leadParts';

const CAME_BY = ['Phone call', 'WhatsApp', 'Met them', 'Someone told them', 'Other'];
const EMPTY = { phone: '', shopName: '', name: '', city: '', businessType: '', cameBy: '', otherWay: '', status: 'NEW', nextFollowUpOn: '', followUpFor: '', assignedTo: '', notes: '' };
const mobileOf = (text) => text.replace(/\D/g, '').replace(/^(?:91|0)(?=\d{10}$)/, '');

/** `people`: everyone in the CRM by mobile number, so nobody is added twice. */
function LeadAddForm({ token, people, onAdded, onOpen, onClose }) {
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null); // { field, text }
  const mobile = mobileOf(f.phone);
  const there = people.get(mobile);
  const put = (key) => (e) => { setF((old) => ({ ...old, [key]: e.target.value })); setErr(null); };

  const save = async (e) => {
    e.preventDefault();
    if (busy || there) return;
    const wrong = (!/^[6-9]\d{9}$/.test(mobile) && { field: 'phone', text: 'Type a 10-digit mobile number' })
      || (!f.shopName.trim() && !f.name.trim() && { field: 'shopName', text: 'Type the shop name or the person\'s name' })
      || (reasonMissing(f) && { text: REASON_ERROR });
    if (wrong) {
      setErr(wrong);
      if (wrong.field) e.currentTarget.elements[wrong.field].focus();
      return;
    }
    setBusy(true);
    try {
      const { otherWay, ...lead } = f;
      const { data } = await addCrmLead(token, { ...lead, phone: mobile, cameBy: (f.cameBy === 'Other' && otherWay.trim()) || f.cameBy });
      onAdded(data);
    } catch (e2) {
      setErr({ text: e2.message || 'Could not save. Please try again.' });
      setBusy(false);
    }
  };

  const box = (key, label, { wide, ...more } = {}) => (
    <label className={wide ? 'is-wide' : undefined}>{label}<input name={key} value={f[key]} onChange={put(key)} maxLength={120} autoComplete="off" aria-invalid={err?.field === key} {...more} /></label>
  );
  const list = (key, label, options) => <label>{label}<select name={key} value={f[key]} onChange={put(key)}>{options}</select></label>;

  return (
    <Dialog label="Add lead" className="t20l-box is-add" onClose={busy ? () => {} : onClose}>
      <form className="crm-add" onSubmit={save} noValidate>
        <header><h2>Add lead</h2><button type="button" className="t20l-x" aria-label="Close" disabled={busy} onClick={onClose}>✕</button></header>
        <fieldset disabled={busy}>
          {box('phone', 'Mobile number', { type: 'tel', inputMode: 'tel', maxLength: 16, autoFocus: true })}
          {box('shopName', 'Shop name')}
          {box('name', 'Person name')}
          {there && <p className="crm-there" role="status">Already in the CRM: <b>{there.shopName || there.name || there.phone}</b> <button type="button" onClick={() => onOpen(mobile)}>Open</button></p>}
          {box('businessType', 'Business type', { placeholder: 'Like Grocery' })}
          {box('city', 'City or area')}
          {list('cameBy', 'How they came', <><option value="">Choose</option>{CAME_BY.map((way) => <option key={way}>{way}</option>)}</>)}
          {f.cameBy === 'Other' && box('otherWay', 'Write how they came', { wide: true, maxLength: 60, placeholder: 'Like Exhibition in Surat', autoFocus: true })}
          {list('status', 'Status', Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>))}
          {box('nextFollowUpOn', 'Next follow-up', { type: 'date' })}
          {box('assignedTo', 'Assigned to', { placeholder: 'Who will call?' })}
          {hasFollowUp(f) && <FollowUpFor value={f.followUpFor} onChange={(value) => { setF((old) => ({ ...old, followUpFor: value })); setErr(null); }} />}
          <label className="is-wide">Notes<textarea name="notes" rows={2} value={f.notes} onChange={put('notes')} maxLength={4000} placeholder="What do they want?" /></label>
        </fieldset>
        {err && <p className="t20l-err" role="alert">{err.text}</p>}
        <div className="t20l-result-act">
          <button type="button" className="t20l-plain" disabled={busy} onClick={onClose}>Cancel</button>
          <button className="t20l-main" disabled={busy || !!there}>{busy ? 'Saving' : 'Save lead'}</button>
        </div>
      </form>
    </Dialog>
  );
}

export default LeadAddForm;
