// "What is this follow-up for?" One text for each person, like "MPOS, Get photos, Shop is closed till Monday".
import { useState } from 'react';

export const REASONS = ['Marketplace', 'MPOS', 'ERP', 'Get photos', 'Get item list'];
const CLOSED = ['DONE', 'NOT_INTERESTED'];
const split = (value) => {
  const parts = (value || '').split(', ');
  return { chosen: REASONS.filter((reason) => parts.includes(reason)), other: parts.filter((part) => !REASONS.includes(part)).join(', ') };
};
const join = (chosen, other) => [...REASONS.filter((reason) => chosen.includes(reason)), other].filter(Boolean).join(', ');

/** Only an open lead with a call to make has a follow-up. */
export const hasFollowUp = ({ status, nextFollowUpOn }) => !CLOSED.includes(status) && (status === 'FOLLOW_UP' || !!nextFollowUpOn);
export const reasonOf = (lead) => (hasFollowUp(lead) && lead.followUpFor) || '';
export const isFor = (lead, reason) => split(reasonOf(lead)).chosen.includes(reason);
/** A call that was not received gets its date by itself, so there the reason can wait. */
export const reasonMissing = (f) => hasFollowUp(f) && f.status !== 'NO_ANSWER' && !(f.followUpFor || '').trim();
export const REASON_ERROR = 'Choose what the follow-up is for';

function FollowUpFor({ value, onChange }) {
  const { chosen, other } = split(value);
  const [writing, setWriting] = useState(!!other);
  const toggle = (reason) => onChange(join(chosen.includes(reason) ? chosen.filter((one) => one !== reason) : [...chosen, reason], other));
  const toggleOther = () => { if (writing) onChange(join(chosen, '')); setWriting(!writing); };

  return (
    <div className="fu-for" role="group" aria-label="What is the follow-up for?">
      <b>What is the follow-up for?</b>
      <div>
        {REASONS.map((reason) => <button type="button" key={reason} aria-pressed={chosen.includes(reason)} onClick={() => toggle(reason)}>{reason}</button>)}
        <button type="button" aria-pressed={writing} onClick={toggleOther}>Other</button>
      </div>
      {writing && <input aria-label="Write what it is for" value={other} onChange={(e) => onChange(join(chosen, e.target.value))} maxLength={120} placeholder="Like price list" autoFocus={!other} />}
    </div>
  );
}

export default FollowUpFor;
