import { useCallback, useEffect, useRef, useState } from 'react';
import { Banner, DataTable } from '../components';
import { getAiQuestions, setAiQuestionSolved } from '../services/adminApi';
import { formatDateTime } from './erpUi';
import './ErpAdmin.css';

const TABS = [
  { solved: false, label: 'No answer yet' },
  { solved: true, label: 'Done' },
];

const MOST = 100; // the server gives no more at a time

/** One box of the sheet. Shop people type these words, so one that starts like a formula must stay plain text in Excel. */
const cell = (value) => `"${String(value ?? '').replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;

/** The questions as a sheet that Excel and Google Sheets open; the answer column is left empty to be filled in. */
export const questionSheet = (rows, solved) =>
  [
    ['No', 'Question', 'Shop', 'Times asked', 'Last asked', ...(solved ? ['Done on', 'Done by'] : ['What it should answer'])],
    ...rows.map((r, i) => [i + 1, r.question, r.shop, r.times, formatDateTime(r.lastAt), ...(solved ? [formatDateTime(r.solvedAt), r.solvedBy] : [''])]),
  ]
    .map((line) => line.map(cell).join(','))
    .join('\r\n');

/** Questions the shops asked the AI assistant and it had no answer to. "Done" = taught; if it fails again, it comes back by itself. */
function AiQuestionsPage({ token, canUpdate }) {
  const [solved, setSolved] = useState(false);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [saving, setSaving] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [message, setMessage] = useState({ type: 'info', text: '' });
  const latest = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(query.trim());
      setPage(0);
    }, 350);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async () => {
    const mine = ++latest.current; // a slow old answer must not cover a newer one
    setIsLoading(true);
    try {
      const res = await getAiQuestions(token, { q: search, solved, page, size: pageSize });
      if (mine !== latest.current) return;
      const items = res?.data?.items || [];
      setTotal(res?.data?.total || 0);
      setRows(items);
      if (!items.length && page > 0) setPage(page - 1); // the last one of this page was just done
    } catch (error) {
      if (mine === latest.current) setMessage({ type: 'error', text: error.message || 'Could not load the questions.' });
    } finally {
      if (mine === latest.current) setIsLoading(false);
    }
  }, [token, search, solved, page, pageSize]);

  useEffect(() => {
    load();
  }, [load]);

  /** All questions of this tab and search, not only the page on the screen. */
  const download = async () => {
    setDownloading(true);
    try {
      const all = new Map();
      for (let at = 0, count = 1; at * MOST < count; at++) {
        const res = await getAiQuestions(token, { q: search, solved, page: at, size: MOST });
        const items = res?.data?.items || [];
        if (!items.length) break;
        count = res.data.total || 0;
        items.forEach((r) => all.set(r.questionId, r)); // one asked meanwhile can move to the next page
      }
      // the mark in front tells Excel that this is Gujarati and Hindi text
      const url = URL.createObjectURL(new Blob([`\uFEFF${questionSheet([...all.values()], solved)}`], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `ai-questions-${solved ? 'done' : 'open'}-${new Date().toLocaleDateString('en-CA')}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage({ type: 'info', text: '' });
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Could not download the sheet.' });
    } finally {
      setDownloading(false);
    }
  };

  const mark = async (row) => {
    setSaving(row.questionId);
    try {
      await setAiQuestionSolved(token, row.questionId, !solved);
      setMessage({ type: 'info', text: '' });
      await load();
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Could not save.' });
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="erp-page">
      <div className="erp-tabs" role="tablist" aria-label="Questions">
        {TABS.map((t) => (
          <button
            key={t.label}
            type="button"
            role="tab"
            aria-selected={solved === t.solved}
            onClick={() => {
              setSolved(t.solved);
              setPage(0);
            }}
          >
            {t.label}
            {solved === t.solved && <span className="count">{total}</span>}
          </button>
        ))}
      </div>

      <Banner message={message} />

      <div className="erp-card" style={{ padding: 4 }}>
        <DataTable
          columns={[
            { key: 'question', header: 'Question', render: (val) => <span style={{ fontWeight: 600, whiteSpace: 'normal' }}>{val}</span> },
            { key: 'shop', header: 'Shop' },
            { key: 'times', header: 'Asked', render: (val) => `${val} ${val === 1 ? 'time' : 'times'}` },
            solved
              ? { key: 'solvedAt', header: 'Done', render: (val, r) => (<div>{formatDateTime(val)}<div className="erp-muted">{r.solvedBy}</div></div>) }
              : { key: 'lastAt', header: 'Last asked', render: (val) => formatDateTime(val) },
            ...(canUpdate
              ? [{
                key: 'action',
                header: '',
                render: (val, r) => (
                  <button type="button" className="erp-btn small" disabled={saving !== null} onClick={() => mark(r)}>
                    {solved ? 'Open again' : 'Mark done'}
                  </button>
                ),
              }]
              : []),
          ]}
          data={rows}
          isLoading={isLoading}
          search={query}
          onSearchChange={setQuery}
          searchPlaceholder="Search question or shop..."
          toolbarRight={
            <>
              <button type="button" className="erp-btn" onClick={load} disabled={isLoading}>
                Refresh
              </button>
              <button type="button" className="erp-btn" onClick={download} disabled={downloading || isLoading || !total}>
                {downloading ? 'Downloading...' : 'Download sheet'}
              </button>
            </>
          }
          page={page}
          pageSize={pageSize}
          totalItems={total}
          onPageChange={setPage}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(0);
          }}
          pageSizeOptions={[25, 50, 100]}
          keyExtractor={(r) => r.questionId}
          emptyTitle={solved ? 'Nothing here yet' : 'No open questions'}
          emptyDescription={solved ? 'Questions you mark as done come here.' : 'The AI had an answer to everything it was asked.'}
        />
      </div>
    </div>
  );
}

export default AiQuestionsPage;
