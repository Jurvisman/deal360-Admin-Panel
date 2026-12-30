// The graphs of the Today page.
import { useEffect, useRef, useState } from 'react';

const number = (value) => Number(value) || 0;
export const count = (value) => number(value).toLocaleString('en-IN');
export const rupees = (value) => `₹${number(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

/** False when the person asked the computer or phone for less motion. */
export const canMove = () => Boolean(window.matchMedia && !window.matchMedia('(prefers-reduced-motion: reduce)')?.matches);

/** True from the first time the element is on the screen, so a graph moves when it is seen. */
export const useSeen = () => {
  const ref = useRef(null);
  const [seen, setSeen] = useState(() => !window.IntersectionObserver || !canMove());
  useEffect(() => {
    if (seen || !ref.current) return undefined;
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) setSeen(true); }, { threshold: 0.2 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [seen]);
  return [ref, seen];
};

/** A number that counts up to its value. */
export const CountUp = ({ value, format = count }) => {
  const target = number(value);
  const [shown, setShown] = useState(() => (canMove() ? 0 : target));
  const last = useRef(shown);
  useEffect(() => {
    const start = last.current;
    if (start === target || !canMove()) { last.current = target; setShown(target); return undefined; }
    let frame;
    let began;
    const step = (time) => {
      began = began ?? time;
      const part = Math.min((time - began) / 900, 1);
      last.current = part === 1 ? target : Math.round(start + (target - start) * (1 - (1 - part) ** 3));
      setShown(last.current);
      if (part < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return <span aria-label={format(target)}>{format(shown)}</span>;
};

export const PIE = ['#5B34E6', '#0E9F6E', '#E08A00', '#D6336C', '#1E88E5'];
const GAP = 0.8;

/** A pie chart with the total in the middle. A slice is { name, value, color }. Hover or tap shows one slice. */
export const Donut = ({ title, slices, unit }) => {
  const [open, setOpen] = useState('');
  const total = slices.reduce((sum, slice) => sum + number(slice.value), 0);
  const share = (slice) => (total ? (number(slice.value) / total) * 100 : 0);
  const percent = (slice) => (share(slice) > 0 && share(slice) < 1 ? '<1%' : `${Math.round(share(slice))}%`);
  const picked = slices.find((slice) => slice.name === open);
  const several = slices.filter((slice) => number(slice.value) > 0).length > 1;
  let start = 0;
  return (
    <div className="td-donut" onMouseLeave={() => setOpen('')}>
      <div className="td-ring">
        <svg viewBox="0 0 120 120" role="img" aria-label={`${title}: ${slices.map((slice) => `${slice.name} ${count(slice.value)}`).join(', ')}`}>
          <circle cx="60" cy="60" r="48" fill="none" stroke="#F0EEF6" strokeWidth="16" />
          {slices.map((slice) => {
            const size = share(slice);
            const from = start;
            start += size;
            if (!size) return null;
            const length = several ? Math.max(size - GAP, 0.6) : 100;
            return <circle key={slice.name} className="td-slice" cx="60" cy="60" r="48" fill="none" stroke={slice.color} strokeWidth="16" pathLength="100" strokeDasharray={`${length} ${100 - length}`} strokeDashoffset={-from} opacity={picked && picked !== slice ? 0.25 : 1} onMouseEnter={() => setOpen(slice.name)} onClick={() => setOpen(slice.name)} />;
          })}
          <circle className="td-cover" cx="60" cy="60" r="48" fill="none" stroke="#fff" strokeWidth="18" pathLength="100" strokeDasharray="100 100" />
        </svg>
        <p><b>{count(picked ? picked.value : total)}</b><span>{picked ? percent(picked) : unit}</span></p>
      </div>
      <ul>
        {slices.map((slice) => (
          <li key={slice.name} className={picked === slice ? 'is-open' : ''} onMouseEnter={() => setOpen(slice.name)} onClick={() => setOpen(slice.name)}>
            <i style={{ background: slice.color }} /><span>{slice.name}</span><b>{count(slice.value)}</b><em>{number(slice.value) > 0 ? percent(slice) : ''}</em>
          </li>
        ))}
      </ul>
    </div>
  );
};

/** Rows with a bar: every bar is compared with the biggest number. */
export const Bars = ({ rows, format = count }) => {
  const most = Math.max(...rows.map((row) => number(row.value)), 1);
  return (
    <dl className="td-bars">
      {rows.map((row) => (
        <div key={row.label}>
          <dt>{row.label}</dt>
          <dd>{number(row.value) > 0 && <i style={{ width: `${(number(row.value) / most) * 100}%` }} />}</dd>
          <dd>{format(row.value)}</dd>
        </div>
      ))}
    </dl>
  );
};

/**
 * One column for each day or month. A point is { label, full, values }, with one value for each of the `parts` { name, color }.
 * Hover, tap or the Tab key shows the numbers of a column. `caps` writes the total above every column, otherwise only the highest one has it.
 */
export const Columns = ({ title, parts, points, format = count, caps, everyLabel = 1 }) => {
  const [open, setOpen] = useState(null);
  const total = (point) => point.values.reduce((sum, value) => sum + number(value), 0);
  const most = Math.max(...points.map(total), 1);
  const peak = points.findIndex((point) => total(point) === most);
  return (
    <div className="td-columns" role="group" aria-label={title} onMouseLeave={() => setOpen(null)}>
      {points.map((point, index) => {
        const numbers = parts.map((part, i) => `${part.name} ${format(point.values[i])}`).join(', ');
        const side = index < points.length / 3 ? 'is-left' : index >= (points.length * 2) / 3 ? 'is-right' : '';
        return (
          <button
            key={point.full}
            type="button"
            aria-label={`${point.full}: ${parts.length > 1 ? `${format(total(point))} in total, ` : ''}${numbers}`}
            onMouseEnter={() => setOpen(index)}
            onFocus={() => setOpen(index)}
            onBlur={() => setOpen(null)}
            onClick={() => setOpen(index)}
          >
            <span className="td-plot">
              {total(point) > 0 && (caps || index === peak) && <small>{format(total(point))}</small>}
              <span className="td-column" style={{ height: `${(total(point) / most) * 100}%` }}>
                {parts.map((part, i) => number(point.values[i]) > 0 && <i key={part.name} style={{ flexGrow: number(point.values[i]), background: part.color }} />)}
              </span>
            </span>
            <span className="td-tick">{(points.length - 1 - index) % everyLabel === 0 ? point.label : ''}</span>
            {open === index && (
              <span className={`td-tip ${side}`} aria-hidden="true">
                <b>{point.full}</b>
                {parts.map((part, i) => <span key={part.name}><i style={{ background: part.color }} />{part.name}<em>{format(point.values[i])}</em></span>)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
