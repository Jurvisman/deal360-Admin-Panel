// What a shop sets in its app: online orders, delivery, opening hours and its place on the map.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPicker, ToggleSwitch, searchNominatim } from '../components';
import { fetchShopSettings, saveShopSettings } from '../services/adminApi';
import { dateTimeText } from './leadParts';
import { DAYS, DELIVERY, RETURNS, readHours, readPlace, writeHours } from './shopHours';

const MISSING = {
  ADDRESS: ['Address, city and state', 'edit'], PINCODE: ['6 digit pincode', 'edit'], MAP: ['Place on the map', 'map'], HOURS: ['Opening hours', 'hours'],
  BANK: ['Bank name, holder, account number and IFSC', 'edit'], BANK_PROOF: ['Photo of the bank proof', 'edit'],
};
const time = (utc) => dateTimeText(`${utc}Z`);
const formOf = (data) => ({
  delivery: data.delivery, fee: String(Number(data.deliveryFee || 0)), cities: data.otherCities, hours: readHours(data.hours), returns: String(data.returnDays), advance: String(data.advancePercent),
  place: data.latitude && data.longitude ? { lat: data.latitude, lng: data.longitude } : null,
});

const Save = ({ show, disabled, onClick, onUndo }) => show && (
  <div className="ss-save"><button type="button" className="bf-main" disabled={disabled} onClick={onClick}>Save</button><button type="button" className="bf-plain" onClick={onUndo}>Undo</button></div>
);

function ShopSettings({ token, userId, address, canEdit, onChanged }) {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [problem, setProblem] = useState(['', '']); // where, text
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState('');
  const hoursRef = useRef(null);
  const mapRef = useRef(null);
  const editTo = `/admin/businesses/${userId}/edit`;

  useEffect(() => {
    let open = true;
    fetchShopSettings(token, userId).then((res) => { if (open) { setData(res.data); setForm(formOf(res.data)); } }).catch((error) => { if (open) setProblem(['', error.message]); });
    return () => { open = false; };
  }, [token, userId]);

  if (!data) return problem[1] ? <p className="bf-bad" role="alert">{problem[1]}</p> : <p className="bf-wait">Loading…</p>;

  const saved = formOf(data);
  const set = (part) => { setSaid(''); setForm((old) => ({ ...old, ...part })); };
  /** Only the given part is sent. What is typed in the other cards stays. */
  const save = async (where, body, parts, text) => {
    setBusy(true); setProblem(['', '']); setSaid('');
    try {
      const next = (await saveShopSettings(token, userId, body)).data;
      const fresh = formOf(next);
      setData(next); setForm((old) => ({ ...old, ...Object.fromEntries(parts.map((part) => [part, fresh[part]])) })); setSaid(text); setLink('');
      onChanged();
    } catch (error) { setProblem([where, error.message]); }
    setBusy(false);
  };
  const bad = (where) => problem[0] === where && problem[1] && <p className="bf-bad" role="alert">{problem[1]}</p>;

  const ownFee = form.delivery === 'OWN_DELIVERY_BOY';
  const feeOk = !ownFee || /^\d{1,5}(\.\d{1,2})?$/.test(form.fee.trim());
  const deliveryChanged = form.delivery !== saved.delivery || form.cities !== saved.cities || (ownFee && form.fee.trim() !== saved.fee);
  const line = writeHours(form.hours);
  const hoursChanged = JSON.stringify(form.hours) !== JSON.stringify(saved.hours);
  const placeChanged = !!form.place && (form.place.lat !== saved.place?.lat || form.place.lng !== saved.place?.lng);
  const advanceOk = /^\d{1,3}$/.test(form.advance.trim()) && Number(form.advance) <= 100;
  const moneyChanged = form.returns !== saved.returns || form.advance.trim() !== saved.advance;
  const setHours = (part) => set({ hours: { ...form.hours, ...part } });
  const canTurnOn = !data.missing.length && !data.canTurnOnAt;

  const typeLink = (text) => {
    setLink(text);
    const place = readPlace(text);
    if (place) { set({ place }); setProblem(['', '']); }
  };
  const findAddress = async () => {
    setBusy(true); setProblem(['', '']);
    let found = [];
    // The whole address is often not on the map, so the end of it (area, city) is tried next.
    const parts = address.split(',').map((part) => part.trim()).filter(Boolean);
    for (const text of [parts.join(', '), parts.slice(-3).join(', '), parts.slice(-2).join(', ')]) {
      if (!found.length) found = await searchNominatim(text).catch(() => []); // eslint-disable-line no-await-in-loop
    }
    if (found[0]) set({ place: { lat: Number(found[0].lat), lng: Number(found[0].lon) } });
    else setProblem(['map', 'The address was not found. Tap the shop on the map, or paste its Google Maps link.']);
    setBusy(false);
  };

  return (
    <div className="ss">
      {said && <p className="bf-said" role="status">{said}</p>}
      <div className="bf-col">
      <section className="bf-card">
        <h2>Online orders <ToggleSwitch id="ss-orders" checked={data.acceptOrders} disabled={!canEdit || busy || (!data.acceptOrders && !canTurnOn)} label={<span className="ss-hide">Accept online orders</span>}
          onChange={(on) => save('orders', { acceptOrders: on }, [], on ? 'Online orders are on' : 'Online orders are off')} /></h2>
        <p>{data.acceptOrders ? 'On. Buyers can add products to the cart and order.' : 'Off. Buyers can only send an inquiry.'}</p>
        {!data.acceptOrders && data.pausedForMissedOrders && <p className="ss-gap">{`Paused because 3 orders in a row were missed.${data.canTurnOnAt ? ` It can be turned on after ${time(data.canTurnOnAt)}.` : ''}`}</p>}
        {!data.acceptOrders && data.missing.length > 0 && (
          <>
            <h3>Fill these in to turn it on</h3>
            <ul className="ss-missing">{data.missing.map((code) => {
              const [label, where] = MISSING[code];
              return <li key={code}>{label}{canEdit && (where === 'edit' ? <Link to={editTo} className="bf-link">Fill in</Link>
                : <button type="button" className="bf-link" onClick={() => (where === 'map' ? mapRef : hoursRef).current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })}>Fill in</button>)}</li>;
            })}</ul>
          </>
        )}
        {bad('orders')}
      </section>

      <section className="bf-card" ref={hoursRef}>
        <h2>Opening hours</h2>
        {data.hours && !saved.hours.days.length && <p className="ss-now">{`Written now: ${data.hours}`}</p>}
        <fieldset className="bf-field" disabled={!canEdit}>
          <legend>Open on</legend>
          <div className="bf-picks is-small">{DAYS.map((day, i) => <button key={day} type="button" aria-pressed={form.hours.days.includes(i)} onClick={() => setHours({ days: form.hours.days.includes(i) ? form.hours.days.filter((d) => d !== i) : [...form.hours.days, i].sort() })}>{day}</button>)}</div>
        </fieldset>
        {!form.hours.always && (
          <div className="ss-times ss-gap">
            <div className="bf-field"><label htmlFor="ss-open">Opens</label><input id="ss-open" type="time" value={form.hours.open} disabled={!canEdit} onChange={(e) => setHours({ open: e.target.value })} /></div>
            <div className="bf-field"><label htmlFor="ss-close">Closes</label><input id="ss-close" type="time" value={form.hours.close} disabled={!canEdit} onChange={(e) => setHours({ close: e.target.value })} /></div>
          </div>
        )}
        <label className="bf-tick ss-gap"><input type="checkbox" checked={form.hours.always} disabled={!canEdit} onChange={(e) => setHours({ always: e.target.checked })} />Open 24 hours</label>
        {bad('hours')}
        <Save show={hoursChanged} disabled={busy || !line} onUndo={() => set({ hours: saved.hours })} onClick={() => save('hours', { hours: line }, ['hours'], 'Opening hours are saved')} />
      </section>

      <section className="bf-card">
        <h2>Returns and advance</h2>
        <fieldset className="bf-field" disabled={!canEdit}>
          <legend>A buyer can return within</legend>
          <div className="bf-picks is-small">{RETURNS.map(([key, label]) => <button key={key} type="button" aria-pressed={form.returns === key} onClick={() => set({ returns: key })}>{label}</button>)}</div>
        </fieldset>
        <div className="bf-field ss-gap"><label htmlFor="ss-advance">Advance for an order from an inquiry (%)</label><input id="ss-advance" className="ss-short" inputMode="numeric" value={form.advance} disabled={!canEdit} aria-invalid={!advanceOk || undefined} onChange={(e) => set({ advance: e.target.value })} /></div>
        {bad('money')}
        <Save show={moneyChanged} disabled={busy || !advanceOk} onUndo={() => set({ returns: saved.returns, advance: saved.advance })}
          onClick={() => save('money', { ...(form.returns !== saved.returns && { returnDays: Number(form.returns) }), advancePercent: Number(form.advance) }, ['returns', 'advance'], 'Returns and advance are saved')} />
      </section>
      </div>
      <div className="bf-col">
      <section className="bf-card">
        <h2>Delivery</h2>
        <fieldset className="bf-field" disabled={!canEdit}>
          <legend>In the same city</legend>
          <div className="bf-picks is-small">{DELIVERY.map(([key, label]) => <button key={key} type="button" aria-pressed={form.delivery === key} onClick={() => set({ delivery: key })}>{label}</button>)}</div>
        </fieldset>
        {ownFee && <div className="bf-field ss-gap ss-short"><label htmlFor="ss-fee">Delivery charge (₹)</label><input id="ss-fee" inputMode="decimal" value={form.fee} disabled={!canEdit} aria-invalid={!feeOk || undefined} onChange={(e) => set({ fee: e.target.value })} /></div>}
        <label className="bf-tick ss-gap"><input type="checkbox" checked={form.cities} disabled={!canEdit} onChange={(e) => set({ cities: e.target.checked })} />Send to other cities by courier</label>
        {form.delivery === 'NONE' && !form.cities && <p className="ss-gap">Buyers can only collect it from the shop.</p>}
        {bad('delivery')}
        <Save show={deliveryChanged} disabled={busy || !feeOk} onUndo={() => set({ delivery: saved.delivery, fee: saved.fee, cities: saved.cities })}
          onClick={() => save('delivery', { delivery: form.delivery, otherCities: form.cities, ...(ownFee && { deliveryFee: Number(form.fee) }) }, ['delivery', 'fee', 'cities'], 'Delivery is saved')} />
      </section>

      <section className="bf-card" ref={mapRef}>
        <h2>Place on the map</h2>
        {address && <p>{address}</p>}
        {canEdit && (
          <div className="ss-place ss-gap">
            <div className="bf-field"><label htmlFor="ss-link">Google Maps link or numbers</label><input id="ss-link" value={link} placeholder="23.0225, 72.5714" aria-invalid={(!!link.trim() && !readPlace(link)) || undefined} onChange={(e) => typeLink(e.target.value)} /></div>
            {address && <button type="button" className="bf-plain" disabled={busy} onClick={findAddress}>Find by address</button>}
          </div>
        )}
        {link.trim() && !readPlace(link) && <p className="bf-bad">No place in this link. Open it in the browser and copy the long link from there.</p>}
        <div className={`ss-map${canEdit ? '' : ' is-off'}`}><MapPicker lat={form.place?.lat} lng={form.place?.lng} onPick={(lat, lng) => set({ place: { lat: Number(lat), lng: Number(lng) } })} /></div>
        <p className="ss-gap">{placeChanged ? 'Check that the pin is on the shop, then save.' : form.place ? 'The delivery person comes to this pin.' : 'No place yet. Tap the shop on the map.'}</p>
        {bad('map')}
        <Save show={placeChanged} disabled={busy} onUndo={() => { setLink(''); set({ place: saved.place }); }} onClick={() => save('map', { latitude: form.place.lat, longitude: form.place.lng }, ['place'], 'The place is saved')} />
      </section>
      </div>
      {data.changes.length > 0 && (
        <section className="bf-card ss-wide">
          <h2>Changed by our team</h2>
          <ul className="bf-events">{data.changes.map((change) => <li key={`${change.at}${change.text}`}><b>{change.text}</b><small>{`${change.by}, ${time(change.at)}`}</small></li>)}</ul>
        </section>
      )}
    </div>
  );
}

export default ShopSettings;
