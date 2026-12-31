// One product or service with all of its details, and our answer to the shop.
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog, TableRowActionMenu } from '../components';
import { answerCatalog, deleteProduct, deleteService, fetchCatalog, listAttributeDefinitions, reviewProductBrand } from '../services/adminApi';
import { Rows } from './BusinessKyc';
import { Answers, Said } from './CatalogPage';
import { groupsOf, priceRange } from './catalogDetails';
import { PRICING } from './catalogForm';
import { CategoryDialog, ReplyDialog, STATES, answersFor, mayDo, needsCheck, pathOf, photosOf, picture, priceText, resultText, useCatalogItem } from './catalogParts';
import { PhoneIcon, WhatsAppIcon, dateTimeText, whatsAppUrl } from './leadParts';
import { seenText } from './PeoplePage';
import { count, rupees } from './TodayCharts';
import './People.css';
import './Business.css';
import './Catalog.css';

const DONE = { APPROVED: 'Approved', REJECTED: 'Rejected', SENT_BACK: 'Sent back' };

const Sizes = ({ sizes }) => (
  <section className="bf-card">
    <h2>Sizes and stock</h2>
    <div className="cg-scroll">
      <table>
        <thead><tr><th>Size or type</th><th>Price</th><th>MRP</th><th>Stock</th><th>Item code</th><th>Barcode</th></tr></thead>
        <tbody>
          {sizes.map((size, i) => {
            const about = (size.attributes || []).map((one) => one.value).filter(Boolean).join(', ');
            const photo = picture(size.thumbnailImage || size.images?.[0]?.url);
            return (
              <tr key={size.variantId || i}>
                <td>{photo && <img src={photo} alt="" loading="lazy" />}<b>{size.variantName || about || `Size ${i + 1}`}</b>{size.variantName && about && about !== size.variantName && <small>{about}</small>}{size.approvalStatus === 'REJECTED' && <small className="cg-note">Rejected</small>}</td>
                <td>{priceText(size.sellingPrice)}</td><td>{Number(size.mrp) > 0 ? rupees(size.mrp) : '-'}</td><td>{count(size.stockQuantity || 0)}</td><td>{size.sku || '-'}</td><td>{size.barcode || '-'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  </section>
);

const numbersOf = (kind, item, full) => {
  const gst = kind === 'SERVICE' ? full.taxRate : full.gstRate;
  const tax = [gst === null || gst === undefined ? '-' : `${Number(gst)}%`, full.taxInclusive === false ? 'GST, added to the price' : 'GST, inside the price'];
  if (kind === 'SERVICE') return [[priceText(item.price), full.priceUnit || 'Price'], [PRICING.find(([code]) => code === full.pricingModel)?.[1] || String(full.pricingModel || '-').replace(/_/g, ' ').toLowerCase(), 'How it is charged'], [full.serviceDuration || '-', 'Time taken'], tax];
  const range = priceRange(full);
  const off = Number(item.mrp) > Number(item.price) && Number(item.price) > 0 ? `, ${Math.round((1 - item.price / item.mrp) * 100)}% off` : '';
  return [
    [range ? `${rupees(range[0])} to ${rupees(range[1])}` : priceText(item.price, item.askPrice), Number(item.mrp) > 0 ? `MRP ${rupees(item.mrp)}${off}` : 'No MRP'],
    [Number(full.b2bPrice) > 0 ? rupees(full.b2bPrice) : '-', Number(full.b2bPrice) > 0 && full.minimumOrderQuantity > 1 ? `Wholesale, from ${full.minimumOrderQuantity}` : 'Wholesale price'],
    [count(item.stock || 0), 'In stock'], tax,
  ];
};

function CatalogViewPage({ kind, token, adminUserId, canSee, allowedActions }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const service = kind === 'SERVICE';
  const may = mayDo(kind, allowedActions);
  const { data, problem, reload } = useCatalogItem(token, kind, id);
  const [said, setSaid] = useState(location.state?.said || null);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState(''); // REQUEST_CHANGES, REJECT, category or delete
  const [menu, setMenu] = useState(null);
  const [showEmpty, setShowEmpty] = useState(false);
  const [labels, setLabels] = useState({});
  useEffect(() => { setSaid(location.state?.said || null); setShowEmpty(false); setDialog(''); }, [id, location.state]);
  const hasFields = !service && Object.keys(data?.full.dynamicAttributes || {}).length > 0;
  useEffect(() => {
    if (!hasFields) return;
    listAttributeDefinitions(token, true).then((res) => setLabels(Object.fromEntries((res?.data?.definitions || []).map((one) => [one.key || one.attributeKey, one.label])))).catch(() => {}); // the plain names are shown then
  }, [token, hasFields]);
  const details = useMemo(() => (data ? groupsOf(kind, data.full, labels) : null), [kind, data, labels]);

  if (!data) return <div className="bf cg"><p className={problem ? 'bf-bad' : 'bf-wait'} role={problem ? 'alert' : undefined}>{problem || 'Loading…'}</p></div>;
  const { item, shop, full, history, problems } = data;
  const photos = photosOf(full);
  const list = service ? '/admin/services' : '/admin/products';
  const toAnswer = needsCheck(item);
  const about = [...new Set([full.shortDescription, full.longDescription || full.fullDescription].map((text) => text?.trim()).filter(Boolean))];

  // When this one was waiting for us, the next waiting one opens.
  const after = async (text, result) => {
    setDialog('');
    if (toAnswer && result?.done) {
      const next = await fetchCatalog(token, kind).then((res) => (res?.data || []).find((one) => needsCheck(one) && one.id !== item.id)).catch(() => null);
      navigate(next ? pathOf(next) : list, { replace: true, state: { said: text } });
      return;
    }
    setSaid(text);
    reload();
  };
  const answer = async (what, sure) => {
    if (what !== 'APPROVE') { setDialog(what); return; }
    if (item.state === 'SHOP_ONLY' && !sure) { setDialog('show'); return; }
    setDialog(''); setBusy(true); setSaid(null);
    try {
      const result = (await answerCatalog(token, kind, what, [item.id])).data;
      await after(resultText(what, result, [item.name]), result);
    } catch (error) { setSaid({ failed: [error.message] }); }
    setBusy(false);
  };
  const approveBrand = async () => {
    setBusy(true); setSaid(null);
    try { await reviewProductBrand(token, item.id, { userId: Number(adminUserId), action: 'APPROVE' }); setSaid({ done: `Brand ${full.brandName} is approved.` }); await reload(); } catch (error) { setSaid({ failed: [error.message] }); }
    setBusy(false);
  };
  const remove = async () => {
    setDialog('');
    try { await (service ? deleteService : deleteProduct)(token, item.id); navigate(list, { replace: true }); } catch (error) { setSaid({ failed: [error.message] }); }
  };

  const newBrand = full.brandApprovalStatus === 'PENDING_REVIEW';
  const place = [full.category?.mainCategoryName, full.category?.categoryName, full.category?.subCategoryName].filter(Boolean).join(' / ');
  const first = [
    ['Category', <>{place || 'Not chosen'} {may.edit && <button type="button" className="bf-link" onClick={() => setDialog('category')}>Change</button>}</>],
    ...(service ? [] : [['Brand', full.brandName && <>{full.brandName}{newBrand && <> <em className="pp-tag">New</em> {(may.APPROVE || may.edit) && <button type="button" className="bf-link" disabled={busy} onClick={approveBrand}>Approve brand</button>}</>}</>]]),
  ];
  // These two are in the numbers above.
  const written = ['Price for', ...(Number(full.b2bPrice) > 0 ? ['Wholesale price', ...(full.minimumOrderQuantity > 1 ? ['Smallest order'] : [])] : [])];
  const filled = details.groups.map(([title, rows]) => [title, rows.filter(([name]) => !written.includes(name))]).filter(([, rows]) => rows.length);
  const groups = filled.some(([title]) => title === 'Details') ? filled : [['Details', []], ...filled];
  const answers = answersFor(item, may);
  const buttons = <Answers item={item} may={may} busy={busy} problems={problems} onAnswer={answer} />;
  const inBar = answers.includes('APPROVE');
  const others = [
    may.add && { label: 'Make a copy', onClick: () => navigate(`${list}/create?copy=${item.id}`) },
    may.remove && { label: 'Delete', danger: true, onClick: () => setDialog('delete') },
  ].filter(Boolean);

  return (
    <div className={`bf cg cg-view${inBar ? ' has-bar' : ''}`}>
      <Said said={said} />
      <header className="cg-top">
        <div>
          <h1>{item.name}<em className={`pp-tag ${STATES[item.state][1]}`}>{STATES[item.state][0]}</em>{item.changes.map((change) => <em key={change} className="pp-tag">{change}</em>)}</h1>
          <p>{`${[item.shop || shop.owner, item.city].filter(Boolean).join(', ')}. ${service || !item.fromMpos ? 'From the app' : 'From MPOS'}, ${seenText(item.at).replace(/^(Today|Yesterday)/, (day) => day.toLowerCase())}`}</p>
          {item.note && <p className="cg-note">{item.note}</p>}
        </div>
        <nav>
          {may.edit && <Link className="bf-plain" to={`${pathOf(item)}/edit`}>Edit</Link>}
          {others.length > 0 && <div className="pp-menu"><TableRowActionMenu rowId={item.id} openRowId={menu} onToggle={setMenu} actions={others} /></div>}
        </nav>
      </header>

      <div className="bf-two">
        <div className="bf-col">
          {photos.length > 0 ? <div className={`cg-photos${photos.length === 1 ? ' is-one' : photos.length < 5 ? ' is-few' : ''}`}>{photos.map((url, i) => <a key={url} href={url} target="_blank" rel="noreferrer" aria-label={`Open photo ${i + 1}`}><img src={url} alt="" /></a>)}</div> : <p className="cg-none">No photo</p>}
          <div className="cg-numbers">{numbersOf(kind, item, full).map(([value, text]) => <div key={text}><b>{value}</b><small>{text}</small></div>)}</div>
          {about.length > 0 && <section className="bf-card cg-text"><h2>Description</h2>{about.map((text) => <p key={text}>{text}</p>)}</section>}
          {groups.map(([title, rows]) => (
            <div key={title} className="bf-col">
              <section className="bf-card"><h2>{title}</h2><Rows rows={title === 'Details' ? [...first, ...rows] : rows} /></section>
              {title === 'Details' && full.variants?.length > 0 && <Sizes sizes={full.variants} />}
            </div>
          ))}
          {details.empty.length > 0 && (showEmpty
            ? <section className="bf-card"><h2>Not filled<button type="button" className="bf-link" onClick={() => setShowEmpty(false)}>Hide</button></h2><p className="cg-empty">{details.empty.join(', ')}</p></section>
            : <button type="button" className="bf-link cg-more" onClick={() => setShowEmpty(true)}>{`Show ${details.empty.length} empty fields`}</button>)}
        </div>
        <aside className="bf-col">
          {(answers.length > 0 || problems.length > 0) && (
            <section className={`bf-card cg-check${item.state === 'LIVE' && !toAnswer ? '' : ' in-bar'}`}>
              <h2>{problems.length ? 'To correct' : toAnswer ? 'To check' : item.state === 'LIVE' ? 'Buyers can see it' : 'Buyers cannot see it'}</h2>
              {problems.length ? <ul className="cg-stop">{problems.map((text) => <li key={text}>{text}</li>)}</ul> : !(item.state === 'LIVE' && !toAnswer) && <p>{item.changes.length ? `${item.changes.join(', ')}. It stays live until you answer.` : 'Photo, price, category and KYC are there.'}</p>}
              {answers.length > 0 && buttons}
            </section>
          )}
          <section className="bf-card">
            <h2>Shop</h2>
            <Rows rows={[
              ['Name', canSee('/admin/businesses') ? <Link to={`/admin/businesses/${shop.userId}`}>{shop.name || shop.owner || 'Open'}</Link> : shop.name || shop.owner],
              ['Owner', shop.name && shop.owner], ['City', shop.city], ['Mobile', shop.phone],
              ['KYC', <em key="kyc" className={`pp-tag ${shop.verified ? 'is-green' : 'is-red'}`}>{shop.verified ? 'Approved' : 'Not approved'}</em>],
              ['Plan', shop.plan || 'No plan'], [service ? 'Services live' : 'Products live', String(shop.live)],
            ]} />
            <div className="cg-reach">
              <a className="bf-plain" href={`tel:+91${shop.phone}`}><PhoneIcon />Call</a>
              <a className="bf-plain is-wa" href={whatsAppUrl(shop.whatsapp)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />WhatsApp</a>
            </div>
          </section>
          {!service && (
            <section className="bf-card">
              <h2>Reviews</h2>
              {full.ratingCount || full.reviewCount ? <Rows rows={[['Rating', `${Number(full.rating || 0).toFixed(1)} from ${count(full.ratingCount || 0)}`], ['Reviews', String(full.reviewCount || 0)], ['With a photo', String(full.photoReviewCount || 0)]]} /> : <p>No reviews yet</p>}
            </section>
          )}
          <section className="bf-card">
            <h2>History</h2>
            {history.length ? <ul className="cg-history">{history.map((one, i) => <li key={`${one.at}-${i}`}><b>{DONE[one.action] || one.action}{one.remarks ? `: ${one.remarks}` : ''}</b><small>{[dateTimeText(one.at), one.by && `by ${one.by}`].filter(Boolean).join(', ')}</small></li>)}</ul> : <p>No answer from us yet</p>}
          </section>
        </aside>
      </div>
      {inBar && <div className="cg-bar">{problems.length > 0 && <p>{problems.join('. ')}</p>}{buttons}</div>}

      {(dialog === 'REQUEST_CHANGES' || dialog === 'REJECT') && <ReplyDialog token={token} kind={kind} answer={dialog} items={[item]} onClose={() => setDialog('')} onDone={after} />}
      {dialog === 'category' && <CategoryDialog token={token} kind={kind} item={item} adminUserId={adminUserId} onClose={() => setDialog('')} onDone={(text) => { setDialog(''); setSaid({ done: text }); reload(); }} />}
      <ConfirmDialog open={dialog === 'show'} title={`Show ${item.name} in the app?`} message="The shop keeps it only in its MPOS. After this buyers can see it." confirmLabel="Approve" onConfirm={() => answer('APPROVE', true)} onCancel={() => setDialog('')} />
      <ConfirmDialog open={dialog === 'delete'} variant="danger" title={`Delete ${item.name}?`} message="It is removed from the app. This cannot be undone here." confirmLabel="Delete" onConfirm={remove} onCancel={() => setDialog('')} />
    </div>
  );
}

export default CatalogViewPage;
