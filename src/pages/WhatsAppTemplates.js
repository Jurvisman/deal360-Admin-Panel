// The WhatsApp messages of our team. Clicking a WhatsApp button asks which one to send; WhatsApp then opens with it typed in.
import { useState } from 'react';
import { Dialog, WhatsAppIcon, savedMessage, waLink } from './leadParts';
import './Top20Leads.css';
import './MetaLeads.css';
import './Crm.css';

const KEYS = { known: 'deal360_known_templates', unknown: 'deal360_unknown_templates' }; // kept in this browser only
export const JOIN_TOP20 = 'top20'; // asks people to join the contest, so it is not for shops that already did

const PRODUCT = `Namaste {name} 🙏
Tamari products Deal360 par ame muki aapishu.
Darek product mate aatli details moklo:

1. Product nu naam:
2. Brand (hoy to):
3. Category (jem ke kurti, shoes, oil):
4. MRP: ₹
5. Selling price: ₹
6. GST: % (price ma included che ke alag?)
7. Stock (ketla piece):
8. Size / colour (hoy to):
9. Weight (packing sathe):
10. Product vishe 1-2 line:

📷 Darek product na 3-4 clear photo moklo.

Vadhare products hoy to Excel athva price list pan mokli shako cho.
– Team Deal360`;

const SERVICE = `Namaste {name} 🙏
Tamari service Deal360 par ame muki aapishu.
Aatli details moklo:

1. Service nu naam:
2. Category:
3. Price: ₹ (ek visit, kalak ke aakha kaam ni?)
4. GST: % (lagto hoy to)
5. Ketlo samay lage:
6. Kya service aapo cho (city / area):
7. Customer na ghare ke tamari dukane:
8. Price ma shu shu aave:

📷 Tamara kaam na 3-4 clear photo moklo.
– Team Deal360`;

const PRODUCT_REMINDER = `Namaste {name} 🙏
Deal360 Top 20 ma dukan register karva badal aabhar.

Tamari products ni details haju amne mali nathi. Tame moklo, ame Deal360 par muki aapishu. Pachhi grahako tamari products online joi shakse.

Khali 5 products thi sharu karo. Darek product mate:
1. Product nu naam
2. MRP ane selling price
3. Ketla piece stock ma che
4. 2-3 clear photo

Aa badhu ahi WhatsApp par j mokli do.
Madad joie to "HELP" lakho, ame call karishu.
– Team Deal360`;

// The first one keeps the text the team had before there were several messages.
const firstTemplates = (unknown) => (unknown
  ? [{ id: 'intro', name: 'Introduction', text: savedMessage(true) }]
  : [{ id: JOIN_TOP20, name: 'Top 20 and launch', text: savedMessage() }, { id: 'reminder', name: 'Top 20 product reminder', text: PRODUCT_REMINDER }, { id: 'product', name: 'Product details', text: PRODUCT }, { id: 'service', name: 'Service details', text: SERVICE }]);

export const readTemplates = (unknown = false) => {
  try {
    const list = JSON.parse(localStorage.getItem(unknown ? KEYS.unknown : KEYS.known));
    if (Array.isArray(list)) return list.filter((one) => one?.id && one.name && one.text);
  } catch { /* storage is blocked or the text is broken: the first messages */ }
  return firstTemplates(unknown);
};

const keepTemplates = (list, unknown) => {
  try {
    localStorage.setItem(unknown ? KEYS.unknown : KEYS.known, JSON.stringify(list));
    return '';
  } catch {
    return 'This browser could not save the messages. They work until you close this box.';
  }
};

// A list lead has often only a shop name.
const nameOf = (lead) => lead.name || lead.shopName || '';
const filled = (text, lead) => text.replace(/ ?\{name\}/g, nameOf(lead) ? ` ${nameOf(lead)}` : '').trim();

/** One message to choose, with a Send button. Also used in the box of a Top 20 shop. */
export const TemplateCard = ({ template, lead, onOpened }) => (
  <section className="t20w-card">
    <div>
      <span><b>{template.name}</b></span>
      <a className="t20w-btn" href={waLink({ phone: lead.phone, name: nameOf(lead) }, template.text)} target="_blank" rel="noopener noreferrer" aria-label={`Send: ${template.name}`} onClick={onOpened}><WhatsAppIcon />Send</a>
    </div>
    <p>{filled(template.text, lead)}</p>
  </section>
);

const Form = ({ template, onSave, onDelete, onBack }) => {
  const [name, setName] = useState(template.name);
  const [text, setText] = useState(template.text);
  const [sure, setSure] = useState(false);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave({ ...template, name: name.trim(), text: text.trim() }); }}>
      <h2>{template.id ? 'Change message' : 'New message'}</h2>
      <label className="t20w-edit">Name, only you see it
        <input className="ml-text" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="For example: Demo reminder" />
      </label>
      <label className="t20w-edit">Message
        <textarea className="ml-text" rows={11} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <p className="ml-hint">{'{name}'} becomes the name of the lead.</p>
      <div className="t20l-result-act">
        {template.id && <button type="button" className={`t20l-plain ${sure ? 'wt-sure' : ''}`} onClick={() => (sure ? onDelete(template.id) : setSure(true))}>{sure ? 'Yes, delete it' : 'Delete'}</button>}
        <button type="button" className="t20l-plain" onClick={onBack}>Back</button>
        <button className="t20l-main" disabled={!name.trim() || !text.trim()}>Save</button>
      </div>
    </form>
  );
};

/** With a `lead`: choose which message to send. Without: only change the messages. */
const WhatsAppTemplates = ({ lead, unknown = false, onOpened, onClose }) => {
  const [list, setList] = useState(() => readTemplates(unknown));
  const [managing, setManaging] = useState(!lead);
  const [editing, setEditing] = useState(null);
  const [err, setErr] = useState('');

  const put = (next) => {
    setList(next);
    setErr(keepTemplates(next, unknown));
    setEditing(null);
  };
  const save = (one) => put(one.id ? list.map((old) => (old.id === one.id ? one : old)) : [...list, { ...one, id: `t${Date.now()}` }]);
  const sent = () => {
    onOpened?.();
    window.setTimeout(onClose, 0); // after the browser has opened WhatsApp
  };

  let body;
  if (editing) {
    body = <Form template={editing} onSave={save} onDelete={(id) => put(list.filter((one) => one.id !== id))} onBack={() => setEditing(null)} />;
  } else if (managing) {
    body = (
      <>
        <header className="t20w-head">
          <div><h2>{unknown ? 'Messages for unknown leads' : 'WhatsApp messages'}</h2><small>Saved on this device.</small></div>
          <button type="button" className="t20l-x" aria-label="Close" onClick={onClose}>✕</button>
        </header>
        <ul className="wt-list">
          {list.map((one) => <li key={one.id}><button type="button" onClick={() => setEditing(one)}><b>{one.name}</b><small>{one.text}</small><span>Change</span></button></li>)}
        </ul>
        {!list.length && <p className="ml-hint">No messages yet.</p>}
        {err && <p className="t20l-err" role="alert">{err}</p>}
        <div className="t20l-result-act">
          {lead && <button type="button" className="t20l-plain" onClick={() => setManaging(false)}>Back</button>}
          <button type="button" className="t20l-main" onClick={() => setEditing({ name: '', text: '' })}>Add message</button>
        </div>
      </>
    );
  } else {
    body = (
      <>
        <header className="t20w-head">
          <div><h2>Which message?</h2><small>{[lead.shopName || lead.name, lead.phone].filter(Boolean).join(', ')}</small></div>
          <button type="button" className="t20l-x" aria-label="Close" onClick={onClose}>✕</button>
        </header>
        {lead.paid && <p className="crm-paid wt-paid">This person already bought a plan. Do not send a message that sells it again.</p>}
        {list.map((one) => <TemplateCard key={one.id} template={one} lead={lead} onOpened={sent} />)}
        <section className="t20w-card">
          <div>
            <span><b>Empty chat</b><small>Type your own message</small></span>
            <a className="t20w-btn is-plain" href={waLink(lead, '')} target="_blank" rel="noopener noreferrer" onClick={sent}>Open</a>
          </div>
        </section>
        {err && <p className="t20l-err" role="alert">{err}</p>}
        <button type="button" className="t20w-change" onClick={() => setManaging(true)}>Add or change messages</button>
      </>
    );
  }
  return <Dialog label="WhatsApp message" className="t20l-box" onClose={onClose}>{body}</Dialog>;
};

export default WhatsAppTemplates;
