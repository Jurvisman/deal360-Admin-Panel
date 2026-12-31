// The cards of the Add business and Edit business pages.
import { useEffect, useRef, useState } from 'react';
import { searchNominatim } from '../components';
import { listCities, listIndustries, listStates, uploadBannerImages } from '../services/adminApi';
import { ENTITY, LABELS, PAPERS, SELLS_TO, cleaned, isPdf } from './businessForm';

const NUMBERS = ['whatsappNumber', 'postalCode', 'aadhaar', 'accountNumber'];
const nameOf = (row) => row?.name || row?.stateName || row?.cityName || '';
const codeOf = (row) => row?.code || row?.stateCode || row?.cityCode || '';
const plain = (text) => String(text || '').toLowerCase().replace(/[^a-z]/g, '');

/** Industries, states and the cities of the chosen state. */
export const usePlaces = (token, stateCode) => {
  const [lists, setLists] = useState({ industries: [], states: [] });
  const [cities, setCities] = useState([]);
  useEffect(() => {
    listIndustries(token).then((res) => {
      const rows = res?.data?.industries || res?.data || [];
      setLists((old) => ({ ...old, industries: rows.filter((row) => row.active !== 0 && row.isActive !== 0).map((row) => row.name).filter(Boolean) }));
    }).catch(() => {});
    listStates(token, 'IN').then((res) => setLists((old) => ({ ...old, states: res?.data || [] }))).catch(() => {});
  }, [token]);
  useEffect(() => {
    let open = true;
    setCities([]);
    if (stateCode) listCities(token, stateCode).then((res) => { if (open) setCities(res?.data || []); }).catch(() => {});
    return () => { open = false; };
  }, [token, stateCode]);
  const find = (rows, code) => nameOf(rows.find((row) => codeOf(row) === code));
  return { ...lists, cities, stateName: (code) => find(lists.states, code), cityName: (code) => find(cities, code) };
};

/** State and city of a pincode, from our own lists. Null when it is not found. */
export const placeOfPincode = async (token, pincode, states) => {
  const found = (await searchNominatim(pincode)).find((row) => row.address?.postcode?.replace(/\s/g, '') === pincode)?.address;
  const state = found && states.find((row) => plain(nameOf(row)) === plain(found.state));
  if (!state) return null;
  const cities = (await listCities(token, codeOf(state)))?.data || [];
  const names = [found.city, found.town, found.village, found.municipality, found.county, found.state_district].filter(Boolean)
    .map((name) => plain(name.replace(/\b(district|taluka|tehsil|municipal corporation|city)\b/gi, '')));
  const city = names.map((name) => cities.find((row) => plain(nameOf(row)) === name)).find(Boolean);
  return { stateCode: codeOf(state), cityCode: city ? codeOf(city) : '' };
};

export const Field = ({ form, before, errors, onChange, name, label = LABELS[name], wide, hint, wasText, children, ...input }) => {
  const changed = before && form[name] !== before[name];
  const note = errors?.[name];
  const under = note || hint || (changed && `Was: ${wasText ?? (before[name] || 'empty')}`);
  const shared = {
    id: `bf-${name}`, value: form[name], 'aria-invalid': !!note, 'aria-describedby': under ? `bf-${name}-note` : undefined, className: changed ? 'is-changed' : '',
    onChange: (e) => onChange({ [name]: cleaned(name, e.target.value) }), ...input,
  };
  return (
    <div className={`bf-field is-${name} ${wide ? 'is-wide' : ''}`}>
      <label htmlFor={`bf-${name}`}>{label}</label>
      {children ? <select {...shared}>{children}</select>
        : name === 'description' ? <textarea rows="3" {...shared} />
          : <input type={name === 'email' ? 'email' : 'text'} inputMode={NUMBERS.includes(name) ? 'numeric' : undefined} autoComplete="off" {...shared} />}
      {under && <small id={`bf-${name}-note`} className={note ? 'is-bad' : ''} role={note ? 'alert' : undefined}>{under}</small>}
    </div>
  );
};

export const Choice = ({ value, saved, options }) => (
  <>
    <option value="">Choose</option>
    {value && !options.some(([key]) => key === value) && <option value={value}>{saved || value}</option>}
    {options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
  </>
);

export const ShopCard = ({ token, profile, addressLocked, places, ...rest }) => {
  const { form, before, onChange } = rest;
  const [pinNote, setPinNote] = useState('');
  const asked = useRef('');
  const askedFor = form.postalCode;
  const { states } = places;
  const onPincode = async (changes) => {
    onChange(changes);
    const pin = changes.postalCode;
    setPinNote('');
    if (pin.length !== 6 || !states.length) return;
    asked.current = pin;
    setPinNote('Finding the city…');
    const place = await placeOfPincode(token, pin, states).catch(() => null);
    if (asked.current !== pin) return; // another pincode was typed meanwhile
    if (place) onChange(place);
    setPinNote(place?.cityCode ? 'City filled from the pincode' : 'City not found, choose it yourself');
  };
  const industries = places.industries.map((name) => [name, name]);
  return (
    <section className="bf-card">
      <h2>Shop</h2>
      <div className="bf-grid">
        <Field {...rest} name="businessName" maxLength={120} />
        <Field {...rest} name="industry"><Choice value={form.industry} options={industries} /></Field>
        <fieldset className="bf-field">
          <legend>Who do they sell to</legend>
          <div className="bf-picks is-joined">
            {SELLS_TO.map(([key, label]) => <button key={key} type="button" aria-pressed={form.businessSegment === key} onClick={() => onChange({ businessSegment: key })}>{label}</button>)}
          </div>
          {before && before.businessSegment !== form.businessSegment && <small>{`Was: ${SELLS_TO.find(([key]) => key === before.businessSegment)?.[1] || 'empty'}`}</small>}
        </fieldset>
        {addressLocked ? (
          <p className="bf-note is-wide">{`Address: ${profile.address || profile.gstRegisteredAddress}. It comes from the checked GST number, so it cannot be changed here.`}</p>
        ) : (
          <>
            <Field {...rest} name="address" />
            {['plotNo', 'area', 'landmark'].filter((key) => before?.[key]).map((key) => <Field key={key} {...rest} name={key} />)}
            <Field {...rest} name="postalCode" onChange={onPincode} hint={pinNote && askedFor.length === 6 ? pinNote : ''} />
            <Field {...rest} name="stateCode" onChange={(change) => onChange({ ...change, cityCode: '' })} wasText={profile?.stateName}>
              <Choice value={form.stateCode} saved={profile?.stateCode === form.stateCode && profile?.stateName} options={states.map((row) => [codeOf(row), nameOf(row)])} />
            </Field>
            <Field {...rest} name="cityCode" wasText={profile?.cityName} disabled={!form.stateCode}>
              <Choice value={form.cityCode} saved={profile?.cityCode === form.cityCode && profile?.cityName} options={places.cities.map((row) => [codeOf(row), nameOf(row)])} />
            </Field>
          </>
        )}
      </div>
    </section>
  );
};

/** A closed card. It opens by itself when something in it is wrong. */
export const Fold = ({ title, sub, tag, forceOpen, children }) => {
  const [open, setOpen] = useState(false);
  const shown = open || forceOpen;
  return (
    <section className="bf-card bf-fold">
      <button type="button" aria-expanded={shown} onClick={() => setOpen(!shown)}>
        <span><b>{title}</b><small>{sub}</small></span>
        {tag && <em className="pp-tag">{tag}</em>}
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {shown && <div className="bf-grid">{children}</div>}
    </section>
  );
};

export const Upload = ({ token, label, accept, onDone, children, disabled }) => {
  const [state, setState] = useState('');
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { setState('The file is bigger than 10 MB'); return; }
    setState('Uploading…');
    try {
      const url = (await uploadBannerImages(token, [file]))?.data?.urls?.[0];
      if (!url) throw new Error('Upload did not work. Try again.');
      onDone(url);
      setState('');
    } catch (error) { setState(error.message); }
  };
  const busy = state === 'Uploading…';
  return (
    <span className="bf-upload">
      <label className={busy || disabled ? 'is-off' : ''}>{busy ? state : children}<input type="file" accept={accept} aria-label={label} disabled={busy || disabled} onChange={pick} /></label>
      {state && !busy && <small className="is-bad" role="alert">{state}</small>}
    </span>
  );
};

const any = (errors, keys) => keys.some((key) => errors?.[key]);

export const KycFold = ({ token, tag, ...rest }) => {
  const { form, before, errors, onChange } = rest;
  return (
    <Fold title="KYC papers" sub={before ? 'GST, PAN, Aadhaar and photos of the papers' : 'GST, PAN, Aadhaar. The shop can also upload these in the app.'} tag={tag}
      forceOpen={any(errors, ['gstNumber', 'businessPan', 'aadhaar'])}>
      <Field {...rest} name="businessEntityType" wasText={ENTITY[before?.businessEntityType]}><Choice value={form.businessEntityType} options={Object.entries(ENTITY)} /></Field>
      <Field {...rest} name="gstNumber" maxLength={15} />
      <Field {...rest} name="businessPan" maxLength={10} />
      <Field {...rest} name="aadhaar" />
      <Field {...rest} name="udyam" />
      <ul className="bf-papers is-wide">
        {PAPERS.map(([key, label]) => (
          <li key={key}>
            {form[key] ? <a href={form[key]} target="_blank" rel="noopener noreferrer" aria-label={`Open ${label}`}>{isPdf(form[key]) ? 'PDF' : <img src={form[key]} alt="" />}</a> : <i aria-hidden="true" />}
            <span><b>{label}</b><small>{before && form[key] !== before[key] ? 'New, not saved yet' : form[key] ? 'Uploaded' : 'Not uploaded'}</small></span>
            <Upload token={token} label={`Upload ${label}`} accept="image/*,.pdf" onDone={(url) => onChange({ [key]: url })}>{form[key] ? 'Replace' : 'Upload'}</Upload>
          </li>
        ))}
      </ul>
    </Fold>
  );
};

export const BankFold = ({ tag, ...rest }) => (
  <Fold title="Bank account" sub="Where the shop gets its money" tag={tag} forceOpen={any(rest.errors, ['accountNumber', 'ifscCode', 'sellerUpiId'])}>
    <Field {...rest} name="accountHolderName" />
    <Field {...rest} name="bankName" />
    <Field {...rest} name="accountNumber" />
    <Field {...rest} name="ifscCode" maxLength={11} />
    <Field {...rest} name="sellerUpiId" />
  </Fold>
);

export const MoreFold = ({ token, tag, ...rest }) => {
  const { form, onChange } = rest;
  return (
    <Fold title="More about the shop" sub="Opening hours, about, logo and photos" tag={tag}>
      <Field {...rest} name="hours" placeholder="Mon - Sat 10:00 AM - 9:00 PM" />
      <Field {...rest} name="website" />
      <Field {...rest} name="description" wide />
      <div className="bf-photos is-wide">
        <span>Logo</span>
        <div>
          {form.logo && <figure><img src={form.logo} alt="Logo" /><button type="button" onClick={() => onChange({ logo: '' })}>Remove</button></figure>}
          <Upload token={token} label="Upload logo" accept="image/*" onDone={(url) => onChange({ logo: url })}>{form.logo ? 'Replace' : 'Upload'}</Upload>
        </div>
        <span>Shop photos</span>
        <div>
          {form.galleryImages.map((url, i) => (
            <figure key={url}><img src={url} alt={`Shop ${i + 1}`} /><button type="button" onClick={() => onChange((old) => ({ galleryImages: old.galleryImages.filter((item) => item !== url) }))}>Remove</button></figure>
          ))}
          {form.galleryImages.length < 8 && <Upload token={token} label="Upload shop photo" accept="image/*" onDone={(url) => onChange((old) => ({ galleryImages: [...old.galleryImages, url] }))}>Add photo</Upload>}
        </div>
      </div>
    </Fold>
  );
};
