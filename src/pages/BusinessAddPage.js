// Add business: mobile, owner name and shop name are enough. The shop is live at once and its products come next.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../components';
import { assignSubscriptionPlan, fetchPeople, listSubscriptionPlans, makeShopLive, sendBusinessCreateOtp, verifyBusinessCreateOtp } from '../services/adminApi';
import { BankFold, Field, KycFold, MoreFold, ShopCard, usePlaces } from './BusinessFormCards';
import { LABELS, PHONE, canGivePlan, changedKeys, createAccount, initialsOf, mistakes, planTimes, saveBusiness, toForm } from './businessForm';
import { WhatsAppIcon, whatsAppUrl } from './leadParts';
import { confirmMessage } from './OwnerConfirm';
import { rupees } from './TodayCharts';
import './People.css';
import './Business.css';

const EMPTY = toForm();
const welcome = (name) => `નમસ્તે ${name},\n\nતમારી દુકાનનું Deal360 એકાઉન્ટ બની ગયું છે.\n\nએપ ડાઉનલોડ કરો અને આ જ મોબાઇલ નંબરથી OTP વડે લૉગિન કરો:\nhttps://play.google.com/store/apps/details?id=in.deal360.app\n\nકોઈ મદદ જોઈએ તો આ નંબર પર જવાબ આપો.\n\nટીમ Deal360`;

const WAYS_OUT = '.nav-side a, .nav-tabs a, .nav-bar a, .nav-side button, .nav-round[aria-label="Back"]';
/** Warns before a page with changes that are not saved is closed, or left through the menu or the back button. */
export const useLeaveGuard = (dirty) => {
  useEffect(() => {
    if (!dirty) return undefined;
    const stop = (e) => { e.preventDefault(); e.returnValue = ''; };
    const ask = (e) => {
      const way = e.target.closest?.(WAYS_OUT);
      if (!way || (way.tagName === 'BUTTON' && !/Back|Log out/.test(way.getAttribute('aria-label') || way.textContent))) return;
      if (!window.confirm('Leave this page? What you typed is not saved.')) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener('beforeunload', stop);
    document.addEventListener('click', ask, true);
    return () => { window.removeEventListener('beforeunload', stop); document.removeEventListener('click', ask, true); };
  }, [dirty]);
};

function BusinessAddPage({ token, allowedActions }) {
  const can = (code) => allowedActions.has(code);
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState({ step: 'none', code: '', note: '', wait: 0 }); // none, sent, done
  const canLive = can('ADMIN_BUSINESS_APPROVE');
  const canPlan = can('ADMIN_SUBSCRIPTION_PLANS_CREATE');
  const [noOtp, setNoOtp] = useState(canLive); // the owner is not with us
  const [plans, setPlans] = useState([]);
  const [planId, setPlanId] = useState('');
  const [months, setMonths] = useState('');
  const chosen = plans.find((plan) => String(plan.id) === planId);
  const times = planTimes(chosen);
  const finished = useRef({}); // the steps after the account that must not be done twice
  const [again, setAgain] = useState('');
  const [terms, setTerms] = useState(false);
  const [known, setKnown] = useState({ business: [], users: [] });
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState('');
  const [madeId, setMadeId] = useState(null); // the account is made, the details may still have to be saved
  const [done, setDone] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const places = usePlaces(token, form.stateCode);
  const canUsers = can('ADMIN_USERS_READ');

  useEffect(() => {
    fetchPeople(token, 'business').then((res) => setKnown((old) => ({ ...old, business: res?.data || [] }))).catch(() => {});
    if (canUsers) fetchPeople(token, 'users').then((res) => setKnown((old) => ({ ...old, users: res?.data || [] }))).catch(() => {});
  }, [token, canUsers]);
  useEffect(() => {
    if (canPlan) listSubscriptionPlans(token).then((res) => setPlans((res?.data?.plans || []).filter(canGivePlan))).catch(() => {});
  }, [token, canPlan]);
  useEffect(() => {
    if (!otp.wait) return undefined;
    const timer = setTimeout(() => setOtp((old) => ({ ...old, wait: old.wait - 1 })), 1000);
    return () => clearTimeout(timer);
  }, [otp.wait]);

  const change = (changes) => {
    setForm((old) => ({ ...old, ...(typeof changes === 'function' ? changes(old) : changes) }));
    if (typeof changes !== 'function') setErrors((old) => ({ ...old, ...Object.fromEntries(Object.keys(changes).map((key) => [key, undefined])) }));
  };
  const complete = PHONE.test(phone);
  const shop = complete && known.business.find((row) => row.phone === phone && (row.shopName || row.name));
  const user = complete && !shop && known.users.find((row) => row.phone === phone);
  const dirty = !done && (!!phone || changedKeys(EMPTY, form).length > 0);
  useLeaveGuard(dirty);

  const sendOtp = async () => {
    setBusy('otp');
    try {
      await sendBusinessCreateOtp(token, phone);
      setOtp({ step: 'sent', code: '', note: '', wait: 30 });
    } catch (error) {
      setOtp((old) => ({ ...old, note: error.message }));
    }
    setBusy('');
  };
  const checkOtp = async () => {
    setBusy('otp');
    try {
      await verifyBusinessCreateOtp(token, phone, otp.code);
      setOtp({ step: 'done', code: '', note: '', wait: 0 });
      setErrors((old) => ({ ...old, phone: undefined }));
    } catch (error) {
      setOtp((old) => ({ ...old, note: error.message }));
    }
    setBusy('');
  };

  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    const changed = changedKeys(EMPTY, form);
    const found = mistakes(form, ['ownerName', ...changed]);
    if (!madeId && noOtp) {
      if (!complete) found.phone = 'Write the 10 digits of the mobile number';
      else if (shop || user) found.phone = shop ? 'This number already has a business.' : 'This number already uses the app. Check it with an OTP.';
      else if (again !== phone) found.again = again ? 'The two numbers are not the same' : 'Write the number once more';
    } else if (!madeId && otp.step !== 'done') found.phone = 'Check the mobile number with an OTP first';
    if (canPlan && plans.length && !planId) found.plan = 'Choose a plan';
    if (times && !months) found.months = 'Choose how long it runs';
    if (!noOtp && !terms) found.terms = 'Ask the owner and tick this';
    setErrors(found);
    setProblem('');
    if (Object.keys(found).length) {
      setProblem(`Please check: ${Object.keys(found).map((key) => ({ phone: 'Mobile number', again: 'Mobile number again', plan: 'Plan', months: 'How long', terms: 'Terms' }[key] || LABELS[key])).join(', ')}`);
      return;
    }
    setBusy('save');
    let id = madeId;
    try {
      if (!id) {
        id = await createAccount(token, phone, form, noOtp);
        setMadeId(id);
      }
      if (changed.some((key) => !['ownerName', 'businessName', 'industry', 'businessSegment'].includes(key))) await saveBusiness(token, id, {}, form, changed, false);
      if (canPlan && Number(planId) && !finished.current.plan) {
        await assignSubscriptionPlan(token, { user_id: Number(id), plan_id: Number(planId), ...(times ? { selected_duration_months: Number(months) } : {}) });
        finished.current.plan = true;
      }
      if (canLive && !finished.current.live) {
        await makeShopLive(token, id);
        finished.current.live = true;
      }
      setDone(true);
      window.scrollTo(0, 0);
      if (canLive && can('ADMIN_PRODUCTS_CREATE')) {
        navigate(`/admin/products/quick-add?businessId=${id}&from=excel`, { state: { added: { id: String(id), name: form.businessName.trim(), message: whatsAppUrl(phone, (noOtp ? confirmMessage : welcome)(form.ownerName.trim())) } } });
      }
    } catch (error) {
      setProblem(id ? `The account is made, but this is left: ${error.message}. Correct it and save again.` : error.message);
    }
    setBusy('');
  };

  const cityText = useMemo(() => [form.industry, places.cityName(form.cityCode)].filter(Boolean).join(', '), [form.industry, form.cityCode, places]);
  const cards = { token, form, errors, onChange: change };

  if (done) {
    const next = [
      can('ADMIN_PRODUCTS_CREATE') && [`/admin/products/quick-add?businessId=${madeId}`, 'Add many products', 'From WhatsApp or Excel'],
      can('ADMIN_PRODUCTS_CREATE') && [`/admin/products/create?businessId=${madeId}`, 'Add a product', 'The shop is already chosen'],
      can('ADMIN_CATALOG_MANAGER_READ') && [`/admin/services/create?businessId=${madeId}`, 'Add a service', 'The shop is already chosen'],
      [`/admin/businesses/${madeId}`, 'Open the business', 'KYC, plan and orders'],
    ].filter(Boolean);
    return (
      <div className="bf bf-done">
        <h1>{`${form.businessName.trim()} is added`}</h1>
        <p>{`${form.ownerName.trim()} can log in to the app with ${phone} and an OTP.`}</p>
        <ul>
          <li><a href={whatsAppUrl(phone, (noOtp ? confirmMessage : welcome)(form.ownerName.trim()))} target="_blank" rel="noopener noreferrer"><b>Send the app link</b><small>On WhatsApp. The message is ready.</small><WhatsAppIcon /></a></li>
          {next.map(([to, name, sub]) => <li key={to}><Link to={to}><b>{name}</b><small>{sub}</small></Link></li>)}
        </ul>
        <button type="button" className="bf-plain" onClick={() => { setForm(EMPTY); setPhone(''); setOtp({ step: 'none', code: '', note: '', wait: 0 }); setTerms(false); setNoOtp(canLive); setAgain(''); setPlanId(''); setMonths(''); finished.current = {}; setMadeId(null); setDone(false); }}>Add another business</button>
      </div>
    );
  }

  const phoneNote = errors.phone || otp.note || (shop ? 'This number already has a business.' : user ? `Already uses the app${user.name ? ` as ${user.name}` : ''}. ${noOtp ? 'Check it with an OTP.' : 'The same account becomes a business.'}` : complete && known.business.length && (known.users.length || !canUsers) ? 'New number, no business yet' : '');
  return (
    <form className="bf" onSubmit={save} noValidate>
      <header><h1>Add business</h1><p>Mobile number, owner name and shop name are enough to start.</p></header>
      <div className="bf-two">
        <div className="bf-col">
          <section className="bf-card">
            <h2>Owner</h2>
            <div className="bf-grid">
              <div className="bf-field">
                <label htmlFor="bf-phone">Mobile number</label>
                <div className="bf-otp">
                  <input id="bf-phone" type="tel" inputMode="numeric" autoComplete="off" value={phone} readOnly={otp.step === 'done' || !!madeId} aria-invalid={!!errors.phone} aria-describedby="bf-phone-note"
                    onChange={(e) => { setPhone(e.target.value.replace(/\D/g, '').slice(-10)); setOtp({ step: 'none', code: '', note: '', wait: 0 }); setErrors((old) => ({ ...old, phone: undefined })); }} />
                  {!noOtp && (otp.step === 'done' ? !madeId && <button type="button" onClick={() => setOtp({ step: 'none', code: '', note: '', wait: 0 })}>Change</button>
                    : <button type="button" disabled={!complete || !!shop || !!busy || otp.wait > 0} onClick={sendOtp}>{otp.wait > 0 ? `Again in ${otp.wait}s` : otp.step === 'sent' ? 'Send again' : 'Send OTP'}</button>)}
                </div>
                {otp.step === 'sent' && (
                  <div className="bf-otp">
                    <input aria-label="OTP" inputMode="numeric" autoComplete="one-time-code" placeholder="OTP from the owner" value={otp.code} autoFocus
                      onChange={(e) => setOtp((old) => ({ ...old, code: e.target.value.replace(/\D/g, '').slice(0, 6), note: '' }))}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (otp.code.length >= 4 && !busy) checkOtp(); } }} />
                    <button type="button" disabled={otp.code.length < 4 || !!busy} onClick={checkOtp}>Check OTP</button>
                  </div>
                )}
                <small id="bf-phone-note" className={errors.phone || otp.note || shop || (user && noOtp) ? 'is-bad' : 'is-good'}>
                  {otp.step === 'done' && !errors.phone ? 'Mobile number checked' : phoneNote}{shop && !errors.phone && !otp.note && <> <Link to={`/admin/businesses/${shop.userId}`}>{`Open ${shop.shopName || shop.name}`}</Link></>}
                </small>
              </div>
              {noOtp && (
                <div className="bf-field">
                  <label htmlFor="bf-again">Mobile number again</label>
                  <input id="bf-again" type="tel" inputMode="numeric" autoComplete="off" value={again} readOnly={!!madeId} aria-invalid={!!errors.again} onPaste={(e) => e.preventDefault()}
                    onChange={(e) => { setAgain(e.target.value.replace(/\D/g, '').slice(0, 10)); setErrors((old) => ({ ...old, again: undefined })); }} />
                  {errors.again ? <small className="is-bad">{errors.again}</small> : complete && again === phone && <small className="is-good">Same number</small>}
                </div>
              )}
              <Field {...cards} name="ownerName" maxLength={80} />
              {canLive && otp.step !== 'done' && !madeId && (
                <label className="bf-tick is-wide"><input type="checkbox" checked={!noOtp} onChange={(e) => { setNoOtp(!e.target.checked); setAgain(''); setOtp({ step: 'none', code: '', note: '', wait: 0 }); setErrors((old) => ({ ...old, phone: undefined, again: undefined, terms: undefined })); }} />
                  <span>The owner is with me, check the number with an OTP</span></label>
              )}
              {!noOtp && <label className="bf-tick is-wide"><input type="checkbox" checked={terms} aria-invalid={!!errors.terms} onChange={(e) => { setTerms(e.target.checked); setErrors((old) => ({ ...old, terms: undefined })); }} />
                <span>The owner has accepted the terms and conditions of Deal360{errors.terms && <small className="is-bad">{errors.terms}</small>}</span></label>}
            </div>
          </section>
          <ShopCard {...cards} places={places} />
          {canPlan && plans.length > 0 && (
            <section className="bf-card">
              <h2>Plan</h2>
              <div className="bf-grid">
                <div className="bf-field">
                  <label htmlFor="bf-plan">Which plan</label>
                  <select id="bf-plan" value={planId} aria-invalid={!!errors.plan} onChange={(e) => { setPlanId(e.target.value); setMonths(''); setErrors((old) => ({ ...old, plan: undefined, months: undefined })); }}>
                    <option value="">Choose</option>
                    {plans.map((plan) => <option key={plan.id} value={plan.id}>{planTimes(plan) ? plan.plan_name : `${plan.plan_name}, ${rupees(plan.price)}, ${plan.duration_months} months`}</option>)}
                    <option value="none">No plan now</option>
                  </select>
                  <small className={errors.plan ? 'is-bad' : ''}>{errors.plan || (planId === 'none' ? 'Products go in only after a plan is given' : 'No money is taken here')}</small>
                </div>
                {times && (
                  <div className="bf-field">
                    <label htmlFor="bf-months">How long</label>
                    <select id="bf-months" value={months} aria-invalid={!!errors.months} onChange={(e) => { setMonths(e.target.value); setErrors((old) => ({ ...old, months: undefined })); }}>
                      <option value="">Choose</option>
                      {times.map(([n, label]) => <option key={n} value={n}>{label}</option>)}
                    </select>
                    <small className={errors.months ? 'is-bad' : ''}>{errors.months || 'Starts today and stops by itself at the end'}</small>
                  </div>
                )}
              </div>
            </section>
          )}
          <KycFold {...cards} tag="Later" />
          <BankFold {...cards} tag="Later" />
          <MoreFold {...cards} tag="Later" />
        </div>
        <aside className="bf-col">
          <section className="bf-card">
            <h2>How it looks in the app</h2>
            <div className="bf-look">{form.logo ? <img src={form.logo} alt="" /> : <i aria-hidden="true">{initialsOf(form.businessName) || '?'}</i>}<span><b>{form.businessName || 'Shop name'}</b><small>{cityText || 'Industry, city'}</small></span></div>
          </section>
          <section className="bf-card bf-next">
            <h2>After you save</h2>
            <ol>
              <li><b>Account is made</b><small>{complete ? `They log in with ${phone} and an OTP` : 'They log in with the mobile number and an OTP'}</small></li>
              <li><b>{canLive ? 'The shop is live' : 'Add a product or service'}</b><small>{canLive ? 'Then you add the products from Excel' : 'The shop is already chosen'}</small></li>
              <li><b>You send them the app link</b><small>On WhatsApp, one tap</small></li>
            </ol>
          </section>
        </aside>
      </div>
      <footer className="bf-bar">
        <p className={problem ? 'is-bad' : ''} role={problem ? 'alert' : undefined}>{problem || (dirty ? 'Not saved yet' : '')}{problem && madeId && <> <Link to={`/admin/businesses/${madeId}`}>Open the business</Link></>}</p>
        <button type="button" className="bf-plain" onClick={() => (dirty && !madeId ? setLeaving(true) : navigate('/admin/businesses'))}>Cancel</button>
        <button type="submit" className="bf-main" disabled={!!busy}>{busy === 'save' ? 'Saving…' : madeId ? 'Save details' : 'Add business'}</button>
      </footer>
      <ConfirmDialog open={leaving} title="Leave this page?" message="What you typed is not saved." confirmLabel="Leave" cancelLabel="Stay" variant="danger" onConfirm={() => navigate('/admin/businesses')} onCancel={() => setLeaving(false)} />
    </form>
  );
}

export default BusinessAddPage;
