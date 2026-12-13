/* Shared bits for the Deal360 ERP screens (ERP Shops, ERP Plans): labels, dates, feature groups. */

export const STATUS = {
  trial: { label: 'Free trial', tone: 'blue' },
  active: { label: 'Active', tone: 'green' },
  grace: { label: 'Grace (renew)', tone: 'amber' },
  readonly: { label: 'Read-only', tone: 'red' },
  blocked: { label: 'Blocked', tone: 'red' },
};

export const ACTIONS = {
  'shop.plan': 'Plan set',
  'shop.trial': 'Trial moved',
  'shop.addons': 'Add-ons changed',
  'shop.block': 'Blocked',
  'shop.unblock': 'Unblocked',
  'plan.update': 'Plan table changed',
};

/** feature code → group shown in the plan table and on a shop */
export const GROUPS = [
  { title: 'Limits', codes: ['outlets', 'godowns', 'staff'] },
  { title: 'Selling', codes: ['branchPrices', 'wholesale', 'creditSlips', 'loyalty', 'coupons'] },
  { title: 'Purchase & stock', codes: ['purchaseOrders', 'landedCost', 'batches', 'stockAudit', 'storeLayout'] },
  { title: 'Accounts & tax', codes: ['tally', 'profitReports', 'journal', 'otherIncome', 'brs', 'tds', 'rcm', 'expenseBudgets'] },
  {
    title: 'Branches & enterprise',
    codes: ['deliveryChallan', 'ewayEinvoice', 'manufacturing', 'hoDistribute', 'branchReorder', 'interstateBranch', 'franchise'],
  },
];

/** features in their groups; a feature no group knows goes under "Other" */
export function groupFeatures(features) {
  const byCode = Object.fromEntries((features || []).map((f) => [f.code, f]));
  const known = new Set(GROUPS.flatMap((g) => g.codes));
  const out = GROUPS.map((g) => ({ title: g.title, items: g.codes.map((c) => byCode[c]).filter(Boolean) }));
  const other = (features || []).filter((f) => !known.has(f.code));
  if (other.length) out.push({ title: 'Other', items: other });
  return out.filter((g) => g.items.length);
}

export const rupees = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

export const formatDate = (value) => {
  if (!value) return '-';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const formatDateTime = (value) => {
  if (!value) return '-';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

/** whole days from today to that date (negative = already over) */
export function daysLeft(value) {
  if (!value) return null;
  const end = new Date(value);
  if (Number.isNaN(end.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return Math.round((end - today) / 86400000);
}

/** "12 days left" / "ends today" / "ended 3 days ago" with a tone */
export function leftText(value) {
  const n = daysLeft(value);
  if (n == null) return null;
  if (n > 1) return { text: `${n} days left`, tone: n <= 7 ? 'soon' : 'ok' };
  if (n === 1) return { text: '1 day left', tone: 'soon' };
  if (n === 0) return { text: 'ends today', tone: 'soon' };
  return { text: `ended ${-n} day${n === -1 ? '' : 's'} ago`, tone: 'over' };
}

/** yyyy-mm-dd for a date input, n days from today */
export const dayFromNow = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

/** end of that day in India, as the ERP expects (ISO instant) */
export const endOfDayIst = (day) => new Date(`${day}T23:59:59+05:30`).toISOString();

export function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status || '-', tone: 'grey' };
  return <span className={`erp-badge ${s.tone}`}>{s.label}</span>;
}

export function EndsCell({ value }) {
  const l = leftText(value);
  return (
    <span className="erp-ends">
      {formatDate(value)}
      {l ? <span className={`left ${l.tone}`}>{l.text}</span> : null}
    </span>
  );
}
