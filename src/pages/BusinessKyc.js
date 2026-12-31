// The KYC tab of a business: look at the papers, then approve or send back with a reason.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../components';
import { ENTITY, PAPERS, isPdf, lastFour, sameName } from './businessForm';

export const Rows = ({ rows }) => <dl className="bf-rows">{rows.filter((row) => row[1]).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;

const REASONS = ['Name does not match', 'Photo not clear', 'Wrong paper', 'Paper is missing'];
const NEEDED = ['aadhaarFrontDocUrl', 'aadhaarBackDocUrl', 'panDocUrl', 'bankProofDocUrl'];
const ending = (value) => lastFour(value).replace('e', 'E');
const checked = (done, yes = 'Checked online') => (done ? yes : 'Not checked online');

/** What the saved details say. A check without the needed details says so, and never turns green. */
export const checksOf = (p) => {
  const risk = p.kycRiskStatus || '';
  const gstNames = [p.gstTradeName, p.gstLegalName].filter(Boolean);
  const missing = PAPERS.filter(([key]) => (NEEDED.includes(key) || (key === 'gstDocUrl' && p.gstNumber)) && !p[key]).map(([, label]) => label);
  return [
    [!missing.length, missing.length ? 'Papers are missing' : 'All papers are here', missing.join(', ')],
    [!!p.aadhaarVerified, p.aadhaarVerified ? 'Aadhaar OTP is done' : 'Aadhaar is not checked by OTP', 'Look at the photo yourself'],
    [!!p.panVerified, p.panVerified ? 'PAN is checked online' : 'PAN is not checked online', p.businessPan || 'No PAN filled'],
    p.accountHolderName
      ? [[p.ownerName, p.businessName, ...gstNames].some((name) => sameName(name, p.accountHolderName)), [p.ownerName, p.businessName, ...gstNames].some((name) => sameName(name, p.accountHolderName)) ? 'Bank account is in their name' : 'Bank account has another name', `${p.accountHolderName}`]
      : [false, 'No bank account filled', ''],
    p.gstNumber && (gstNames.length
      ? [gstNames.some((name) => sameName(name, p.businessName)), gstNames.some((name) => sameName(name, p.businessName)) ? 'GST name and shop name are the same' : 'GST name and shop name are different', `${gstNames[0]}, ${p.businessName}`]
      : [false, 'GST number is not checked online', p.gstNumber]),
    p.gstPan && p.businessPan && p.gstPan !== p.businessPan && [false, 'PAN on the GST is different', `${p.gstPan}, ${p.businessPan}`],
    /PAN_DUPLICATE/.test(risk) && [false, 'Another business uses the same PAN', p.businessPan],
    /BANK_DUPLICATE/.test(risk) && [false, 'Another business uses the same bank account', lastFour(p.accountNumber)],
    /OPERATING_ADDRESS/.test(risk) && [false, 'Shop address is not the GST address', p.operatingAddress || p.address],
  ].filter(Boolean);
};

const detailsOf = (key, p) => ({
  aadhaarFrontDocUrl: [['Aadhaar', ending(p.aadhaar)], ['Owner', p.ownerName], ['OTP', checked(p.aadhaarVerified, 'Done')]],
  aadhaarBackDocUrl: [['Aadhaar', ending(p.aadhaar)], ['Address in the app', p.address]],
  panDocUrl: [['PAN', p.businessPan], ['Owner', p.ownerName], ['PAN check', checked(p.panVerified)]],
  gstDocUrl: [['GST number', p.gstNumber], ['Name on GST', p.gstTradeName || p.gstLegalName], ['Name in the app', p.businessName], ['GST check', checked(p.gstVerified)], ['GST address', p.gstRegisteredAddress]],
  udyamDocUrl: [['Udyam number', p.udyam], ['Name in the app', p.businessName], ['Udyam check', checked(p.udyamVerified)]],
  businessProofDocUrl: [['Name in the app', p.businessName], ['Business type', ENTITY[p.businessEntityType]]],
  addressProofDocUrl: [['Kind of paper', p.addressProofType?.replace(/_/g, ' ')], ['Address in the app', p.address], ['Pincode', p.postalCode]],
  bankProofDocUrl: [['Kind of paper', p.bankProofType?.replace(/_/g, ' ')], ['Name in the bank', p.accountHolderName], ['Bank', p.bankName], ['Account number', p.accountNumber], ['IFSC', p.ifscCode]],
}[key]);

const Paper = ({ url, label }) => (isPdf(url) ? <span className="bf-pdf">PDF</span> : <img src={url} alt={label} />);

function BusinessKyc({ profile: p, pending, approved, canEdit, canDecide, editTo, next, decide }) {
  const papers = PAPERS.filter(([key]) => p[key]);
  const [open, setOpen] = useState(papers[0]?.[0]);
  const [picked, setPicked] = useState([]);
  const [other, setOther] = useState(null); // null: "Other" is not chosen
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  useEffect(() => { setOpen(PAPERS.find(([key]) => p[key])?.[0]); setPicked([]); setOther(null); setProblem(''); }, [p.profileId]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = papers.find(([key]) => key === open) || papers[0];
  const reason = [...picked, other?.trim()].filter(Boolean).join('. ');
  const status = String(p.status || '').toUpperCase();
  const send = async (value) => {
    setAsking(false); setBusy(true); setProblem('');
    try { await decide(value, value === 'REJECTED' ? reason : null); setPicked([]); setOther(null); } catch (error) { setProblem(error.message); }
    setBusy(false);
  };

  return (
    <div className="bf-two">
      <div className="bf-col">
        <section className="bf-card">
          <h2>Papers</h2>
          {papers.length ? (
            <div className="bf-thumbs">
              {papers.map(([key, label]) => <button key={key} type="button" aria-pressed={key === shown[0]} onClick={() => setOpen(key)}><Paper url={p[key]} label="" /><b>{label}</b></button>)}
            </div>
          ) : <p className="bf-wait">No papers uploaded yet.</p>}
        </section>
        {shown && (
          <section className="bf-card">
            <h2>{shown[1]} <a href={p[shown[0]]} target="_blank" rel="noopener noreferrer">Full screen</a></h2>
            <div className="bf-paper"><a href={p[shown[0]]} target="_blank" rel="noopener noreferrer" aria-label={`Open ${shown[1]}`}><Paper url={p[shown[0]]} label={shown[1]} /></a><Rows rows={detailsOf(shown[0], p)} /></div>
          </section>
        )}
        <section className="bf-card">
          <h2>What they filled {canEdit && <Link to={editTo}>Edit</Link>}</h2>
          <Rows rows={[
            ['Business type', ENTITY[p.businessEntityType]], ['Owner', p.ownerName], ['PAN', p.businessPan], ['Aadhaar', ending(p.aadhaar)], ['GST', p.gstNumber || 'No GST number'],
            ['Udyam', p.udyam], ['Bank', [p.bankName, lastFour(p.accountNumber)].filter(Boolean).join(', ')], ['Name in the bank', p.accountHolderName], ['IFSC', p.ifscCode],
            ['Shop address', [p.address, p.cityName, p.postalCode].filter(Boolean).join(', ')],
          ]} />
        </section>
      </div>
      <aside className="bf-col">
        <section className="bf-card">
          <h2>{approved ? 'KYC is approved' : 'Before you approve'}</h2>
          {status === 'REJECTED' && <p className="bf-warn">{`Sent back: ${p.rejectionReason || 'no reason was written'}`}</p>}
          <ul className="bf-checks">
            {checksOf(p).map(([good, title, sub]) => <li key={title} className={good ? 'is-good' : ''}><i aria-label={good ? 'Good' : 'Look at this'}>{good ? '✓' : '!'}</i><span><b>{title}</b>{sub && <small>{sub}</small>}</span></li>)}
          </ul>
          {pending && !approved && <p className="bf-warn">{`${pending.plan_name || 'The plan'} is paid. It starts when you approve, and its days count from today.`}</p>}
          {canDecide && p.profileId && (
            <>
              <h3>If something is wrong</h3>
              <div className="bf-picks is-small">
                {REASONS.map((text) => <button key={text} type="button" aria-pressed={picked.includes(text)} onClick={() => setPicked((old) => (old.includes(text) ? old.filter((item) => item !== text) : [...old, text]))}>{text}</button>)}
                <button type="button" aria-pressed={other !== null} onClick={() => setOther(other === null ? '' : null)}>Other</button>
              </div>
              {other !== null && <textarea className="bf-reason" rows="2" aria-label="Reason" placeholder="Write the reason in easy words" value={other} onChange={(e) => setOther(e.target.value)} autoFocus />}
              {problem && <p className="bf-bad" role="alert">{problem}</p>}
              <div className="bf-decide">
                <button type="button" className="bf-plain is-bad" disabled={!reason || busy} onClick={() => send('REJECTED')}>Send back</button>
                {!approved && <button type="button" className="bf-main is-green" disabled={busy} onClick={() => setAsking(true)}>{busy ? 'Saving…' : 'Approve KYC'}</button>}
              </div>
              <p className="bf-small">{reason ? 'The shop sees this reason in the app.' : 'To send it back, choose a reason first.'}</p>
            </>
          )}
        </section>
        {next.length > 0 && (
          <section className="bf-card bf-todo"><div><b>{`${next.length} more KYC to check`}</b><small>{`Next: ${next[0].shopName || next[0].name || next[0].phone}`}</small></div><Link className="bf-plain" to={`/admin/businesses/${next[0].userId}?tab=kyc`}>Next</Link></section>
        )}
      </aside>
      <ConfirmDialog open={asking} title={`Approve the KYC of ${p.businessName || 'this shop'}?`} message={`${pending ? `${pending.plan_name || 'The paid plan'} starts now and MPOS opens for them. ` : ''}Everybody who has the app gets a notification that this shop joined Deal360. This cannot be taken back.`} confirmLabel="Approve KYC" onConfirm={() => send('VERIFIED')} onCancel={() => setAsking(false)} />
    </div>
  );
}

export default BusinessKyc;
