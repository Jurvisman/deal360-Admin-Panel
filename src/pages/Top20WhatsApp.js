// WhatsApp messages to the shops of the Top 20 contest. WhatsApp opens with the text typed in; the person presses Send there.
import { useState } from 'react';
import { WEBSITE_BASE_URL } from '../config/runtime';
import { Dialog, WhatsAppIcon, whatsAppUrl } from './leadParts';
import { JOIN_TOP20, TemplateCard, readTemplates } from './WhatsAppTemplates';

const KEY = 'deal360_top20_messages'; // kept in this browser only

const FIRST = {
  THANK_YOU: `નમસ્તે 🙏
Deal360 Top 20 માં {shop} રજીસ્ટર કરવા બદલ આભાર.
વોટ કેવી રીતે મેળવવા તેની માહિતી અમે તમને મોકલીશું.
કોઈ પ્રશ્ન હોય તો અહીં જ મેસેજ કરો.
– Team Deal360`,
  VOTE_GUIDE: `{shop} માટે વોટ આ રીતે મેળવો:
1. આ તમારી વોટિંગ લિંક છે: {link}
2. લિંક ગ્રાહકો, મિત્રો અને પરિવારને WhatsApp પર મોકલો
3. તમારા WhatsApp Status પર પણ મૂકો
4. તેઓ લિંક ખોલી, મોબાઇલ નંબર અને OTP નાખીને વોટ આપશે

વોટ ફ્રી છે. એક નંબરથી તમારી દુકાનને એક જ વોટ મળે.
છેલ્લી તારીખ: 31 ડિસેમ્બર, રાત્રે 11:59
– Team Deal360`,
};
const WINNER = 'Congratulations from Deal360! {shop} is winner #{rank} of the Top 20 contest. You get Marketplace + MPOS free for 1 year. See it here: {link}\n– Team Deal360';
const NAMES = { THANK_YOU: 'Thank you', VOTE_GUIDE: 'Vote guide' };
const SENT_AT = { THANK_YOU: 'thankYouAt', VOTE_GUIDE: 'voteGuideAt' };

const saved = () => {
  try {
    return { ...FIRST, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return FIRST;
  }
};

export const shopLink = (lead) => `${WEBSITE_BASE_URL}/top20/shop/${lead.slug}`;
const fill = (text, lead) => text
  .replaceAll('{shop}', () => lead.shopName || 'તમારી દુકાન')
  .replaceAll('{link}', () => shopLink(lead))
  .replaceAll('{rank}', () => lead.winnerRank);
const waLink = (lead, text) => whatsAppUrl(lead.phone, text);
const day = (value) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export const thanksWaits = (lead) => lead.type === 'SHOP' && lead.contest !== 'REJECTED' && !lead.thankYouAt;
export const guideWaits = (lead) => lead.contest === 'APPROVED' && !lead.voteGuideAt;

const Sent = ({ lead, kind }) => (lead[SENT_AT[kind]]
  ? <span><b>✓ {NAMES[kind]}</b> {day(lead[SENT_AT[kind]])}</span>
  : <span>{kind === 'VOTE_GUIDE' && !lead.contest ? 'Vote guide after OTP' : `${NAMES[kind]} not sent`}</span>);

/** The button in the list, with what was already opened for this shop. */
export const WhatsAppCell = ({ lead, onOpen }) => {
  if (lead.type !== 'SHOP') return <a className="t20w-btn" href={waLink(lead)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}><WhatsAppIcon />WhatsApp</a>;
  return (
    <div className="t20w-cell">
      <button type="button" title="Send on WhatsApp" aria-label={`WhatsApp ${lead.shopName || lead.phone}`} onClick={(e) => { e.stopPropagation(); onOpen(lead.id); }}><WhatsAppIcon /></button>
      <div>
        <Sent lead={lead} kind="THANK_YOU" />
        <Sent lead={lead} kind="VOTE_GUIDE" />
      </div>
    </div>
  );
};

/** Choose the message for one shop. `onOpened(kind)` remembers that WhatsApp was opened with it. */
export const WhatsAppBox = ({ lead, votingClosed, onOpened, onClose }) => {
  const [texts, setTexts] = useState(saved);
  const [draft, setDraft] = useState(null); // the texts while they are being changed
  const [err, setErr] = useState('');
  const [ours] = useState(() => readTemplates().filter((one) => one.id !== JOIN_TOP20)); // the messages of the CRM

  const keep = () => {
    const next = Object.fromEntries(Object.entries(draft).map(([kind, text]) => [kind, text.trim()]));
    setTexts(next);
    setDraft(null);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      setErr('');
    } catch {
      setErr('This browser could not save the messages. They work until you close this box.');
    }
  };

  if (draft) {
    return (
      <Dialog label="Change messages" className="t20l-box" onClose={onClose}>
        <h2>Change messages</h2>
        <p className="ml-hint">{'{shop}'} becomes the shop name and {'{link}'} its voting link. The messages are saved on this device.</p>
        {Object.entries(NAMES).map(([kind, name]) => (
          <label className="t20w-edit" key={kind}>{name}
            <textarea className="ml-text" rows={kind === 'VOTE_GUIDE' ? 9 : 5} value={draft[kind]} onChange={(e) => setDraft({ ...draft, [kind]: e.target.value })} />
          </label>
        ))}
        {!draft.VOTE_GUIDE.includes('{link}') && <p className="t20l-err" role="alert">Keep {'{link}'} in the vote guide, or the shop will not get its voting link.</p>}
        <div className="t20l-result-act">
          <button type="button" className="t20l-plain" onClick={() => setDraft(FIRST)}>Use first messages</button>
          <button type="button" className="t20l-main" disabled={!draft.THANK_YOU.trim() || !draft.VOTE_GUIDE.includes('{link}')} onClick={keep}>Save</button>
        </div>
      </Dialog>
    );
  }

  // Why the voting link cannot be sent now.
  let noGuide = '';
  if (lead.contest === 'REJECTED') noGuide = 'This shop is not on the website';
  else if (!lead.contest) noGuide = 'After the OTP, when the shop is on the website';
  else if (votingClosed) noGuide = 'Voting is closed';

  const card = (kind) => {
    const at = lead[SENT_AT[kind]];
    const blocked = kind === 'VOTE_GUIDE' ? noGuide : '';
    const text = fill(texts[kind], lead);
    return (
      <section className="t20w-card" key={kind}>
        <div>
          <span><b>{NAMES[kind]}</b><small className={at ? 't20l-ok' : ''}>{at ? `✓ Opened ${day(at)}` : blocked || 'Not sent yet'}</small></span>
          {!blocked && <a className={at ? 't20w-btn is-plain' : 't20w-btn'} href={waLink(lead, text)} target="_blank" rel="noopener noreferrer" aria-label={`${at ? 'Send again' : 'Send'}: ${NAMES[kind]}`} onClick={() => onOpened(kind)}>{at ? 'Send again' : <><WhatsAppIcon />Send</>}</a>}
        </div>
        {!blocked && <p>{text}</p>}
      </section>
    );
  };

  return (
    <Dialog label="WhatsApp message" className="t20l-box" onClose={onClose}>
      <header className="t20w-head">
        <div><h2>{lead.shopName || lead.phone}</h2><small>{[lead.name, lead.phone].filter(Boolean).join(', ')}</small></div>
        <button type="button" className="t20l-x" aria-label="Close" onClick={onClose}>✕</button>
      </header>
      {lead.winnerRank && (
        <section className="t20w-card">
          <div>
            <span><b>Winner</b><small>Winner #{lead.winnerRank}</small></span>
            <a className="t20w-btn" href={waLink(lead, fill(WINNER, lead))} target="_blank" rel="noopener noreferrer" aria-label="Send: Winner"><WhatsAppIcon />Send</a>
          </div>
          <p>{fill(WINNER, lead)}</p>
        </section>
      )}
      {card('THANK_YOU')}
      {card('VOTE_GUIDE')}
      {ours.map((one) => <TemplateCard key={one.id} template={one} lead={lead} />)}
      <section className="t20w-card">
        <div>
          <span><b>Empty chat</b><small>Type your own message</small></span>
          <a className="t20w-btn is-plain" href={waLink(lead)} target="_blank" rel="noopener noreferrer">Open</a>
        </div>
      </section>
      {err && <p className="t20l-err" role="alert">{err}</p>}
      <button type="button" className="t20w-change" onClick={() => setDraft(texts)}>Change the contest messages</button>
    </Dialog>
  );
};
