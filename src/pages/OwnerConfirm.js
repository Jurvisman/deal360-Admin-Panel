// A shop that our team made without the owner's OTP.
import { useState } from 'react';
import { changeOwnerNumber, confirmOwner, makeShopLive, sendOwnerOtp } from '../services/adminApi';
import { PHONE } from './businessForm';
import { Dialog, WhatsAppIcon, whatsAppUrl } from './leadParts';

export const confirmMessage = (name) => `નમસ્તે ${name},\n\nઅમારી ટીમે તમારી દુકાન Deal360 પર બનાવી છે.\n\n1. એપ ડાઉનલોડ કરો:\nhttps://play.google.com/store/apps/details?id=in.deal360.app\n2. આ જ મોબાઇલ નંબરથી OTP વડે લૉગિન કરો\n3. દુકાન જુઓ અને "Yes, this is my shop" દબાવો\n\nટીમ Deal360`;

const digits = (text, length) => text.replace(/\D/g, '').slice(0, length);

const OtpDialog = ({ token, userId, phone, onClose, onDone }) => {
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const run = async (call, then) => {
    setBusy(true); setProblem('');
    try { await call(); then(); } catch (error) { setProblem(error.message); }
    setBusy(false);
  };
  return (
    <Dialog label="Confirm with an OTP" className="t20l-box" onClose={onClose}>
      <div className="bf-dialog">
        <h2>Confirm with an OTP</h2>
        <p>{sent ? `The OTP is sent to ${phone}. Ask the owner for it.` : `Do this when the owner says the shop is theirs and accepts the terms of Deal360. The OTP goes to ${phone}.`}</p>
        {sent && <label>OTP from the owner<input className="bf-reason" type="text" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(digits(e.target.value, 6))} /></label>}
        {problem && <p className="bf-bad" role="alert">{problem}</p>}
        <footer>
          <button type="button" className="bf-plain" onClick={onClose}>Cancel</button>
          {sent ? <button type="button" className="bf-main" disabled={busy || code.length < 4} onClick={() => run(() => confirmOwner(token, userId, code), () => onDone('The owner has confirmed the shop'))}>{busy ? 'Checking…' : 'Confirm'}</button>
            : <button type="button" className="bf-main" disabled={busy} onClick={() => run(() => sendOwnerOtp(token, userId), () => setSent(true))}>{busy ? 'Sending…' : 'Send OTP'}</button>}
        </footer>
      </div>
    </Dialog>
  );
};

const NumberDialog = ({ token, userId, onClose, onDone }) => {
  const [number, setNumber] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const save = async () => {
    setBusy(true); setProblem('');
    try { await changeOwnerNumber(token, userId, number); onDone(`The mobile number is ${number} now`); } catch (error) { setProblem(error.message); setBusy(false); }
  };
  return (
    <Dialog label="Correct the mobile number" className="t20l-box" onClose={onClose}>
      <div className="bf-dialog">
        <h2>Correct the mobile number</h2>
        <label>Mobile number<input className="bf-reason" type="tel" inputMode="numeric" autoComplete="off" value={number} onChange={(e) => setNumber(digits(e.target.value, 10))} /></label>
        <label>Mobile number again<input className="bf-reason" type="tel" inputMode="numeric" autoComplete="off" value={again} onPaste={(e) => e.preventDefault()} onChange={(e) => setAgain(digits(e.target.value, 10))} /></label>
        {again.length === 10 && again !== number && <p className="bf-bad">The two numbers are not the same</p>}
        {problem && <p className="bf-bad" role="alert">{problem}</p>}
        <footer><button type="button" className="bf-plain" onClick={onClose}>Cancel</button><button type="button" className="bf-main" disabled={busy || !PHONE.test(number) || number !== again} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></footer>
      </div>
    </Dialog>
  );
};

/** What to do now, on the page of the business. */
const OwnerConfirm = ({ token, userId, phone, ownerName, owner, canChange, onDone }) => {
  const [dialog, setDialog] = useState('');
  const [problem, setProblem] = useState('');
  const denied = owner.state === 'DENIED';
  const live = owner.state === 'LIVE';
  const close = () => setDialog('');
  const finish = (text) => { close(); onDone(text); };
  const goLive = async () => {
    setDialog('busy'); setProblem('');
    try { await makeShopLive(token, userId); finish('The shop is live'); } catch (error) { setProblem(error.message); setDialog(''); }
  };
  return (
    <section className="bf-card bf-todo bf-owner">
      <div>
        <b>{denied ? 'The person with this number says the shop is not theirs' : live ? 'The owner has not logged in yet' : 'This shop is not live yet'}</b>
        <small className={problem ? 'is-bad' : ''} role={problem ? 'alert' : undefined}>{problem || (denied ? 'Buyers do not see it. Put in the right mobile number.' : `${live ? 'The shop is live.' : 'Buyers do not see it.'}${owner.madeBy ? ` Made without OTP by ${owner.madeBy}.` : ''}`)}</small>
      </div>
      <nav aria-label="Owner">
        {canChange && !denied && !live && <button type="button" className="bf-main" disabled={dialog === 'busy'} onClick={goLive}>{dialog === 'busy' ? 'Making it live…' : 'Make live now'}</button>}
        {live && <a className="bf-main is-wa" href={whatsAppUrl(phone, confirmMessage(ownerName))} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />Send the link</a>}
        {canChange && !denied && <button type="button" className="bf-plain" onClick={() => setDialog('otp')}>Confirm with OTP</button>}
        {canChange && <button type="button" className={denied ? 'bf-main' : 'bf-plain'} onClick={() => setDialog('number')}>Correct number</button>}
      </nav>
      {dialog === 'otp' && <OtpDialog token={token} userId={userId} phone={phone} onClose={close} onDone={finish} />}
      {dialog === 'number' && <NumberDialog token={token} userId={userId} onClose={close} onDone={finish} />}
    </section>
  );
};

export default OwnerConfirm;
