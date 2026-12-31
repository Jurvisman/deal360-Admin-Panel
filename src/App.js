import { useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AdminShell } from './components';
import {
  AdminDashboardPage,
  CategoriesPage,
  BrandPage,
  AppConfigPage,
  AppVisibilityPage,
  AdminTimezonesPage,
  BusinessViewPage,
  BusinessAddPage,
  BusinessEditPage,
  BusinessAnalyticsPage,
  IndustryPage,
  CollectionPage,
  LoginPage,
  InquiryConfigPage,
  InquiryReportPage,
  MainCategoryPage,
  OtpVerifyPage,
  ProductAttributePage,
  SubCategoryPage,
  SubscriptionAssignPage,
  AddonPricingPage,
  SubscriptionFeaturePage,
  PlansPage,
  SubscriptionPlanPage,
  SubscriptionPlanCreatePage,
  SubscriptionPlanViewPage,
  SubscriptionCouponPage,
  GrowthCoinsPage,
  ErpShopsPage,
  AiQuestionsPage,
  ErpPlansPage,
  AdminUsersPage,
  EmployeePage,
  RolePermissionPage,
  OrderDisputesPage,
  OrderReturnsPage,
  ReviewModerationPage,
  SupportPage,
  SubscriptionRevenuePage,
  AdvertisementRevenuePage,
  PurchaseOrdersPage,
  SalesOrdersPage,
  EscrowPayoutsPage,
  AdvertisementReviewPage,
  AdvertisementViewPage,
  AdPricingConfigPage,
  NotificationBroadcastPage,
  AuditLogsPage,
  KycAssistancePage,
  StorefrontManagementPage,
  StorefrontWebsiteRequestsPage,
  WaitlistLeadsPage,
  Top20LeadsPage,
  MetaLeadsPage,
  CrmPage,
  PeoplePage,
  CatalogPage,
  CatalogViewPage,
  CatalogFormPage,
  QuickAddPage,
  WebsiteCmsPage,
  BlogPage,
  LeadManagementPage,
} from './pages';
import { fetchMyPermissions } from './services/adminApi';
import { PermissionsContext } from './shared/permissions';
import './App.css';
import './styles/DatatableGsc.css';
import './styles/common.css';
import './styles/AdminShell.css';

const DEFAULT_ADMIN_META = {
  title: 'Today',
  // subtitle: 'Track core counts and activity across Deal 360.',
};

const ADMIN_META = [
  {
    match: '/admin/dashboard',
    ...DEFAULT_ADMIN_META,
  },
  {
    matchPrefix: '/admin/businesses',
    title: 'Business',
  },
  {
    matchPrefix: '/admin/storefront',
    title: 'Storefront',
  },
  {
    match: '/admin/users',
    title: 'People',
  },
  {
    matchPrefix: '/admin/users',
    title: 'User',
  },
  {
    match: '/admin/employees',
    title: 'Employee',
  },
  {
    match: '/admin/catalog-manager',
    title: 'Product Masters',
  },
  {
    match: '/admin/catalog-manager/industries',
    title: 'Industry',
  },
  {
    match: '/admin/catalog-manager/main-categories',
    title: 'Main Category',
  },
  {
    match: '/admin/catalog-manager/categories',
    title: 'Categories',
  },
  {
    match: '/admin/catalog-manager/brands',
    title: 'Brand Master',
  },
  {
    match: '/admin/catalog-manager/collections',
    title: 'Collections',
  },
  {
    match: '/admin/catalog-manager/sub-categories',
    title: 'Sub Category',
  },
  {
    match: '/admin/product-attribute',
    title: 'Reusable Fields',
  },
  {
    matchPrefix: '/admin/products',
    title: 'Products',
  },
  {
    matchPrefix: '/admin/services',
    title: 'Services',
  },
  {
    match: '/admin/inquiry/config',
    title: 'Inquiry Config',
  },
  {
    match: '/admin/inquiry/report',
    title: 'Inquiry Report'
  },
  {
    matchPrefix: '/admin/inquiry/leads',
    title: 'Lead Management'
  },
  {
    match: '/admin/subscription/features',
    title: 'Master',
  },
  {
    match: '/admin/subscription/plans',
    title: 'Plans',
  },
  {
    match: '/admin/subscription/addon-pricing',
    title: 'Addon Pricing',
  },
  {
    match: '/admin/subscription/coupons',
    title: 'Coupons',
  },
  {
    match: '/admin/growth-coins',
    title: 'Growth Coins',
    subtitle: 'Manage referral coin rules, wallets, referrals and ledger audit.',
  },
  {
    match: '/admin/erp/ai-questions',
    title: 'AI questions',
    subtitle: 'What shops asked the AI and it had no answer.',
  },
  {
    match: '/admin/erp/shops',
    title: 'ERP Shops',
    subtitle: 'Deal360 ERP shops: plan, trial, add-ons and block.',
  },
  {
    match: '/admin/erp/plans',
    title: 'ERP Plans',
    subtitle: 'Deal360 ERP plan table: price, features and limits.',
  },
  {
    match: '/admin/subscription/assignments',
    title: 'Assign Subscriptions',
  },
  {
    match: '/admin/settings/roles',
    title: 'Role Permission',
  },
  {
    match: '/admin/app-config',
    title: 'CMS',
  },
  {
    match: '/admin/website-cms',
    title: 'Website CMS',
  },
  {
    match: '/admin/blog',
    title: 'Blog',
  },
  {
    match: '/admin/timezones',
    title: 'Timezone',
  },
  {
    match: '/admin/orders/disputes',
    title: 'Order Disputes',
  },
  {
    match: '/admin/orders/returns',
    title: 'Order Returns',
  },
  {
    match: '/admin/orders/reviews',
    title: 'Review Moderation',
  },
  {
    match: '/admin/support',
    title: 'Support',
  },
  {
    match: '/admin/support/waitlist',
    title: 'Waitlist Leads',
  },
  {
    match: '/admin/top20-leads',
    title: 'Website Leads',
    breadcrumbs: ['Support', 'Website Leads'],
  },
  {
    match: '/admin/crm',
    title: 'CRM',
  },
  {
    match: '/admin/meta-leads',
    title: 'Meta Leads',
    breadcrumbs: ['Support', 'Meta Leads'],
  },
  {
    match: '/admin/revenue/subscription',
    title: 'Subscription Revenue',
  },
  {
    match: '/admin/revenue/advertisement',
    title: 'Advertisement Revenue',
    breadcrumbs: ['Revenue Model', 'Advertisement Revenue'],
    type: 'list',
  },
  {
    match: '/admin/advertisement/review',
    title: 'Advertisement Review',
    breadcrumbs: ['Advertisement', 'Ad Review'],
    type: 'list',
  },
  {
    match: '/admin/advertisement/pricing',
    title: 'Ad Pricing Config',
    breadcrumbs: ['Advertisement', 'Pricing Config'],
    // subtitle: 'Manage hourly base rates and multipliers for the pay-per-ad system.',
  },
  {
    match: '/admin/notifications/broadcast',
    title: 'Notification Broadcast',
    breadcrumbs: ['Notifications', 'Broadcast'],
    type: 'list',
  },
  {
    match: '/admin/orders/purchase',
    title: 'Purchase Orders',
    // subtitle: 'Orders where a buyer is purchasing from a seller/business.',
  },
  {
    match: '/admin/orders/sales',
    title: 'Sales Orders',
    // subtitle: 'Orders from the seller/business perspective.',
  },
  {
    match: '/admin/orders/payouts',
    title: 'Escrow Payouts',
    // subtitle: 'Manage seller escrow funds and payouts (Held, Due, Paid).',
  },
];

const getAdminMeta = (pathname) => {
  const exact = ADMIN_META.find((item) => item.match === pathname);
  if (exact) return exact;
  const prefixed = ADMIN_META.find((item) => item.matchPrefix && pathname.startsWith(item.matchPrefix));
  return prefixed || DEFAULT_ADMIN_META;
};

const normalizeAdminPath = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (raw === '/') return '/';
  const normalized = raw.endsWith('/') ? raw.slice(0, -1) : raw;
  if (normalized === '/admin/users/business') {
    return '/admin/businesses';
  }
  if (normalized.startsWith('/admin/users/business/')) {
    return normalized.replace('/admin/users/business', '/admin/businesses');
  }
  // Whoever can open Website Leads can open Meta Leads and the CRM.
  if (normalized === '/admin/meta-leads' || normalized === '/admin/crm') return '/admin/top20-leads';
  return normalized;
};

const buildPermissionState = (permissionPayload) => {
  const paths = new Set();
  const actions = new Set();
  const menuPermissions = Array.isArray(permissionPayload?.menuPermissions) ? permissionPayload.menuPermissions : [];

  menuPermissions.forEach((menu) => {
    (menu?.submenus || []).forEach((submenu) => {
      if (Number(submenu?.enabled) === 0) return;
      const submenuPath = normalizeAdminPath(submenu?.path);
      if (submenuPath) {
        paths.add(submenuPath);
      }
      (submenu?.actions || []).forEach((action) => {
        if (Number(action?.enabled) === 0) return;
        const code = String(action?.code || '').trim().toUpperCase();
        if (code) {
          actions.add(code);
        }
      });
    });
  });

  return { paths, actions };
};

const hasPathAccess = (allowedPaths, path) => {
  const normalized = normalizeAdminPath(path);
  if (!normalized) return false;
  if (allowedPaths.has(normalized)) return true;
  for (const basePath of allowedPaths) {
    if (normalized.startsWith(`${basePath}/`)) {
      return true;
    }
  }
  return false;
};

const getFirstLeafPath = (navGroups) => {
  for (const group of navGroups || []) {
    for (const item of group?.items || []) {
      if (Array.isArray(item?.children) && item.children.length > 0) {
        const childPath = item.children.find((child) => child?.path)?.path;
        if (childPath) return childPath;
      } else if (item?.path) {
        return item.path;
      }
    }
  }
  return '';
};

function PermissionGate({ isLoading, isAllowed, fallbackPath, children }) {
  if (isLoading) {
    return <div className="empty-state">Loading permissions...</div>;
  }
  if (!isAllowed) {
    return <Navigate to={fallbackPath || '/login'} replace />;
  }
  return children;
}

function RequireAuth({ token, children }) {
  const location = useLocation();
  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return children;
}

function AdminLayout({ navItems, onLogout, token }) {
  const location = useLocation();
  const pageMeta = useMemo(() => getAdminMeta(location.pathname), [location.pathname]);
  const [refundAlert, setRefundAlert] = useState(null);
  const [manualPaymentId, setManualPaymentId] = useState('');
  const [audioInterval, setAudioInterval] = useState(null);

  // Helper to start the dynamic audio alert (alarm tune) using Web Audio API
  const startAlarmSound = () => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();

      // Play beeps in intervals
      const intervalId = setInterval(() => {
        try {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);

          osc.type = 'sine';
          osc.frequency.setValueAtTime(880, ctx.currentTime); // A5 note
          gain.gain.setValueAtTime(0.15, ctx.currentTime);

          osc.start();
          osc.stop(ctx.currentTime + 0.2); // beep for 200ms
        } catch (err) {
          console.error("Audio error", err);
        }
      }, 500); // every 500ms

      setAudioInterval((prev) => {
        if (prev) clearInterval(prev);
        return intervalId;
      });
    } catch (e) {
      console.error("AudioContext initialization failed", e);
    }
  };

  // Helper to stop the audio alert
  const stopAlarmSound = () => {
    setAudioInterval((prev) => {
      if (prev) {
        clearInterval(prev);
      }
      return null;
    });
  };

  useEffect(() => {
    if (!token) return;

    let socket = null;
    let reconnectTimeout = null;

    const getWebSocketUrl = (tok) => {
      const base = process.env.REACT_APP_API_BASE || 'http://localhost:8080';
      const wsProto = base.startsWith('https') ? 'wss' : 'ws';
      const host = base.replace(/^https?:\/\//, '');
      return `${wsProto}://${host}/ws?token=${encodeURIComponent(tok)}`;
    };

    const connectWs = () => {
      try {
        const url = getWebSocketUrl(token);
        socket = new WebSocket(url);

        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'ESCROW_REFUND_ALERT') {
              setRefundAlert(data);
              setManualPaymentId(data.paymentId || '');
              startAlarmSound();
            }
          } catch (err) {
            console.error("WebSocket message error", err);
          }
        };

        socket.onclose = () => {
          reconnectTimeout = setTimeout(connectWs, 5000);
        };

        socket.onerror = (err) => {
          console.error("WebSocket error", err);
        };
      } catch (err) {
        console.error("WebSocket connection initiation failed", err);
      }
    };

    connectWs();

    return () => {
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
      stopAlarmSound();
    };
  }, [token]);

  const handleRefund = async (alert_ , paymentId) => {
    const isCart = alert_.sourceType === 'CART';
    if (!isCart && (!paymentId || !paymentId.trim())) {
      alert("Please provide the Razorpay Payment ID to trigger the refund.");
      return;
    }
    try {
      const apiBase = process.env.REACT_APP_API_BASE || 'http://localhost:8080';
      const url = isCart
        ? `${apiBase}/admin/orders/payouts/${alert_.orderId}/refund`
        : `${apiBase}/admin/storefront/orders/${alert_.orderNumber}/refund`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: isCart ? undefined : JSON.stringify({ razorpayPaymentId: paymentId.trim() })
      });
      const resData = await response.json();
      if (response.ok) {
        alert("Refund triggered successfully via Razorpay!");
        stopAlarmSound();
        setRefundAlert(null);
      } else {
        alert("Refund trigger failed: " + (resData.message || "Unknown error"));
      }
    } catch (err) {
      alert("Error calling refund API: " + err.message);
    }
  };

  const handleAcknowledge = () => {
    stopAlarmSound();
    setRefundAlert(null);
  };

  return (
    <>
      <AdminShell
        navItems={navItems}
        onLogout={onLogout}
        pageTitle={pageMeta.title}
      >
        <Outlet />
      </AdminShell>

      {/* Escrow Refund Overlay Modal */}
      {refundAlert && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          backgroundColor: 'rgba(15, 12, 22, 0.75)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 99999
        }}>
          <div style={{
            background: 'linear-gradient(135deg, #1f1b2e 0%, #171424 100%)',
            border: '2px solid rgba(239, 68, 68, 0.4)',
            borderRadius: '16px',
            padding: '32px',
            maxWidth: '480px',
            width: '90%',
            boxShadow: '0 8px 32px rgba(239, 68, 68, 0.25), 0 0 20px rgba(0, 0, 0, 0.5)',
            textAlign: 'center',
            color: '#f3f4f6',
            fontFamily: 'system-ui, -apple-system, sans-serif'
          }}>
            {/* Pulsing Alarm Ring */}
            <div style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              backgroundColor: 'rgba(239, 68, 68, 0.15)',
              border: '2px solid #ef4444',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              margin: '0 auto 20px'
            }}>
              <svg style={{ width: '32px', height: '32px', color: '#ef4444' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>

            <h3 style={{ margin: '0 0 8px 0', fontSize: '22px', fontWeight: '700', color: '#f3f4f6' }}>
              ESCROW REFUND ALERT
            </h3>
            <p style={{ margin: '0 0 20px 0', fontSize: '14px', color: '#9ca3af' }}>
              A customer payment needs immediate refunding due to a canceled {refundAlert.sourceType === 'CART' ? 'order' : 'storefront order'}.
            </p>

            {/* Alert Details Table */}
            <div style={{
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              borderRadius: '8px',
              padding: '16px',
              textAlign: 'left',
              fontSize: '14px',
              marginBottom: '24px',
              border: '1px solid rgba(255, 255, 255, 0.1)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: '#9ca3af' }}>Order Number:</span>
                <span style={{ fontWeight: '600', color: '#ef4444' }}>{refundAlert.orderNumber}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: '#9ca3af' }}>Amount:</span>
                <span style={{ fontWeight: '600', color: '#10b981' }}>₹{Number(refundAlert.amount).toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: '#9ca3af' }}>Reason:</span>
                <span style={{ color: '#f3f4f6' }}>{refundAlert.reason}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ color: '#9ca3af' }}>Buyer Name:</span>
                <span style={{ color: '#f3f4f6' }}>{refundAlert.buyerName}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#9ca3af' }}>Buyer Phone:</span>
                <span style={{ color: '#f3f4f6' }}>{refundAlert.buyerPhone}</span>
              </div>
            </div>

            {/* Manual Payment ID Input — only needed for storefront orders, which don't store the payment ID */}
            {refundAlert.sourceType !== 'CART' && (
              <div style={{ marginBottom: '24px', textAlign: 'left' }}>
                <label style={{ display: 'block', fontSize: '13px', color: '#9ca3af', marginBottom: '6px', fontWeight: '500' }}>
                  Confirm Razorpay Payment ID:
                </label>
                <input
                  type="text"
                  value={manualPaymentId}
                  onChange={(e) => setManualPaymentId(e.target.value)}
                  placeholder="e.g. pay_N2hK8zJ9xQW"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    backgroundColor: 'rgba(255, 255, 255, 0.05)',
                    color: '#f3f4f6',
                    fontSize: '14px',
                    outline: 'none'
                  }}
                />
              </div>
            )}

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                type="button"
                onClick={() => handleRefund(refundAlert, manualPaymentId)}
                style={{
                  flex: 1,
                  padding: '12px 16px',
                  backgroundColor: '#ef4444',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  fontSize: '14px'
                }}
              >
                Refund Instantly
              </button>
              <button
                type="button"
                onClick={handleAcknowledge}
                style={{
                  padding: '12px 16px',
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  color: '#9ca3af',
                  border: 'none',
                  borderRadius: '8px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  fontSize: '14px'
                }}
              >
                Acknowledge & Mute
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function AppRoutes() {
  const location = useLocation();
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [authToken, setAuthToken] = useState(() => localStorage.getItem('authToken') || '');
  const [authUserId, setAuthUserId] = useState(() => {
    const stored = localStorage.getItem('authUserId');
    return stored ? Number(stored) : null;
  });
  const [redirectPath, setRedirectPath] = useState('/admin/dashboard');
  const [permissionPayload, setPermissionPayload] = useState(null);
  const [isPermissionLoading, setIsPermissionLoading] = useState(() => Boolean(localStorage.getItem('authToken')));

  useEffect(() => {
    const fromPath = location.state?.from?.pathname;
    const redirectTo = location.state?.redirectTo;
    if (fromPath) {
      setRedirectPath(fromPath);
      return;
    }
    if (redirectTo) {
      setRedirectPath(redirectTo);
      return;
    }
    if (location.pathname === '/login') {
      setRedirectPath('/admin/dashboard');
    }
  }, [location.pathname, location.state]);

  useEffect(() => {
    if (!authToken) {
      setPermissionPayload(null);
      setIsPermissionLoading(false);
      return;
    }

    let active = true;
    const loadPermissions = async () => {
      setIsPermissionLoading(true);
      try {
        const response = await fetchMyPermissions(authToken);
        if (!active) return;
        if (response?.menuPermissions) {
          setPermissionPayload(response);
        } else if (response?.data?.menuPermissions) {
          setPermissionPayload(response.data);
        } else {
          setPermissionPayload({ menuPermissions: [] });
        }
      } catch (error) {
        if (!active) return;
        setPermissionPayload({ menuPermissions: [] });
        if (error?.status === 401) {
          setAuthToken('');
          setAuthUserId(null);
          localStorage.removeItem('authToken');
          localStorage.removeItem('authUserId');
          navigate('/login', { replace: true });
        }
      } finally {
        if (active) {
          setIsPermissionLoading(false);
        }
      }
    };

    loadPermissions();
    return () => {
      active = false;
    };
  }, [authToken]);

  // Nine groups. A page that is not here still opens by its address.
  const allNavItems = useMemo(
    () => [
      {
        title: 'Menu',
        items: [
          { key: 'today', path: '/admin/dashboard', label: 'Today', icon: 'home' },
          { key: 'crm', path: '/admin/crm', label: 'CRM', icon: 'users' },
          // `also`: pages that are opened from inside People.
          { key: 'people', path: '/admin/businesses', also: ['/admin/users', '/admin/support/kyc-assistance', '/admin/erp/shops'], label: 'People', icon: 'shop' },
          {
            key: 'orders',
            label: 'Orders',
            icon: 'cart',
            children: [
              { path: '/admin/inquiry/leads', label: 'Buyer leads' },
              { path: '/admin/orders/returns', label: 'Returns' },
              { path: '/admin/orders/disputes', label: 'Disputes' },
              { path: '/admin/orders/purchase', label: 'Purchase orders' },
              { path: '/admin/orders/sales', label: 'Sales orders' },
              { path: '/admin/orders/reviews', label: 'Reviews' },
            ],
          },
          {
            key: 'catalog',
            label: 'Catalog',
            icon: 'box',
            children: [
              { path: '/admin/products', also: ['/admin/services'], label: 'Products and services' },
              { path: '/admin/catalog-manager/categories', label: 'Categories' },
              { path: '/admin/catalog-manager/collections', label: 'Collections' },
              { path: '/admin/catalog-manager/brands', label: 'Brands' },
              { path: '/admin/product-attribute', label: 'Product fields' },
            ],
          },
          {
            key: 'money',
            label: 'Money',
            icon: 'money',
            children: [
              { path: '/admin/revenue/subscription', label: 'Plan income' },
              { path: '/admin/revenue/advertisement', label: 'Ad income' },
              { path: '/admin/orders/payouts', label: 'Payouts' },
              { path: '/admin/subscription/plans', label: 'Plans' },
              { path: '/admin/subscription/coupons', label: 'Coupons' },
              { path: '/admin/growth-coins', label: 'Growth coins' },
            ],
          },
          {
            key: 'marketing',
            label: 'Marketing',
            icon: 'horn',
            children: [
              { path: '/admin/notifications/broadcast', label: 'Notifications' },
              { path: '/admin/advertisement/review', label: 'Check ads' },
              { path: '/admin/advertisement/pricing', label: 'Ad prices' },
              { path: '/admin/blog', label: 'Blog' },
              { path: '/admin/app-config', label: 'App pages' },
              { path: '/admin/website-cms', label: 'Website pages' },
            ],
          },
          { key: 'support', path: '/admin/support', label: 'Support', icon: 'help' },
          {
            key: 'settings',
            label: 'Settings',
            icon: 'gear',
            children: [
              { path: '/admin/employees', label: 'Employees' },
              { path: '/admin/settings/roles', label: 'Roles' },
              { path: '/admin/settings/app-visibility', label: 'App visibility' },
              { path: '/admin/erp/ai-questions', label: 'AI questions' },
              { path: '/admin/timezones', label: 'Timezones' },
              { path: '/admin/settings/logs', label: 'Activity log' },
            ],
          },
        ],
      },
    ],
    []
  );

  const permissionState = useMemo(() => buildPermissionState(permissionPayload), [permissionPayload]);
  const allowedPaths = permissionState.paths;
  const allowedActionCodes = permissionState.actions;

  const permissionsValue = useMemo(() => {
    const hasPermission = (code) => {
      const normalized = String(code || '').trim().toUpperCase();
      if (!normalized) return false;
      return allowedActionCodes.has(normalized);
    };
    const hasAny = (codes) => {
      if (!Array.isArray(codes) || codes.length === 0) return false;
      return codes.some((c) => hasPermission(c));
    };
    const hasAll = (codes) => {
      if (!Array.isArray(codes) || codes.length === 0) return false;
      return codes.every((c) => hasPermission(c));
    };
    return {
      allowedPaths,
      allowedActions: allowedActionCodes,
      hasPermission,
      hasAny,
      hasAll,
    };
  }, [allowedPaths, allowedActionCodes]);

  const canAccessPath = (path) => {
    // no menu right of its own: who may see the ERP shops may see what they asked the AI
    if (path === '/admin/erp/ai-questions') return allowedActionCodes.has('ADMIN_ERP_SHOPS_READ') && hasPathAccess(allowedPaths, '/admin/erp/shops');
    if (!authToken) return false;
    if (isPermissionLoading) return true;
    if (!path) return true;
    if (allowedPaths.size === 0) return false;
    if (
      path === '/admin/storefront' ||
      path.startsWith('/admin/storefront/') ||
      path === '/admin/support/waitlist' ||
      path.startsWith('/admin/support/waitlist') ||
      path === '/admin/orders/payouts' ||
      path.startsWith('/admin/orders/payouts') ||
      path === '/admin/inquiry/leads' ||
      path.startsWith('/admin/inquiry/leads')
    )
      return true;
    return hasPathAccess(allowedPaths, path);
  };

  const navItems = useMemo(() => {
    if (!authToken) return allNavItems;
    if (isPermissionLoading) return allNavItems;
    if (allowedPaths.size === 0) return [];

    const canSeeNavPath = (path) => {
      return canAccessPath(path);
    };

    return allNavItems
      .map((group) => {
        const visibleItems = (group?.items || [])
          .map((item) => {
            if (Array.isArray(item?.children) && item.children.length > 0) {
              const visibleChildren = item.children.map((child) => {
                const path = [child?.path, ...(child?.also || [])].find(canSeeNavPath);
                return path ? { ...child, path } : null;
              }).filter(Boolean);
              if (visibleChildren.length === 0) return null;
              return { ...item, children: visibleChildren };
            }
            if (item?.path === '/admin/storefront') return item;
            const path = [item?.path, ...(item?.also || [])].find(canSeeNavPath);
            return path ? { ...item, path } : null;
          })
          .filter(Boolean);
        if (visibleItems.length === 0) return null;
        return { ...group, items: visibleItems };
      })
      .filter(Boolean);
  }, [allNavItems, authToken, isPermissionLoading, allowedPaths]);

  const firstAllowedAdminPath = useMemo(() => getFirstLeafPath(navItems), [navItems]);
  const defaultAdminPath = firstAllowedAdminPath || '/admin/dashboard';
  const routeFallbackPath = firstAllowedAdminPath || '/login';

  useEffect(() => {
    if (!authToken || isPermissionLoading || !permissionPayload) return;
    if (!location.pathname.startsWith('/admin')) return;
    if (canAccessPath(location.pathname)) return;
    navigate(routeFallbackPath, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authToken, isPermissionLoading, permissionPayload, location.pathname, routeFallbackPath]);

  const handleOtpSent = (digits) => {
    setPhone(digits);
    navigate('/otp', { state: { redirectTo: redirectPath } });
  };

  const handleEditNumber = () => {
    navigate('/login', { state: { redirectTo: redirectPath } });
  };

  const handleVerified = (userData, nextPath) => {
    const accountScope = String(userData?.accountScope || userData?.account_scope || '').toUpperCase();
    if (accountScope !== 'EMPLOYEE') {
      throw new Error('This account is not allowed in Admin Panel. Please use an employee account.');
    }

    const token = userData?.token || '';
    const userId = userData?.id || null;
    setAuthToken(token);
    setAuthUserId(userId);
    setPermissionPayload(null);
    setIsPermissionLoading(Boolean(token));
    if (token) {
      localStorage.setItem('authToken', token);
    } else {
      localStorage.removeItem('authToken');
    }
    if (userId) {
      localStorage.setItem('authUserId', String(userId));
    } else {
      localStorage.removeItem('authUserId');
    }
    navigate(nextPath || redirectPath || '/admin', { replace: true });
  };

  const handleLogout = () => {
    setAuthToken('');
    setAuthUserId(null);
    setPermissionPayload(null);
    setIsPermissionLoading(false);
    localStorage.removeItem('authToken');
    localStorage.removeItem('authUserId');
    navigate('/login', { replace: true });
  };

  const defaultRoute = authToken ? defaultAdminPath : '/login';
  const otpRedirect = location.state?.redirectTo || redirectPath;

  return (
    <Routes>
      <Route path="/" element={<Navigate to={defaultRoute} replace />} />
      <Route
        path="/login"
        element={
          authToken ? (
            <Navigate to={defaultAdminPath} replace />
          ) : (
            <LoginPage initialPhone={phone} onOtpSent={handleOtpSent} />
          )
        }
      />
      <Route
        path="/otp"
        element={
          authToken ? (
            <Navigate to={defaultAdminPath} replace />
          ) : (
            <OtpVerifyPage
              phone={phone}
              onEditNumber={handleEditNumber}
              onVerified={(userData) => handleVerified(userData, otpRedirect)}
            />
          )
        }
      />
      <Route
        path="/admin"
        element={
          <RequireAuth token={authToken}>
            <PermissionsContext.Provider value={permissionsValue}>
              <AdminLayout navItems={navItems} onLogout={handleLogout} token={authToken} />
            </PermissionsContext.Provider>
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to={defaultAdminPath} replace />} />
        <Route
          path="dashboard"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/dashboard')}
              fallbackPath={routeFallbackPath}
            >
              <AdminDashboardPage
                token={authToken}
                canSee={canAccessPath}
                canCallMerchants={allowedActionCodes.has('ADMIN_BUSINESS_READ')}
                canEditLeads={['ADMIN_TOP20_UPDATE', 'ADMIN_WAITLIST_UPDATE'].every((code) => allowedActionCodes.has(code))}
              />
            </PermissionGate>
          }
        />
        <Route
          path="users"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/users') &&
                allowedActionCodes.has('ADMIN_USERS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <PeoplePage tab="users" token={authToken} canSee={canAccessPath} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="businesses"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/businesses') &&
                allowedActionCodes.has('ADMIN_BUSINESS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <PeoplePage tab="business" token={authToken} canSee={canAccessPath} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="businesses/create"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/businesses') && (allowedActionCodes.has('ADMIN_BUSINESS_CREATE') || allowedActionCodes.has('ADMIN_BUSINESS_APPROVE'))}
              fallbackPath={routeFallbackPath}
            >
              <BusinessAddPage token={authToken} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="businesses/:id"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/businesses/:id') &&
                allowedActionCodes.has('ADMIN_BUSINESS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <BusinessViewPage token={authToken} allowedActions={allowedActionCodes} canSee={canAccessPath} />
            </PermissionGate>
          }
        />
        <Route
          path="businesses/:id/edit"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/businesses') &&
                allowedActionCodes.has('ADMIN_BUSINESS_READ') &&
                allowedActionCodes.has('ADMIN_BUSINESS_KYC_UPDATE')
              }
              fallbackPath={routeFallbackPath}
            >
              <BusinessEditPage token={authToken} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="businesses/analytics"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/businesses') && allowedActionCodes.has('ADMIN_BUSINESS_READ')}
              fallbackPath={routeFallbackPath}
            >
              <BusinessAnalyticsPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="users/business"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/businesses') &&
                allowedActionCodes.has('ADMIN_BUSINESS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <Navigate to="/admin/businesses" replace />
            </PermissionGate>
          }
        />
        <Route
          path="users/business/:id"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/businesses/:id') &&
                allowedActionCodes.has('ADMIN_BUSINESS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <BusinessViewPage token={authToken} allowedActions={allowedActionCodes} canSee={canAccessPath} />
            </PermissionGate>
          }
        />
        <Route
          path="users/business/:id/edit"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/businesses') &&
                allowedActionCodes.has('ADMIN_BUSINESS_READ') &&
                allowedActionCodes.has('ADMIN_BUSINESS_KYC_UPDATE')
              }
              fallbackPath={routeFallbackPath}
            >
              <BusinessEditPage token={authToken} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="users/:id"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/users') &&
                allowedActionCodes.has('ADMIN_USERS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <AdminUsersPage token={authToken} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="employees"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/employees') &&
                allowedActionCodes.has('ADMIN_EMPLOYEES_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <EmployeePage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="catalog-manager"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/catalog-manager')}
              fallbackPath={routeFallbackPath}
            >
              <Navigate to="/admin/catalog-manager/categories" replace />
            </PermissionGate>
          }
        />
        <Route
          path="catalog-manager/industries"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/catalog-manager/industries') &&
                allowedActionCodes.has('ADMIN_INDUSTRY_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <IndustryPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="catalog-manager/main-categories"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/catalog-manager/main-categories') &&
                allowedActionCodes.has('ADMIN_MAIN_CATEGORY_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <MainCategoryPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="catalog-manager/categories"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/catalog-manager/categories') &&
                allowedActionCodes.has('ADMIN_CATEGORY_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <CategoriesPage token={authToken} canSee={canAccessPath} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="catalog-manager/brands"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/catalog-manager/brands') &&
                allowedActionCodes.has('ADMIN_BRAND_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <BrandPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="catalog-manager/collections"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/catalog-manager/collections') &&
                allowedActionCodes.has('ADMIN_COLLECTION_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <CollectionPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="catalog-manager/sub-categories"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/catalog-manager/sub-categories') &&
                allowedActionCodes.has('ADMIN_SUB_CATEGORY_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <SubCategoryPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="product-attribute"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/product-attribute') &&
                allowedActionCodes.has('ADMIN_DYNAMIC_FIELDS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <ProductAttributePage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="products"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/products') &&
                allowedActionCodes.has('ADMIN_PRODUCTS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <CatalogPage kind="PRODUCT" token={authToken} adminUserId={authUserId} canSee={canAccessPath} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="products/create"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/products') &&
                allowedActionCodes.has('ADMIN_PRODUCTS_READ') &&
                allowedActionCodes.has('ADMIN_PRODUCTS_CREATE')
              }
              fallbackPath={routeFallbackPath}
            >
              <CatalogFormPage key="PRODUCT" kind="PRODUCT" token={authToken} adminUserId={authUserId} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="products/quick-add"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/products') &&
                allowedActionCodes.has('ADMIN_PRODUCTS_READ') &&
                allowedActionCodes.has('ADMIN_PRODUCTS_CREATE')
              }
              fallbackPath={routeFallbackPath}
            >
              <QuickAddPage token={authToken} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="products/:id"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/products') &&
                allowedActionCodes.has('ADMIN_PRODUCTS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <CatalogViewPage kind="PRODUCT" token={authToken} adminUserId={authUserId} canSee={canAccessPath} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="products/:id/edit"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/products') &&
                allowedActionCodes.has('ADMIN_PRODUCTS_READ') &&
                allowedActionCodes.has('ADMIN_PRODUCTS_UPDATE')
              }
              fallbackPath={routeFallbackPath}
            >
              <CatalogFormPage key="PRODUCT" kind="PRODUCT" token={authToken} adminUserId={authUserId} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="services"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/services') &&
                allowedActionCodes.has('ADMIN_CATALOG_MANAGER_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <CatalogPage kind="SERVICE" token={authToken} adminUserId={authUserId} canSee={canAccessPath} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="services/create"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/services') &&
                allowedActionCodes.has('ADMIN_CATALOG_MANAGER_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <CatalogFormPage key="SERVICE" kind="SERVICE" token={authToken} adminUserId={authUserId} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="services/:id"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/services') &&
                allowedActionCodes.has('ADMIN_CATALOG_MANAGER_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <CatalogViewPage kind="SERVICE" token={authToken} adminUserId={authUserId} canSee={canAccessPath} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="services/:id/edit"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/services') &&
                allowedActionCodes.has('ADMIN_CATALOG_MANAGER_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <CatalogFormPage key="SERVICE" kind="SERVICE" token={authToken} adminUserId={authUserId} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route path="storefront" element={<PermissionGate isLoading={isPermissionLoading} isAllowed={canAccessPath('/admin/storefront')} fallbackPath={routeFallbackPath}><StorefrontManagementPage token={authToken} /></PermissionGate>} />
        <Route path="storefront/website-requests" element={<PermissionGate isLoading={isPermissionLoading} isAllowed={canAccessPath('/admin/storefront/website-requests')} fallbackPath={routeFallbackPath}><StorefrontWebsiteRequestsPage token={authToken} /></PermissionGate>} />
        <Route
          path="inquiry/config"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/inquiry/config') &&
                allowedActionCodes.has('ADMIN_INQUIRY_CONFIG_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <InquiryConfigPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="inquiry/report"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/inquiry/report') &&
                allowedActionCodes.has('ADMIN_INQUIRY_REPORT_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <InquiryReportPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="inquiry/leads"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/inquiry/leads') &&
                allowedActionCodes.has('ADMIN_INQUIRY_REPORT_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <LeadManagementPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="subscription/overview"
          element={<Navigate to="/admin/revenue/subscription" replace />}
        />
        <Route
          path="subscription/features"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/subscription/features') &&
                allowedActionCodes.has('ADMIN_SUBSCRIPTION_FEATURES_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <SubscriptionFeaturePage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="subscription/plans"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/subscription/plans') &&
                allowedActionCodes.has('ADMIN_SUBSCRIPTION_PLANS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <PlansPage token={authToken} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="subscription/plans/old"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/subscription/plans') &&
                allowedActionCodes.has('ADMIN_SUBSCRIPTION_PLANS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <SubscriptionPlanPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="subscription/plans/:id"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/subscription/plans') &&
                allowedActionCodes.has('ADMIN_SUBSCRIPTION_PLANS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <SubscriptionPlanViewPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="subscription/plans/new"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/subscription/plans') &&
                allowedActionCodes.has('ADMIN_SUBSCRIPTION_PLANS_CREATE')
              }
              fallbackPath={routeFallbackPath}
            >
              <SubscriptionPlanCreatePage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="subscription/plans/:id/edit"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/subscription/plans') &&
                allowedActionCodes.has('ADMIN_SUBSCRIPTION_PLANS_UPDATE')
              }
              fallbackPath={routeFallbackPath}
            >
              <SubscriptionPlanCreatePage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="subscription/assignments"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/subscription/assignments')}
              fallbackPath={routeFallbackPath}
            >
              <SubscriptionAssignPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="subscription/addon-pricing"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/subscription/addon-pricing')}
              fallbackPath={routeFallbackPath}
            >
              <AddonPricingPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="subscription/coupons"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/subscription/coupons') &&
                allowedActionCodes.has('ADMIN_SUBSCRIPTION_COUPON_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <SubscriptionCouponPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="erp/ai-questions"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/erp/ai-questions')}
              fallbackPath={routeFallbackPath}
            >
              <AiQuestionsPage token={authToken} canUpdate={allowedActionCodes.has('ADMIN_ERP_SHOPS_UPDATE')} />
            </PermissionGate>
          }
        />
        <Route
          path="erp/shops"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/erp/shops') && allowedActionCodes.has('ADMIN_ERP_SHOPS_READ')}
              fallbackPath={routeFallbackPath}
            >
              <ErpShopsPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="erp/plans"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/erp/plans') && allowedActionCodes.has('ADMIN_ERP_PLANS_READ')}
              fallbackPath={routeFallbackPath}
            >
              <ErpPlansPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="growth-coins"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/growth-coins') &&
                allowedActionCodes.has('ADMIN_GROWTH_COINS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <GrowthCoinsPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="settings/roles"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/settings/roles')}
              fallbackPath={routeFallbackPath}
            >
              <RolePermissionPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="settings/app-visibility"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/settings/app-visibility') &&
                allowedActionCodes.has('ADMIN_APP_VISIBILITY_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <AppVisibilityPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="settings/roles/:id"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/settings/roles')}
              fallbackPath={routeFallbackPath}
            >
              <RolePermissionPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="app-config"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/app-config') &&
                allowedActionCodes.has('ADMIN_APP_CONFIG_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <AppConfigPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="website-cms"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/website-cms') &&
                allowedActionCodes.has('ADMIN_WEBSITE_CMS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <WebsiteCmsPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="blog"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/blog') &&
                allowedActionCodes.has('ADMIN_BLOG_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <BlogPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="timezones"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/timezones')}
              fallbackPath={routeFallbackPath}
            >
              <AdminTimezonesPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="orders/disputes"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/orders/disputes') &&
                allowedActionCodes.has('ADMIN_ORDER_DISPUTES_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <OrderDisputesPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="orders/returns"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/orders/returns') &&
                allowedActionCodes.has('ADMIN_ORDER_RETURNS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <OrderReturnsPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="orders/reviews"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/orders/reviews') &&
                allowedActionCodes.has('ADMIN_REVIEWS_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <ReviewModerationPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="orders/purchase"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/orders/purchase')}
              fallbackPath={routeFallbackPath}
            >
              <PurchaseOrdersPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="orders/payouts"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/orders/payouts')}
              fallbackPath={routeFallbackPath}
            >
              <EscrowPayoutsPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="orders/sales"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/orders/sales')}
              fallbackPath={routeFallbackPath}
            >
              <SalesOrdersPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="revenue/subscription"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/revenue/subscription')}
              fallbackPath={routeFallbackPath}
            >
              <SubscriptionRevenuePage token={authToken} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="revenue/advertisement"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/revenue/advertisement')}
              fallbackPath={routeFallbackPath}
            >
              <AdvertisementRevenuePage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="advertisement/review"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/advertisement/review')}
              fallbackPath={routeFallbackPath}
            >
              <AdvertisementReviewPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="notifications/broadcast"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/notifications/broadcast')}
              fallbackPath={routeFallbackPath}
            >
              <NotificationBroadcastPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="advertisement/review/:id"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/advertisement/review')}
              fallbackPath={routeFallbackPath}
            >
              <AdvertisementViewPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="advertisement/pricing"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/advertisement/pricing')}
              fallbackPath={routeFallbackPath}
            >
              <AdPricingConfigPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="settings/logs"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/settings/logs')}
              fallbackPath={routeFallbackPath}
            >
              <AuditLogsPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="support"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/support')}
              fallbackPath={routeFallbackPath}
            >
              <SupportPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="support/kyc-assistance"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={
                canAccessPath('/admin/support/kyc-assistance') &&
                allowedActionCodes.has('ADMIN_KYC_ASSISTANCE_READ')
              }
              fallbackPath={routeFallbackPath}
            >
              <KycAssistancePage token={authToken} currentUser={authUserId} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="support/waitlist"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/support/waitlist')}
              fallbackPath={routeFallbackPath}
            >
              <WaitlistLeadsPage token={authToken} />
            </PermissionGate>
          }
        />
        <Route
          path="top20-leads"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/top20-leads') && allowedActionCodes.has('ADMIN_TOP20_READ')}
              fallbackPath={routeFallbackPath}
            >
              <Top20LeadsPage token={authToken} canEdit={allowedActionCodes.has('ADMIN_TOP20_UPDATE')} />
            </PermissionGate>
          }
        />
        <Route
          path="crm"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/crm') && allowedActionCodes.has('ADMIN_TOP20_READ')}
              fallbackPath={routeFallbackPath}
            >
              <CrmPage
                token={authToken}
                canEdit={['ADMIN_TOP20_UPDATE', 'ADMIN_WAITLIST_UPDATE'].every((code) => allowedActionCodes.has(code))}
                canUpload={allowedActionCodes.has('ADMIN_TOP20_UPDATE')}
                canEditContest={allowedActionCodes.has('ADMIN_TOP20_UPDATE')}
              />
            </PermissionGate>
          }
        />
        <Route
          path="meta-leads"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/meta-leads') && allowedActionCodes.has('ADMIN_TOP20_READ')}
              fallbackPath={routeFallbackPath}
            >
              <MetaLeadsPage token={authToken} canEdit={allowedActionCodes.has('ADMIN_TOP20_UPDATE')} />
            </PermissionGate>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
