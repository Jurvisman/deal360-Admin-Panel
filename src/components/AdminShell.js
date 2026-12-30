import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import NavIcon from './NavIcon';

const SMALL_SCREEN = 1080; // below this the menu is a drawer and the main pages are in a bar at the bottom
const BOTTOM_BAR = ['today', 'crm', 'people', 'orders'];

const isPathActive = (pathname, path) => pathname === path || pathname.startsWith(`${path}/`);
const pagesOf = (item) => item.children || [item];
const firstPath = (item) => pagesOf(item)[0].path;
const pathsOf = (page) => [page.path, ...(page.also || [])]; // a page with two tabs has two addresses
const isItemActive = (pathname, item) => [...pagesOf(item).flatMap(pathsOf), ...(item.also || [])].some((path) => isPathActive(pathname, path));

/** Finds a page of the menu by name. Any other text (a mobile number, a shop) is looked up in the CRM. */
const Search = ({ items, onDone, autoFocus }) => {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const query = text.trim().toLowerCase();

  const results = useMemo(() => {
    if (!query) return [];
    const pages = items.flatMap((item) => pagesOf(item).map((page) => ({ path: page.path, label: page.label, group: item.children ? item.label : '' })));
    const found = pages.filter((page) => `${page.group} ${page.label}`.toLowerCase().includes(query)).slice(0, 6);
    if (items.some((item) => item.key === 'crm')) {
      found.push({ path: `/admin/crm?q=${encodeURIComponent(text.trim())}`, label: `Find "${text.trim()}" in CRM`, group: '' });
    }
    return found;
  }, [items, query, text]);

  const go = (result) => {
    if (!result) return;
    navigate(result.path);
    setText('');
    setOpen(false);
    onDone?.();
  };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (results.length) setAt((old) => (old + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(results[at]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      onDone?.();
    }
  };

  return (
    <div className="nav-search" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <NavIcon name="search" size={18} />
      <input
        type="search"
        value={text}
        placeholder="Search a page, mobile number or shop"
        aria-label="Search a page, mobile number or shop"
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus={autoFocus}
        onChange={(e) => { setText(e.target.value); setAt(0); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {open && query && (
        <ul>
          {results.map((result, i) => (
            <li key={result.path}>
              <button type="button" className={i === at ? 'is-at' : ''} onMouseEnter={() => setAt(i)} onClick={() => go(result)}>
                {result.label}{result.group && <small>{result.group}</small>}
              </button>
            </li>
          ))}
          {!results.length && <li className="nav-search-none">No page with this name</li>}
        </ul>
      )}
    </div>
  );
};

function AdminShell({ navItems, onLogout, pageTitle, children }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const items = useMemo(() => navItems.flatMap((group) => group.items), [navItems]);
  const [isSmall, setIsSmall] = useState(() => window.innerWidth < SMALL_SCREEN);
  const [isWide, setIsWide] = useState(true); // computer: full menu or only icons
  const [drawer, setDrawer] = useState(false); // phone: menu open
  const [searching, setSearching] = useState(false); // phone: search open
  const [opened, setOpened] = useState({});
  const tabsRef = useRef(null);

  useEffect(() => {
    const sync = () => setIsSmall(window.innerWidth < SMALL_SCREEN);
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  // A new page: close what was open over the old one.
  useEffect(() => {
    setDrawer(false);
    setSearching(false);
    setOpened({});
  }, [pathname]);

  useEffect(() => {
    if (!drawer) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setDrawer(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer]);

  const active = items.find((item) => isItemActive(pathname, item));
  const page = active && pagesOf(active).find((p) => pathsOf(p).some((path) => isPathActive(pathname, path)));
  const isInside = !!page && !pathsOf(page).includes(pathname); // a page below a menu page, like one product
  const showBack = isInside || (!page && pathname.split('/').length > 3);
  const title = page?.label || pageTitle;
  const siblings = active?.children?.length > 1 && !isInside ? active.children : null;
  const showLabels = isSmall || isWide;

  // The chosen tab can be outside the screen.
  useEffect(() => {
    const tabs = tabsRef.current;
    const chosen = tabs?.querySelector('.active');
    if (chosen) tabs.scrollLeft = chosen.offsetLeft - 16;
  }, [pathname, isSmall]);

  const renderItem = (item) => {
    const isActive = item === active;
    if (!item.children) {
      return (
        <NavLink key={item.key} to={item.path} className={() => `nav-item ${isActive ? 'active' : ''}`} title={showLabels ? undefined : item.label}>
          <NavIcon name={item.icon} />{showLabels && <span>{item.label}</span>}
        </NavLink>
      );
    }
    const isOpen = showLabels && (opened[item.key] ?? isActive);
    return (
      <div key={item.key}>
        <button
          type="button"
          className={`nav-item ${isActive ? 'active' : ''}`}
          title={showLabels ? undefined : item.label}
          aria-expanded={isOpen}
          onClick={() => {
            if (!showLabels) setIsWide(true);
            setOpened((old) => ({ ...old, [item.key]: showLabels ? !isOpen : true }));
          }}
        >
          <NavIcon name={item.icon} />
          {showLabels && <><span>{item.label}</span><i className={isOpen ? 'is-open' : ''}><NavIcon name="down" size={16} /></i></>}
        </button>
        {isOpen && (
          <div className="nav-sub">
            {item.children.map((child) => <NavLink key={child.path} to={child.path} className={() => (child === page ? 'active' : '')}>{child.label}</NavLink>)}
          </div>
        )}
      </div>
    );
  };

  const bar = BOTTOM_BAR.map((key) => items.find((item) => item.key === key)).filter(Boolean);

  return (
    <div className={`admin-shell-gsc ${isSmall ? 'is-small' : ''} ${showLabels ? '' : 'is-narrow'}`}>
      {isSmall && drawer && <button type="button" className="nav-shade" onClick={() => setDrawer(false)} aria-label="Close menu" />}

      {(!isSmall || drawer) && (
        <aside className="nav-side">
          <div className="nav-logo">
            {showLabels && <NavLink to={items.length ? firstPath(items[0]) : '/admin'}><img src="/deal360-word.png" alt="Deal360" width="125" height="24" /></NavLink>}
            <button type="button" className="nav-round" onClick={() => (isSmall ? setDrawer(false) : setIsWide((old) => !old))} aria-label={isSmall ? 'Close menu' : 'Make the menu smaller or bigger'}>
              <NavIcon name={isSmall ? 'close' : 'menu'} />
            </button>
          </div>
          <nav aria-label="Admin menu">{items.map(renderItem)}</nav>
          <button type="button" className="nav-item nav-logout" onClick={onLogout} title={showLabels ? undefined : 'Log out'}>
            <NavIcon name="logout" />{showLabels && <span>Log out</span>}
          </button>
        </aside>
      )}

      <div className="admin-main-shell">
        <header className="nav-top">
          {isSmall && searching ? (
            <>
              <Search items={items} autoFocus onDone={() => setSearching(false)} />
              <button type="button" className="nav-round" onClick={() => setSearching(false)} aria-label="Close search"><NavIcon name="close" /></button>
            </>
          ) : (
            <>
              {showBack && <button type="button" className="nav-round" onClick={() => navigate(-1)} aria-label="Back"><NavIcon name="back" /></button>}
              <div className="nav-title">
                {isSmall && active?.key === 'today' ? <img src="/deal360-word.png" alt="Deal360" width="115" height="22" /> : <b>{title}</b>}
              </div>
              {isSmall
                ? <button type="button" className="nav-round" onClick={() => setSearching(true)} aria-label="Search"><NavIcon name="search" /></button>
                : <Search items={items} />}
            </>
          )}
        </header>

        {isSmall && siblings && (
          <nav className="nav-tabs" aria-label={active.label} ref={tabsRef}>
            {siblings.map((child) => <NavLink key={child.path} to={child.path} className={() => (child === page ? 'active' : '')}>{child.label}</NavLink>)}
          </nav>
        )}

        <main className="admin-main">
          <div className="admin-stage">
            <div className="admin-content">{children}</div>
          </div>
        </main>
      </div>

      {isSmall && (
        <nav className="nav-bar" aria-label="Main pages">
          {bar.map((item) => (
            <NavLink key={item.key} to={firstPath(item)} className={() => (item === active ? 'active' : '')}><NavIcon name={item.icon} size={22} />{item.label}</NavLink>
          ))}
          <button type="button" className={active && !bar.includes(active) ? 'active' : ''} onClick={() => setDrawer(true)}><NavIcon name="menu" size={22} />More</button>
        </nav>
      )}
    </div>
  );
}

export default AdminShell;
