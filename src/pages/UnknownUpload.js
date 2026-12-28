// Upload of an Excel list in the "Unknown leads" tab: first shows what was found, then saves it.
import { useState } from 'react';
import { importUnknownLeads } from '../services/adminApi';
import { Dialog } from './leadParts';

const PART = 1000; // the server takes this many at a time
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function UnknownUpload({ token, file, onDone, onClose }) {
  const [sent, setSent] = useState(null); // how many were sent so far
  const [err, setErr] = useState('');
  const { listName, leads, unreadable, repeated } = file;
  const busy = sent !== null;

  const upload = async () => {
    setErr('');
    const sum = { added: 0, alreadyThere: 0, known: 0 };
    try {
      for (let i = 0; i < leads.length; i += PART) {
        setSent(i);
        const { data } = await importUnknownLeads(token, listName, leads.slice(i, i + PART));
        Object.keys(sum).forEach((k) => { sum[k] += data[k]; });
      }
      const parts = [`${plural(sum.added, 'new number')} added.`];
      if (sum.alreadyThere) parts.push(`${sum.alreadyThere} already in this list.`);
      if (sum.known) parts.push(`${sum.known} left out: they already know Deal360.`);
      await onDone(parts.join(' '));
    } catch (e) {
      // What was already sent is saved, and sending it again adds nothing twice.
      const noAnswer = !e.message || /failed to fetch|network/i.test(e.message);
      setErr(`${noAnswer ? 'The server did not answer.' : e.message.replace(/\.?$/, '.')} Try Upload again in a minute. Nothing will be added twice.`);
      setSent(null);
    }
  };

  return (
    <Dialog label="Upload list" className="t20l-box" onClose={busy ? () => {} : onClose}>
      <h2>{plural(leads.length, 'number')} found</h2>
      <p className="ml-hint">{listName}{unreadable > 0 && `. ${plural(unreadable, 'row')} without a proper mobile number`}{repeated > 0 && `. ${repeated} repeated`}. Check that the first ones look right.</p>
      <ul className="crm-peek">
        {leads.slice(0, 4).map((lead) => <li key={lead.phone}><b>{lead.shopName || lead.name || 'No name'}</b><small>{[lead.shopName && lead.name, lead.city].filter(Boolean).join(', ')}</small><span>{lead.phone}</span></li>)}
      </ul>
      {err && <p className="t20l-err" role="alert">{err}</p>}
      <div className="t20l-result-act">
        <button type="button" className="t20l-plain" disabled={busy} onClick={onClose}>Cancel</button>
        <button type="button" className="t20l-main" disabled={busy} onClick={upload}>{busy ? `Uploading ${sent} of ${leads.length}` : 'Upload'}</button>
      </div>
    </Dialog>
  );
}

export default UnknownUpload;
