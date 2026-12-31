// Shared by the CRM page and the Meta Leads page.
import { useEffect, useState } from 'react';
import { importMetaLeads } from '../services/adminApi';
import { decodeFile, isAdReport, readLeads } from './metaLeadFile';

export const STATUSES = { NEW: 'New', WHATSAPP_SENT: 'WhatsApp sent', NO_ANSWER: 'Call not received', CALLED: 'Called', FOLLOW_UP: 'Follow up', DEMO_SCHEDULED: 'Demo fixed', SETUP_IN_PROGRESS: 'Setup going on', SETUP_DONE: 'Setup done', DONE: 'Done', NOT_INTERESTED: 'Not interested' };
const MESSAGE_KEY = 'deal360_meta_lead_message'; // kept in this browser only

const DEFAULT_MESSAGE = `નમસ્તે {name},

Deal360 માં રસ દાખવવા બદલ આભાર.

Deal360 થી તમારી દુકાનનું બિલિંગ, સ્ટોક અને ઓનલાઇન ઓર્ડર, બધું મોબાઇલમાં મેનેજ થાય છે.

અમારું લોન્ચિંગ 1 જાન્યુઆરીએ છે. એ પહેલાં Top 20 માં દુકાન રજીસ્ટર કરો અને Marketplace + MPOS 1 વર્ષ ફ્રી જીતવાની તક મેળવો.

ફ્રી રજીસ્ટ્રેશન:
https://www.thedeal360.com/top20

સૌથી વધુ વોટ મેળવનાર 20 દુકાનો જીતશે. વોટિંગ 31 ડિસેમ્બર સુધી છે.

તમારી દુકાન શેની છે અને કયા વિસ્તારમાં છે?

ટીમ Deal360`;

// For people from an uploaded list, who never heard of Deal360.
const UNKNOWN_KEY = 'deal360_unknown_lead_message';
const FIRST_UNKNOWN = `નમસ્તે {name},

અમે Deal360 ટીમ છીએ.

Deal360 દુકાનદારો માટેની મોબાઇલ એપ છે. તેમાં બિલિંગ, સ્ટોક અને ઓનલાઇન ઓર્ડર એક જ જગ્યાએ મેનેજ થાય છે.

45 સેકન્ડનો વિડિયો જુઓ:
https://www.thedeal360.com/d360/reels/owners.mp4

વધુ જાણવું હોય તો "હા" લખીને જવાબ આપો.
વેબસાઇટ: https://www.thedeal360.com

મેસેજ ન જોઈતા હોય તો "ના" લખો, અમે ફરી મેસેજ નહીં કરીએ.

ટીમ Deal360`;

const firstMessage = (unknown) => (unknown ? FIRST_UNKNOWN : DEFAULT_MESSAGE);
export const savedMessage = (unknown = false) => {
  try {
    return localStorage.getItem(unknown ? UNKNOWN_KEY : MESSAGE_KEY) || firstMessage(unknown);
  } catch {
    return firstMessage(unknown);
  }
};

export const dateText = (value) => (value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const dateTimeText = (value) => (value ? new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
export const today = () => new Date().toLocaleDateString('en-CA'); // yyyy-mm-dd, local time
export const tomorrow = () => { const day = new Date(); day.setDate(day.getDate() + 1); return day.toLocaleDateString('en-CA'); };
export const isLate = (lead) => !!lead.nextFollowUpOn && lead.nextFollowUpOn < today() && !['DONE', 'NOT_INTERESTED'].includes(lead.status);
export const isDue = (lead) => !!lead.nextFollowUpOn && lead.nextFollowUpOn <= today() && !['DONE', 'NOT_INTERESTED'].includes(lead.status);
const fill = (message, lead) => message.replace(/ ?\{name\}/g, lead.name ? ` ${lead.name}` : '').trim();
// A phone opens the WhatsApp app. A computer opens WhatsApp Web directly, without the page that asks "Open WhatsApp?".
const isPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); // an iPad says it is a Mac
export const whatsAppUrl = (phone, text = '') => {
  const number = `91${String(phone).replace(/\D/g, '').slice(-10)}`;
  const message = encodeURIComponent(text);
  return isPhone() ? `https://wa.me/${number}?text=${message}` : `https://web.whatsapp.com/send?phone=${number}&text=${message}`;
};
export const waLink = (lead, message) => whatsAppUrl(lead.phone, fill(message, lead));

export const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.920v3a2 2 0 0 1-2.180 2 19.790 19.790 0 0 1-8.630-3.070 19.500 19.500 0 0 1-6-6 19.790 19.790 0 0 1-3.070-8.670A2 2 0 0 1 4.110 2h3a2 2 0 0 1 2 1.720c.127.960.361 1.903.7 2.810a2 2 0 0 1-.45 2.110L8.090 9.910a16 16 0 0 0 6 6l1.270-1.270a2 2 0 0 1 2.110-.45c.907.339 1.850.573 2.810.7A2 2 0 0 1 22 16.920Z" />
  </svg>
);

export const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
    <path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.1-1.3A10 10 0 1 0 12 2Zm0 18.2a8.200 8.200 0 0 1-4.200-1.150l-.3-.18-3 .8.8-2.950-.2-.3A8.200 8.200 0 1 1 12 20.200Zm4.500-6.100c-.25-.13-1.460-.72-1.690-.8-.22-.08-.39-.13-.55.12-.16.25-.63.8-.78.970-.14.160-.29.180-.53.060a6.700 6.700 0 0 1-3.350-2.930c-.25-.43.250-.4.720-1.340.080-.16.040-.3-.02-.42l-.76-1.830c-.2-.48-.4-.41-.55-.42h-.47a.9.900 0 0 0-.65.300 2.750 2.750 0 0 0-.86 2.040c0 1.200.88 2.370 1 2.530.12.160 1.730 2.640 4.190 3.700 1.560.670 2.170.730 2.950.610.470-.07 1.460-.6 1.660-1.170.21-.58.210-1.070.150-1.170-.06-.11-.22-.17-.47-.29Z" />
  </svg>
);

export const Dialog = ({ label, className, onClose, children }) => {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className={`t20l-back ${className.startsWith('t20l-box') ? 't20l-mid' : ''}`} role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`${className} t20l`} role="dialog" aria-modal="true" aria-label={label}>{children}</div>
    </div>
  );
};

/** The text that is already typed when WhatsApp opens. */
export const MessageBox = ({ message, unknown = false, onSave, onClose }) => {
  const [text, setText] = useState(message);
  return (
    <Dialog label="WhatsApp message" className="t20l-box" onClose={onClose}>
      <h2>WhatsApp message</h2>
      <p className="ml-hint">{'{name}'} becomes the name of the lead. The message is saved on this computer.</p>
      <textarea className="ml-text" rows={14} value={text} onChange={(e) => setText(e.target.value)} aria-label="Message" />
      <div className="t20l-result-act">
        <button type="button" className="t20l-plain" onClick={() => setText(firstMessage(unknown))}>Use first message</button>
        <button type="button" className="t20l-main" disabled={!text.trim()} onClick={() => onSave(text.trim())}>Save</button>
      </div>
    </Dialog>
  );
};

export const keepMessage = (text, unknown = false) => {
  try {
    localStorage.setItem(unknown ? UNKNOWN_KEY : MESSAGE_KEY, text);
    return { type: 'success', text: 'The message is saved.' };
  } catch {
    return { type: 'error', text: 'This browser could not save the message. It works until you close the page.' };
  }
};

/** Reads the file from Meta and saves the leads. Gives back what to tell the person. */
export const uploadMetaFile = async (token, file) => {
  if (/\.xlsx?$/i.test(file.name)) throw new Error('This is an Excel file. In Meta, download the leads as CSV.');
  const text = decodeFile(await file.arrayBuffer());
  if (isAdReport(text)) throw new Error('This file is the ad report (spend and reach). It has no leads in it. Download the leads from Leads Centre in Meta Business Suite.');
  const rows = readLeads(text);
  if (!rows.some((row) => row.phone)) throw new Error('No mobile number was found in this file. Upload the CSV exactly as Meta gives it, without opening it in Excel.');
  const { added, alreadyThere, unreadable } = (await importMetaLeads(token, rows)).data;
  const parts = [`${added} new ${added === 1 ? 'lead' : 'leads'} added.`];
  if (alreadyThere) parts.push(`${alreadyThere} already here.`);
  if (unreadable) parts.push(`${unreadable} left out: no proper Indian mobile number.`);
  return parts.join(' ');
};
