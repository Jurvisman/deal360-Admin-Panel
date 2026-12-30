// Edit business: shows what was there before, what changed, and never loses a detail that is not on this page.
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { fetchBusinessDetails } from '../services/adminApi';
import { BankFold, Field, KycFold, MoreFold, ShopCard, usePlaces } from './BusinessFormCards';
import { useLeaveGuard } from './BusinessAddPage';
import { BANK, ENTITY, KYC, LABELS, MORE, SELLS_TO, changedKeys, mistakes, sameName, saveBusiness, toForm } from './businessForm';
import { statusOf } from './businessStatus';
import './People.css';
import './Business.css';

function BusinessEditPage({ token, allowedActions }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null); // user, businessProfile
  const [before, setBefore] = useState(null);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);
  const places = usePlaces(token, form?.stateCode);

  const load = useCallback(async () => {
    setProblem('');
    try {
      const details = (await fetchBusinessDetails(token, id))?.data;
      if (!details?.user) throw new Error('This business was not found.');
      const start = toForm({ ownerName: details.user.name, ...(details.businessProfile || {}) });
      if (!start.ownerName) start.ownerName = details.user.name || '';
      setData(details); setBefore(start); setForm(start);
    } catch (error) { setProblem(error.message); }
  }, [token, id]);
  useEffect(() => { load(); }, [load]);

  const changed = form ? changedKeys(before, form) : [];
  useLeaveGuard(changed.length > 0);
  if (!form) return <div className="bf">{problem ? <p className="bf-bad" role="alert">{problem} <button type="button" className="bf-plain" onClick={load}>Try again</button></p> : <p className="bf-wait">Loading…</p>}</div>;

  const profile = data.businessProfile || {};
  const change = (changes) => {
    setForm((old) => ({ ...old, ...(typeof changes === 'function' ? changes(old) : changes) }));
    if (typeof changes !== 'function') setErrors((old) => ({ ...old, ...Object.fromEntries(Object.keys(changes).map((key) => [key, undefined])) }));
  };
  const save = async (e) => {
    e.preventDefault();
    if (saving || !changed.length) return;
    const found = mistakes(form, changed, before);
    setErrors(found);
    setProblem('');
    if (Object.keys(found).length) { setProblem(`Please check: ${Object.keys(found).map((key) => LABELS[key]).join(', ')}`); return; }
    setSaving(true);
    try {
      await saveBusiness(token, id, profile, form, changed, allowedActions.has('ADMIN_BUSINESS_APPROVE'));
      navigate(`/admin/businesses/${id}`, { replace: true, state: { saved: 'Changes saved' } });
    } catch (error) { setProblem(error.message); setSaving(false); }
  };

  const text = (key, value) => {
    if (key === 'galleryImages') return `${value.length} ${value.length === 1 ? 'photo' : 'photos'}`;
    if (!value) return 'empty';
    if (/DocUrl$|^logo$/.test(key)) return 'uploaded';
    if (key === 'businessSegment') return SELLS_TO.find(([code]) => code === value)?.[1];
    if (key === 'businessEntityType') return ENTITY[value] || value;
    if (key === 'stateCode') return places.stateName(value) || (value === profile.stateCode && profile.stateName) || value;
    if (key === 'cityCode') return places.cityName(value) || (value === profile.cityCode && profile.cityName) || value;
    return value;
  };
  const tag = (keys) => { const n = keys.filter((key) => changed.includes(key)).length; return n ? `${n} changed` : ''; };
  const [statusText, statusClass] = statusOf(data.user, profile);
  const gstName = profile.gstTradeName || profile.gstLegalName;
  const gstDiffers = changed.includes('businessName') && gstName && ![profile.gstTradeName, profile.gstLegalName].some((name) => sameName(name, form.businessName));
  const cards = { token, form, before, errors, onChange: change };
  // The server keeps the address of a checked GST number, so the page must not pretend to change it.
  const addressLocked = !!profile.gstVerified && !!profile.gstRegisteredAddress && profile.operatingAddressSameAsRegistered !== false;

  return (
    <form className="bf" onSubmit={save} noValidate>
      <header><h1>Edit business <em className={`pp-tag ${statusClass}`}>{statusText}</em></h1><p>{[profile.businessName, before.ownerName, profile.cityName].filter(Boolean).join(', ')}</p></header>
      <div className="bf-two">
        <div className="bf-col">
          <section className="bf-card">
            <h2>Owner</h2>
            <div className="bf-grid">
              <div className="bf-field"><label htmlFor="bf-phone">Mobile number</label><input id="bf-phone" value={data.user.number || ''} readOnly aria-describedby="bf-phone-note" /><small id="bf-phone-note">Login number, cannot be changed</small></div>
              <Field {...cards} name="ownerName" maxLength={80} />
              <Field {...cards} name="whatsappNumber" />
              <Field {...cards} name="email" />
            </div>
          </section>
          <ShopCard {...cards} places={places} profile={profile} addressLocked={addressLocked} />
          <KycFold {...cards} tag={tag(KYC)} />
          <BankFold {...cards} tag={tag(BANK)} />
          <MoreFold {...cards} tag={tag(MORE)} />
        </div>
        <aside className="bf-col">
          <section className="bf-card">
            <h2>What you changed</h2>
            {changed.length ? <dl className="bf-diff">{changed.map((key) => <div key={key}><dt>{LABELS[key]}</dt><dd><del>{text(key, before[key])}</del><ins>{text(key, form[key])}</ins></dd></div>)}</dl> : <p>Nothing yet.</p>}
            {gstDiffers && <p className="bf-warn">{`The name on the GST certificate is ${gstName}. Check that the new name is right.`}</p>}
          </section>
        </aside>
      </div>
      <footer className="bf-bar">
        <p className={problem ? 'is-bad' : ''} role={problem ? 'alert' : undefined}>{problem || (changed.length ? `${changed.length} ${changed.length === 1 ? 'change' : 'changes'} not saved yet` : 'No changes yet')}</p>
        <button type="button" className="bf-plain" disabled={!changed.length || saving} onClick={() => { setForm(before); setErrors({}); setProblem(''); }}>Undo all</button>
        <button type="submit" className="bf-main" disabled={!changed.length || saving}>{saving ? 'Saving…' : 'Save changes'}</button>
      </footer>
    </form>
  );
}

export default BusinessEditPage;
