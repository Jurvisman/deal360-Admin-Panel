import { useState } from 'react';

const SHOWN_ROWS = 4; // the rest is behind "Show more"
const TITLE = /^(name|title|post|shop|brand|user|business|owner|.+ name|business & target|buyer details)$/i;
const SERIAL = /^(#|sr\.?\s*no\.?|s\.?\s*no\.?)$/i;

const headerText = (col) => (typeof col.header === 'string' ? col.header.trim() : '');

/**
 * Decides where each column goes on a card: check box, picture and actions in the corners, one title, then the rest.
 * A page can choose the title itself with `cardTitle: true` on a column, and leave a column out with `cardHidden: true`.
 */
export const cardLayout = (columns) => {
  const layout = { check: null, image: null, title: null, actions: null, rest: [] };
  columns.filter((col) => !col.cardHidden).forEach((col) => {
    const text = headerText(col);
    if (/^actions?$/i.test(col.key)) layout.actions = col;
    else if (/^(select|checkbox)$/i.test(col.key)) layout.check = col;
    else if (/^(image|banner|logo|thumbnail|photo|icon)$/i.test(text)) layout.image = col;
    else if (!SERIAL.test(text)) layout.rest.push(col);
  });
  layout.title = layout.rest.find((col) => col.cardTitle) || layout.rest.find((col) => TITLE.test(headerText(col))) || layout.rest[0] || null;
  // The status is what people look for first.
  const isStatus = (col) => /status$/i.test(headerText(col));
  const others = layout.rest.filter((col) => col !== layout.title);
  layout.rest = [...others.filter(isStatus), ...others.filter((col) => !isStatus(col))];
  return layout;
};

const cell = (col, row, index) => (col.render ? col.render(row[col.key], row, index) : (row[col.key] ?? '-'));

/** One list with every order in plain words. */
export const SortSelect = ({ sort }) => (
  <select className="dt-sort" aria-label="Sort by" value={sort.value} onChange={(e) => sort.onChange(e.target.value)}>
    {sort.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
  </select>
);

/**
 * The rows of a DataTable on a phone: one card for each row, so nothing has to be scrolled sideways.
 * A page can draw the inside of its own card with `renderCard(row, actions)`.
 */
function DataTableCards({ columns, rows, total, keyExtractor, onRowClick, sort, sortKey, sortOrder, onSort, renderCard }) {
  const [openKeys, setOpenKeys] = useState({});
  const { check, image, title, actions, rest } = cardLayout(columns);
  const sortable = columns.filter((col) => col.sortable && headerText(col));

  return (
    <div className="dt-cards datatable-gsc-table">
      {(check || sort || sortable.length > 0) && (
        <div className="dt-cards-top">
          {check && typeof check.header !== 'string' ? <span className="dt-cards-all">{check.header} Select all</span> : <span>{total} total</span>}
          {sort && <span className="dt-cards-sort"><SortSelect sort={sort} /></span>}
          {!sort && sortable.length > 0 && (
            <span className="dt-cards-sort">
              <select aria-label="Sort by" value={sortKey || ''} onChange={(e) => onSort(e.target.value || null, 'asc')}>
                <option value="">Sort by</option>
                {sortable.map((col) => <option key={col.key} value={col.key}>{headerText(col)}</option>)}
              </select>
              {sortKey && (
                <button type="button" aria-label={sortOrder === 'asc' ? 'Sort high to low' : 'Sort low to high'} onClick={() => onSort(sortKey, sortOrder === 'asc' ? 'desc' : 'asc')}>
                  {sortOrder === 'asc' ? '↑' : '↓'}
                </button>
              )}
            </span>
          )}
        </div>
      )}
      <ul>
        {rows.map((row, index) => {
          const key = keyExtractor(row, index);
          if (renderCard) {
            return (
              <li key={key} className={`dt-card ${onRowClick ? 'is-clickable' : ''}`} onClick={() => onRowClick && onRowClick(row)}>
                {renderCard(row, actions && cell(actions, row, index))}
              </li>
            );
          }
          const isOpen = !!openKeys[key];
          const shown = isOpen || rest.length <= SHOWN_ROWS + 1 ? rest : rest.slice(0, SHOWN_ROWS);
          return (
            <li key={key} className={`dt-card ${onRowClick ? 'is-clickable' : ''}`} onClick={() => onRowClick && onRowClick(row)}>
              <div className="dt-card-head">
                {check && <div className="dt-card-check">{cell(check, row, index)}</div>}
                {image && <div className="dt-card-image">{cell(image, row, index)}</div>}
                <div className="dt-card-title">{title && cell(title, row, index)}</div>
                {actions && <div className="dt-card-actions">{cell(actions, row, index)}</div>}
              </div>
              {shown.length > 0 && (
                <dl>
                  {shown.map((col) => (
                    <div key={col.key}>
                      <dt>{col.header}</dt>
                      <dd>{cell(col, row, index)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {rest.length > SHOWN_ROWS + 1 && (
                <button
                  type="button"
                  className="dt-card-more"
                  aria-expanded={isOpen}
                  onClick={(e) => { e.stopPropagation(); setOpenKeys((old) => ({ ...old, [key]: !isOpen })); }}
                >
                  {isOpen ? 'Show less' : `Show ${rest.length - SHOWN_ROWS} more`}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default DataTableCards;
