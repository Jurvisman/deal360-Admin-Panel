// A category that is missing, made without leaving the product list.
import { useEffect, useMemo, useState } from 'react';
import { fetchCategoryRows } from '../services/adminApi';
import { LEVELS, chainOf, childrenOf, isHomePage, nameMistake, newPath } from './categoryLevels';
import { Dialog } from './leadParts';

const NewCategory = ({ token, name: first, industry, canCategory, canSub, onClose, onMade }) => {
  const [rows, setRows] = useState(null);
  const [name, setName] = useState(first);
  const [mainId, setMainId] = useState('');
  const [underId, setUnderId] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { fetchCategoryRows(token).then((res) => setRows((res?.data || []).filter((row) => row.level))).catch((error) => { setRows([]); setProblem(error.message); }); }, [token]);

  const own = String(industry || '').toLowerCase().split(/[,|]/).map((text) => text.trim());
  const groups = useMemo(() => childrenOf(rows || []).filter((row) => row.active && !isHomePage(row)).map((row) => ({ row, mains: childrenOf(rows, row).filter((main) => main.active) })).filter((group) => group.mains.length)
    .sort((a, b) => own.includes(b.row.name.toLowerCase()) - own.includes(a.row.name.toLowerCase())), [rows, industry]); // eslint-disable-line react-hooks/exhaustive-deps
  const main = rows?.find((row) => row.level === 'MAIN_CATEGORY' && String(row.id) === mainId);
  const under = rows?.find((row) => row.level === 'CATEGORY' && String(row.id) === underId);
  const ready = name.trim() && main && (under ? canSub : canCategory);

  const save = async () => {
    const parent = under || main;
    const level = under ? 'SUB_CATEGORY' : 'CATEGORY';
    const wrong = nameMistake(rows, level, name, parent.id);
    if (wrong) { setProblem(wrong); return; }
    setBusy(true); setProblem('');
    const info = LEVELS.find((one) => one.key === level);
    const text = name.trim();
    try {
      const made = await info.create(token, { name: text, active: 1, path: newPath(rows, level, text, parent), [info.parent]: parent.id, ...(under ? {} : { hasSubCategory: 1 }) });
      const id = made?.data?.id;
      if (!id) throw new Error('It was not made. Try again.');
      onMade({ industry: chainOf(rows, main)[0].name, main: main.name, category: under ? under.name : text, sub: under ? text : null, mainCategoryId: main.id, categoryId: under ? under.id : id, subCategoryId: under ? id : null });
    } catch (error) { setProblem(error.message.replace(/^Create failed: /, '')); setBusy(false); }
  };

  return (
    <Dialog label="New category" className="t20l-box" onClose={onClose}>
      <div className="bf-dialog">
        <h2>New category</h2>
        <label>Name<input className="bf-reason" type="text" maxLength={150} autoComplete="off" value={name} onChange={(e) => { setName(e.target.value); setProblem(''); }} /></label>
        <label>Main category<select value={mainId} disabled={!rows} onChange={(e) => { setMainId(e.target.value); setUnderId(''); setProblem(''); }}><option value="">{rows ? 'Choose' : 'Loading…'}</option>
          {groups.map(({ row, mains }) => <optgroup key={row.id} label={row.name}>{mains.map((one) => <option key={one.id} value={one.id}>{one.name}</option>)}</optgroup>)}</select></label>
        {main && <label>Inside<select value={underId} onChange={(e) => { setUnderId(e.target.value); setProblem(''); }}><option value="">{canCategory ? `Straight in ${main.name}` : 'Choose'}</option>
          {canSub && childrenOf(rows, main).filter((one) => one.active).map((one) => <option key={one.id} value={one.id}>{one.name}</option>)}</select></label>}
        {problem && <p className="bf-bad" role="alert">{problem}</p>}
        <footer><button type="button" className="bf-plain" onClick={onClose}>Cancel</button><button type="button" className="bf-main" disabled={busy || !ready} onClick={save}>{busy ? 'Adding…' : 'Add and use it'}</button></footer>
      </div>
    </Dialog>
  );
};

export default NewCategory;
