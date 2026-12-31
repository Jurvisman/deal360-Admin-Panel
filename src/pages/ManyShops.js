// The same settings for many shops at once. What is not chosen stays as each shop has it.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { saveManyShopSettings } from '../services/adminApi';
import { Dialog } from './leadParts';
import { DELIVERY, RETURNS } from './shopHours';
import { count } from './TodayCharts';
import './Business.css';

const PER_TIME = 100; // the server takes this many in one call
const ON_OFF = [['on', 'On'], ['off', 'Off']];
const FIELDS = [['acceptOrders', 'Online orders', ON_OFF], ['delivery', 'Delivery in the same city', DELIVERY], ['otherCities', 'Send to other cities', ON_OFF], ['returnDays', 'Returns', RETURNS]];
const shops = (n) => `${count(n)} ${n === 1 ? 'shop' : 'shops'}`;

function ManyShops({ token, rows, onClose, onSaved }) {
  const [form, setForm] = useState({});
  const [fee, setFee] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // { done, failed, problem }
  const own = form.delivery === 'OWN_DELIVERY_BOY';
  const feeOk = !own || !fee.trim() || /^\d{1,5}(\.\d{1,2})?$/.test(fee.trim());
  const ready = Object.values(form).some(Boolean) && feeOk;

  const save = async () => {
    setBusy(true);
    const change = {
      ...(form.acceptOrders && { acceptOrders: form.acceptOrders === 'on' }), ...(form.delivery && { delivery: form.delivery }), ...(own && fee.trim() && { deliveryFee: Number(fee) }),
      ...(form.otherCities && { otherCities: form.otherCities === 'on' }), ...(form.returnDays && { returnDays: Number(form.returnDays) }),
    };
    const all = { done: 0, failed: [], problem: '' };
    try {
      for (let i = 0; i < rows.length; i += PER_TIME) {
        const part = (await saveManyShopSettings(token, rows.slice(i, i + PER_TIME).map((row) => row.userId), change)).data; // eslint-disable-line no-await-in-loop
        all.done += part.done; all.failed.push(...part.failed);
      }
    } catch (error) { all.problem = error.message; }
    setBusy(false); setResult(all); onSaved();
  };

  return (
    <Dialog label="Change settings" className="t20l-box" onClose={onClose}>
      <div className="bf-dialog ms">
        <h2>{result ? 'Settings' : `Change ${shops(rows.length)}`}</h2>
        {result ? (
          <>
            {result.done > 0 && <p className="ms-done" role="status">{`${shops(result.done)} saved.`}</p>}
            {result.problem && <p className="bf-bad" role="alert">{result.problem}</p>}
            {result.failed.length > 0 && (
              <>
                <p>{`${shops(result.failed.length)} not saved, nothing changed there:`}</p>
                <ul className="ms-failed">{result.failed.map((item) => <li key={item.id}><span><b>{item.name || 'No shop name'}</b><small>{item.reason}</small></span><Link className="bf-link" to={`/admin/businesses/${item.id}?tab=settings`}>Open</Link></li>)}</ul>
              </>
            )}
            <footer><button type="button" className="bf-main" onClick={onClose}>Close</button></footer>
          </>
        ) : (
          <>
            <div className="ms-grid">
              {FIELDS.map(([key, label, choices]) => (
                <label key={key}>{label}<select value={form[key] || ''} onChange={(e) => setForm({ ...form, [key]: e.target.value })}><option value="">Do not change</option>{choices.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>
              ))}
              {own && <label>Delivery charge (₹)<input inputMode="decimal" value={fee} placeholder="Do not change" aria-invalid={!feeOk || undefined} onChange={(e) => setFee(e.target.value)} /></label>}
            </div>
            <p>Each shop gets a message in the app.</p>
            <footer><button type="button" className="bf-plain" onClick={onClose}>Cancel</button><button type="button" className="bf-main" disabled={!ready || busy} onClick={save}>{busy ? 'Saving…' : `Change ${shops(rows.length)}`}</button></footer>
          </>
        )}
      </div>
    </Dialog>
  );
}

export default ManyShops;
