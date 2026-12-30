// The top of the Today page: how much there is in total, and how this month goes compared with the same days of last month.
import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CountUp, canMove, count, rupees } from './TodayCharts';

const THIS = '#5B34E6';
const BEFORE = '#9490A8';
const SPARK_DAYS = 14;
// The name on the tile (all until now), the name above the graph (day by day) and how to write the number.
const NUMBERS = [
  ['money', 'Revenue', 'Money received', rupees],
  ['plans', 'Paid plans running', 'Plans sold'],
  ['businesses', 'Businesses', 'New businesses'],
  ['users', 'Users', 'New users'],
  ['leads', 'Leads', 'New leads'],
  ['products', 'Products', 'Products added'],
  ['services', 'Services', 'Services added'],
  ['orders', 'Orders', 'New orders'],
  ['kyc', 'KYC approved', 'KYC approved'],
  ['buyerLeads', 'Buyer leads', 'New buyer leads'],
];

const sum = (values) => values.reduce((total, value) => total + (Number(value) || 0), 0);
const dayKey = (date) => date.toLocaleDateString('en-CA');
const short = (value) => Number(value).toLocaleString('en-IN', { notation: value >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 });

/** New leads per day, from the date `from` until `today`. Each person counts once, on the first day they came. */
export const leadDays = (leads, from, today) => {
  const days = [];
  for (const date = new Date(`${from}T12:00:00`); dayKey(date) <= today; date.setDate(date.getDate() + 1)) days.push(dayKey(date));
  const index = new Map(days.map((day, i) => [day, i]));
  const values = days.map(() => 0);
  leads.forEach((lead) => {
    const first = (lead.visits || []).filter((visit) => visit.at && visit.source !== 'LIST').map((visit) => visit.at.slice(0, 10)).sort()[0];
    if (index.has(first)) values[index.get(first)] += 1;
  });
  return values;
};

/** Splits the days into this month and last month. `before` is last month until the same date, so the two can be compared. */
export const compare = (values, from, today) => {
  const lastLength = new Date(Number(from.slice(0, 4)), Number(from.slice(5, 7)), 0).getDate();
  const lastMonth = values.slice(0, lastLength);
  const thisMonth = values.slice(lastLength);
  const date = Number(today.slice(8, 10));
  return { lastMonth, thisMonth, month: sum(thisMonth), before: sum(lastMonth.slice(0, date)), today: Number(values[values.length - 1]) || 0, date };
};

const line = (values, daily) => (daily ? values.map(Number) : values.map((_, i) => sum(values.slice(0, i + 1))));
const monthName = (day) => new Date(`${day}T12:00:00`).toLocaleDateString('en-IN', { month: 'short' });

const Change = ({ month, before, format, till }) => {
  const more = month - before;
  if (!more) return <span className="ov-change">Same as on {till}</span>;
  return <span className={`ov-change ${more > 0 ? 'is-up' : 'is-down'}`}>{more > 0 ? '▲' : '▼'} {format(Math.abs(more))} {more > 0 ? 'more' : 'less'} than on {till}</span>;
};

const Tip = ({ active, payload, label, format, names }) => active && payload?.length ? (
  <div className="td-tip ov-tip">
    <b>{label}</b>
    {payload.map((line) => <span key={line.dataKey}><i style={{ background: line.color }} />{names[line.dataKey]}<em>{format(line.value)}</em></span>)}
  </div>
) : null;

function TodayOverview({ numbers, leads }) {
  const [picked, setPicked] = useState('');
  const [daily, setDaily] = useState(false);
  const { from, today, days, totals = {} } = numbers;
  const all = { ...days, ...(leads && { leads: leadDays(leads, from, today) }) };
  const ever = { ...totals, ...(leads && { leads: leads.length }) };
  const tiles = NUMBERS.filter(([key]) => all[key]).map(([key, label, graph, format = count]) => ({ key, label, graph, format, ever: ever[key], values: all[key], ...compare(all[key], from, today) }));
  const open = tiles.find((tile) => tile.key === picked) || tiles.find((tile) => tile.month || tile.before) || tiles[0];

  const now = open ? line(open.thisMonth, daily) : [];
  const then = open ? line(open.lastMonth, daily) : [];
  // The same numbers keep the same list, so the lines do not start again with every refresh.
  const drawn = JSON.stringify([now, then]);
  const points = useMemo(() => {
    const [current, old] = JSON.parse(drawn);
    return Array.from({ length: Math.max(31, old.length) }, (_, i) => ({ day: i + 1, now: current[i], then: old[i] }));
  }, [drawn]);
  if (!open) return null;

  const names = { now: monthName(today), then: monthName(from) };
  const till = `${open.date} ${names.then}`;

  return (
    <section className="ov" aria-label="The whole business">
      <div className="ov-tiles">
        {tiles.map((tile) => {
          const spark = tile.values.slice(-SPARK_DAYS).map(Number);
          const most = Math.max(...spark, 1);
          return (
            <button type="button" key={tile.key} aria-pressed={tile.key === open.key} onClick={() => setPicked(tile.key)}>
              <span className="ov-name">{tile.label}</span>
              <span className="ov-value"><CountUp value={tile.ever} format={tile.format} /></span>
              <span className="ov-spark" aria-hidden="true">{spark.map((value, i) => <i key={i} style={{ height: `${(value / most) * 100}%` }} />)}</span>
              <span className="ov-month">{names.now} <b>{tile.format(tile.month)}</b></span>
              <span className="ov-today">Today <b>{tile.format(tile.today)}</b></span>
              <Change {...tile} till={till} />
            </button>
          );
        })}
      </div>

      <div className="td-card">
        <header>
          <h3>{open.graph}</h3>
          <div className="td-chips">
            <button type="button" aria-pressed={!daily} onClick={() => setDaily(false)}>Month total</button>
            <button type="button" aria-pressed={daily} onClick={() => setDaily(true)}>Each day</button>
          </div>
        </header>
        <ul className="td-legend">
          <li><i style={{ background: THIS }} />{names.now} until today<b>{open.format(open.month)}</b></li>
          <li><i style={{ background: BEFORE }} />{names.then}, whole month<b>{open.format(sum(open.lastMonth))}</b></li>
        </ul>
        <div className="ov-chart" role="img" aria-label={`${open.graph}: ${open.format(open.month)} this month, ${open.format(open.before)} last month until the same date`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#ECEAF3" />
              <XAxis dataKey="day" ticks={[1, 5, 10, 15, 20, 25, 30]} tick={{ fill: '#6B6880', fontSize: 12 }} axisLine={{ stroke: '#DAD7E5' }} tickLine={false} />
              <YAxis width={48} allowDecimals={false} tickFormatter={short} tick={{ fill: '#6B6880', fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ stroke: '#BDB9CC' }} content={<Tip format={open.format} names={names} />} />
              <Line dataKey="then" type="linear" stroke={BEFORE} strokeWidth={2} dot={false} isAnimationActive={canMove()} animationDuration={900} />
              <Line dataKey="now" type="linear" stroke={THIS} strokeWidth={2.5} isAnimationActive={canMove()} animationDuration={900} dot={({ index, cx, cy }) => (index === now.length - 1 && cy != null ? <circle key="end" cx={cx} cy={cy} r={4.5} fill={THIS} stroke="#fff" strokeWidth={2} /> : <g key={index} />)} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}

export default TodayOverview;
