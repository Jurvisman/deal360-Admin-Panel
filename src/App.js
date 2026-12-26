import { useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AdminShell } from './components';
import {
  AdminDashboardPage,
  CategoryPage,
  BrandPage,
  AppConfigPage,
  AppVisibilityPage,
  AdminTimezonesPage,
  BusinessPage,
  BusinessCreatePage,
  BusinessProfileEditPage,
  BusinessAnalyticsPage,
  IndustryPage,
  CollectionPage,
  LoginPage,
  InquiryConfigPage,
  InquiryReportPage,
  MainCategoryPage,
  OtpVerifyPage,
  ProductAttributePage,
  ProductCreatePage,
  ProductPage,
  SubCategoryPage,
  SubscriptionAssignPage,
  AddonPricingPage,
  SubscriptionFeaturePage,
  SubscriptionPlanPage,
  SubscriptionPlanCreatePage,
  SubscriptionPlanViewPage,
  SubscriptionCouponPage,
  GrowthCoinsPage,
  ErpShopsPage,
  ErpPlansPage,
  AdminUsersPage,
  UserDirectoryPage,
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
  ServicePage,
  ServiceCreatePage,
  StorefrontManagementPage,
  StorefrontWebsiteRequestsPage,
  WaitlistLeadsPage,
  Top20LeadsPage,
  MetaLeadsPage,
  WebsiteCmsPage,
  BlogPage,
  LeadManagementPage,
} from './pages';
import { fetchMyPermissions } from './services/adminApi';
import { PermissionsContext } from './shared/permissions';
import './App.css';
import './styles/AdminShellGsc.css';
import './styles/DatatableGsc.css';
import './styles/common.css';

const ICONS = {
  dashboard: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 4h7v7H4V4Zm9 0h7v4h-7V4ZM4 13h7v7H4v-7Zm9-2h7v9h-7v-9Z"
        fill="currentColor"
      />
    </svg>
  ),
  users: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M8 12a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm8.5-2.5a3 3 0 1 1 0-6 3 3 0 0 1 0 6ZM2.5 20a5.5 5.5 0 0 1 11 0v1h-11v-1Zm12 1v-1a7 7 0 0 0-1.2-3.9 5 5 0 0 1 8.2 3.9v1h-7Z"
        fill="currentColor"
      />
    </svg>
  ),
  employee: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM4 19a8 8 0 1 1 16 0v2H4v-2Zm16-8h-2V9h-2V7h2V5h2v2h2v2h-2v2Z"
        fill="currentColor"
      />
    </svg>
  ),
  business: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 20V7.5L12 4l8 3.5V20h-2v-2H6v2H4Zm4-4h2v-2H8v2Zm0-4h2v-2H8v2Zm6 4h2v-2h-2v2Zm0-4h2v-2h-2v2Z"
        fill="currentColor"
      />
    </svg>
  ),
  catalog: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 6h7v6H4V6Zm9 0h7v4h-7V6ZM4 14h7v4H4v-4Zm9-2h7v6h-7v-6Z" fill="currentColor" />
    </svg>
  ),
  attributes: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 5h6v6H4V5Zm10 0h6v6h-6V5ZM4 13h6v6H4v-6Zm9 2h7v2h-7v-2Z"
        fill="currentColor"
      />
    </svg>
  ),
  services: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8Zm-1-13h2v6h-2V7Zm0 8h2v2h-2v-2Z" fill="currentColor" />
    </svg>
  ),
  products: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M7 4h10l2 4H5l2-4Zm-2 6h14v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9Zm5 2v2h4v-2h-4Z"
        fill="currentColor"
      />
    </svg>
  ),
  inquiryConfig: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3 4 7v6c0 4.4 3 7.6 8 9 5-1.4 8-4.6 8-9V7l-8-4Zm-1 6h2v5h-2V9Zm0 6h2v2h-2v-2Z"
        fill="currentColor"
      />
    </svg>
  ),
  inquiryReport: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 4h14v16H5V4Zm3 4h8v2H8V8Zm0 4h8v2H8v-2Zm0 4h5v2H8v-2Z" fill="currentColor" />
    </svg>
  ),
  subOverview: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 5h16v4H4V5Zm0 6h7v8H4v-8Zm9 0h7v8h-7v-8Z"
        fill="currentColor"
      />
    </svg>
  ),
  subFeatures: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3 3 7l9 4 9-4-9-4Zm9 6v8l-9 4-9-4V9l9 4 9-4Z" fill="currentColor" />
    </svg>
  ),
  subPlans: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 4h12v4H6V4Zm-2 6h16v10H4V10Zm4 2v6h2v-6H8Zm6 0v6h2v-6h-2Z" fill="currentColor" />
    </svg>
  ),
  subAssignments: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M7 4h10v3H7V4Zm-3 5h16v11H4V9Zm4 2v2h8v-2H8Zm0 4v2h5v-2H8Z"
        fill="currentColor"
      />
    </svg>
  ),
  advertisement: (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M4 11v7h2v-3h2l5 3V6l-5 3H4v2Zm11-4c2.76 0 5 2.24 5 5s-2.24 5-5 5v-2c1.66 0 3-1.34 3-3s-1.34-3-3-3V7Z"/>
    </svg>
  ),
  appConfig: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 4a2 2 0 0 1 2 2v1.1a6.8 6.8 0 0 1 1.9.8l.8-.8a2 2 0 1 1 2.8 2.8l-.8.8c.3.6.6 1.2.8 1.9H20a2 2 0 1 1 0 4h-1.1a6.8 6.8 0 0 1-.8 1.9l.8.8a2 2 0 1 1-2.8 2.8l-.8-.8c-.6.3-1.2.6-1.9.8V20a2 2 0 1 1-4 0v-1.1a6.8 6.8 0 0 1-1.9-.8l-.8.8a2 2 0 1 1-2.8-2.8l.8-.8a6.8 6.8 0 0 1-.8-1.9H4a2 2 0 1 1 0-4h1.1c.2-.7.5-1.3.8-1.9l-.8-.8a2 2 0 1 1 2.8-2.8l.8.8c.6-.3 1.2-.6 1.9-.8V6a2 2 0 0 1 2-2Zm0 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"
        fill="currentColor"
      />
    </svg>
  ),
  settingsRole: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2 4 5v6c0 5 3.4 9 8 11 4.6-2 8-6 8-11V5l-8-3Zm1 5v4h3v2h-3v3h-2v-3H8v-2h3V7h2Z"
        fill="currentColor"
      />
    </svg>
  ),
  timezones: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8Zm1-13h-2v6l4.8 2.8 1-1.7-3.8-2.2V7Z"
        fill="currentColor"
      />
    </svg>
  ),
  disputes: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2a9 9 0 0 0-9 9c0 3.9 2.5 7.3 6.1 8.5l2.4 2.6c.3.3.9.1.9-.3v-2.1h1.6a9 9 0 0 0 0-18Zm-3 8h6v2H9v-2Zm0-3h6v2H9V7Zm0 6h4v2H9v-2Z"
        fill="currentColor"
      />
    </svg>
  ),
  returns: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3a9 9 0 1 0 9 9h-2a7 7 0 1 1-7-7V3Zm1 4v4l3 2-1 1.7-4-2.4V7h2Z"
        fill="currentColor"
      />
    </svg>
  ),
  revenue: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M3 3v18h18v-2H5V3H3Zm14 4-4 4 4 4 2-2-2-2 2-2-2-2Zm-6 2L5 13v2l6 2 6-4v-2l-6-2Z"
        fill="currentColor"
      />
    </svg>
  ),
  support: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Zm1 17h-2v-2h2v2Zm2.07-7.75-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H8c0-2.21 1.79-4 4-4s4 1.79 4 4c0 .88-.36 1.68-.93 2.25Z"
        fill="currentColor"
      />
    </svg>
  ),
  orders: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z"
        fill="currentColor"
      />
    </svg>
  ),
};

const NAV_TONES = {
  dashboard: { base: '#4F46E5', soft: 'rgba(79, 70, 229, 0.14)', shadow: 'rgba(79, 70, 229, 0.35)' },
  users: { base: '#16A34A', soft: 'rgba(22, 163, 74, 0.16)', shadow: 'rgba(22, 163, 74, 0.3)' },
  business: { base: '#417914', soft: 'rgba(65, 121, 20, 0.16)', shadow: 'rgba(65, 121, 20, 0.28)' },
  employee: { base: '#0EA5E9', soft: 'rgba(14, 165, 233, 0.16)', shadow: 'rgba(14, 165, 233, 0.3)' },
  catalog: { base: '#F59E0B', soft: 'rgba(245, 158, 11, 0.16)', shadow: 'rgba(245, 158, 11, 0.3)' },
  fields: { base: '#8B5CF6', soft: 'rgba(139, 92, 246, 0.16)', shadow: 'rgba(139, 92, 246, 0.3)' },
  products: { base: '#14B8A6', soft: 'rgba(20, 184, 166, 0.16)', shadow: 'rgba(20, 184, 166, 0.3)' },
  services: { base: '#6366F1', soft: 'rgba(99, 102, 241, 0.16)', shadow: 'rgba(99, 102, 241, 0.3)' },
  inquiryConfig: { base: '#F97316', soft: 'rgba(249, 115, 22, 0.16)', shadow: 'rgba(249, 115, 22, 0.3)' },
  inquiryReport: { base: '#EF4444', soft: 'rgba(239, 68, 68, 0.16)', shadow: 'rgba(239, 68, 68, 0.3)' },
  subOverview: { base: '#3B82F6', soft: 'rgba(59, 130, 246, 0.16)', shadow: 'rgba(59, 130, 246, 0.3)' },
  subFeatures: { base: '#10B981', soft: 'rgba(16, 185, 129, 0.16)', shadow: 'rgba(16, 185, 129, 0.3)' },
  subPlans: { base: '#A855F7', soft: 'rgba(168, 85, 247, 0.16)', shadow: 'rgba(168, 85, 247, 0.3)' },
  subAssignments: { base: '#EAB308', soft: 'rgba(234, 179, 8, 0.16)', shadow: 'rgba(234, 179, 8, 0.3)' },
  appConfig: { base: '#0EA5E9', soft: 'rgba(14, 165, 233, 0.16)', shadow: 'rgba(14, 165, 233, 0.3)' },
  settingsRole: { base: '#334155', soft: 'rgba(51, 65, 85, 0.14)', shadow: 'rgba(51, 65, 85, 0.3)' },
  timezones: { base: '#2563EB', soft: 'rgba(37, 99, 235, 0.16)', shadow: 'rgba(37, 99, 235, 0.3)' },
  disputes: { base: '#EF4444', soft: 'rgba(239, 68, 68, 0.16)', shadow: 'rgba(239, 68, 68, 0.3)' },
  returns: { base: '#F97316', soft: 'rgba(249, 115, 22, 0.16)', shadow: 'rgba(249, 115, 22, 0.3)' },
  revenue: { base: '#059669', soft: 'rgba(5, 150, 105, 0.16)', shadow: 'rgba(5, 150, 105, 0.3)' },
  support: { base: '#7C3AED', soft: 'rgba(124, 58, 237, 0.16)', shadow: 'rgba(124, 58, 237, 0.3)' },
  orders: { base: '#DC2626', soft: 'rgba(220, 38, 38, 0.16)', shadow: 'rgba(220, 38, 38, 0.3)' },
};

const DEFAULT_ADMIN_META = {
  title: 'Dashboard',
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
    matchPrefix: '/admin/users',
    title: 'Users',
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
    title: 'Category',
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
    title: 'Subscription',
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
  // Whoever can open Website Leads can open Meta Leads.
  if (normalized === '/admin/meta-leads') return '/admin/top20-leads';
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
        pageSubtitle={pageMeta.subtitle}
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

  const allNavItems = useMemo(
    () => [
      {
        title: 'Menu',
        items: [
          { path: '/admin/dashboard', label: 'Dashboard', icon: ICONS.dashboard, tone: NAV_TONES.dashboard },
          { path: '/admin/users', label: 'User', icon: ICONS.users, tone: NAV_TONES.users, exact: true },
          { path: '/admin/businesses', label: 'Business', icon: ICONS.business, tone: NAV_TONES.business },
          { path: '/admin/products', label: 'Product', icon: ICONS.products, tone: NAV_TONES.products },
          { path: '/admin/services', label: 'Service', icon: ICONS.services, tone: NAV_TONES.services },
          {
            key: 'storefront-root',
            label: 'Storefront',
            icon: ICONS.dashboard,
            tone: NAV_TONES.dashboard,
            children: [
              { path: '/admin/storefront/website-requests', label: 'Website Requests', icon: ICONS.dashboard, tone: NAV_TONES.dashboard },
            ],
          },
          {
            key: 'product-masters-root',
            label: 'Product Masters',
            icon: ICONS.catalog,
            tone: NAV_TONES.catalog,
            children: [
              { path: '/admin/catalog-manager/industries', label: 'Industry', icon: ICONS.catalog, tone: NAV_TONES.catalog },
              { path: '/admin/catalog-manager/main-categories', label: 'Main Category', icon: ICONS.catalog, tone: NAV_TONES.catalog },
              { path: '/admin/catalog-manager/categories', label: 'Category', icon: ICONS.catalog, tone: NAV_TONES.catalog },
              { path: '/admin/catalog-manager/collections', label: 'Collections', icon: ICONS.catalog, tone: NAV_TONES.catalog },
              { path: '/admin/catalog-manager/brands', label: 'Brand Master', icon: ICONS.catalog, tone: NAV_TONES.catalog },
              { path: '/admin/catalog-manager/sub-categories', label: 'Sub-Category', icon: ICONS.catalog, tone: NAV_TONES.catalog },
              { path: '/admin/product-attribute', label: 'Reusable Fields', icon: ICONS.attributes, tone: NAV_TONES.fields },
            ],
          },
          {
            key: 'inquiry-root',
            label: 'Inquiry',
            icon: ICONS.inquiryConfig,
            tone: NAV_TONES.inquiryConfig,
            children: [
              { path: '/admin/inquiry/config', label: 'Inquiry Config', icon: ICONS.inquiryConfig, tone: NAV_TONES.inquiryConfig },
              { path: '/admin/inquiry/report', label: 'Inquiry Report', icon: ICONS.inquiryReport, tone: NAV_TONES.inquiryReport },
              { path: '/admin/inquiry/leads', label: 'Lead Management', icon: ICONS.inquiryReport, tone: NAV_TONES.inquiryReport },
            ],
          },
          {
            key: 'subscription-root',
            label: 'Subscription',
            icon: ICONS.subOverview,
            tone: NAV_TONES.subOverview,
            children: [
              { path: '/admin/subscription/features', label: 'Features', icon: ICONS.subFeatures, tone: NAV_TONES.subFeatures },
              { path: '/admin/subscription/plans', label: 'Plan', icon: ICONS.subPlans, tone: NAV_TONES.subPlans },
              { path: '/admin/subscription/addon-pricing', label: 'Addon Pricing', icon: ICONS.subPlans, tone: NAV_TONES.subAssignments },
              { path: '/admin/subscription/coupons', label: 'Coupons', icon: ICONS.subAssignments, tone: NAV_TONES.subAssignments },
              { path: '/admin/growth-coins', label: 'Growth Coins', icon: ICONS.revenue, tone: NAV_TONES.subAssignments },
              { path: '/admin/erp/shops', label: 'ERP Shops', icon: ICONS.subAssignments, tone: NAV_TONES.subPlans },
              { path: '/admin/erp/plans', label: 'ERP Plans', icon: ICONS.subPlans, tone: NAV_TONES.subPlans },
            ],
          },
          {
            key: 'revenue-model-root',
            label: 'Revenue Model',
            icon: ICONS.revenue,
            tone: NAV_TONES.revenue,
            children: [
              { path: '/admin/revenue/subscription', label: 'Subscription Revenue', icon: ICONS.revenue, tone: NAV_TONES.revenue },
              { path: '/admin/revenue/advertisement', label: 'Advertisement Revenue', icon: ICONS.revenue, tone: NAV_TONES.revenue },
            ],
          },
          {
            key: 'advertisement',
            label: 'Advertisement',
            icon: ICONS.advertisement,
            basePath: '/admin/advertisement',
            children: [
              { path: '/admin/advertisement/review', label: 'Ad Review', icon: ICONS.settingsRole, tone: NAV_TONES.settingsRole },
              { path: '/admin/advertisement/pricing', label: 'Pricing Config', icon: ICONS.attributes, tone: NAV_TONES.fields },
            ],
          },
          { path: '/admin/notifications/broadcast', label: 'Notifications', icon: ICONS.advertisement, tone: NAV_TONES.revenue },
          { path: '/admin/employees', label: 'Employee', icon: ICONS.employee, tone: NAV_TONES.employee },
          {
            key: 'settings-root',
            label: 'Settings',
            icon: ICONS.settingsRole,
            tone: NAV_TONES.settingsRole,
            children: [
              { path: '/admin/settings/roles', label: 'Role & Permission', icon: ICONS.settingsRole, tone: NAV_TONES.settingsRole },
              { path: '/admin/settings/logs', label: 'Audit Logs', icon: ICONS.settingsRole, tone: NAV_TONES.settingsRole },
              { path: '/admin/settings/app-visibility', label: 'App Visibility', icon: ICONS.appConfig, tone: NAV_TONES.appConfig },
            ],
          },
          { path: '/admin/app-config', label: 'CMS', icon: ICONS.appConfig, tone: NAV_TONES.appConfig },
          { path: '/admin/website-cms', label: 'Website CMS', icon: ICONS.appConfig, tone: NAV_TONES.appConfig },
          { path: '/admin/blog', label: 'Blog', icon: ICONS.appConfig, tone: NAV_TONES.appConfig },
          {
            key: 'location-root',
            label: 'Location',
            icon: ICONS.timezones,
            tone: NAV_TONES.timezones,
            children: [{ path: '/admin/timezones', label: 'Timezone', icon: ICONS.timezones, tone: NAV_TONES.timezones }],
          },
          {
            key: 'orders-root',
            label: 'Orders',
            icon: ICONS.orders,
            tone: NAV_TONES.orders,
            children: [
              { path: '/admin/orders/purchase', label: 'Purchase Orders', icon: ICONS.orders, tone: NAV_TONES.orders },
              { path: '/admin/orders/sales', label: 'Sales Orders', icon: ICONS.orders, tone: NAV_TONES.orders },
              { path: '/admin/orders/payouts', label: 'Escrow Payouts', icon: ICONS.revenue, tone: NAV_TONES.orders },
              { path: '/admin/orders/disputes', label: 'Order Disputes', icon: ICONS.disputes, tone: NAV_TONES.orders },
              { path: '/admin/orders/returns', label: 'Order Returns', icon: ICONS.returns, tone: NAV_TONES.orders },
              { path: '/admin/orders/reviews', label: 'Review Moderation', icon: ICONS.settingsRole, tone: NAV_TONES.orders },
            ],
          },
          {
            key: 'support-root',
            label: 'Support',
            icon: ICONS.support,
            tone: NAV_TONES.support,
            children: [
              { path: '/admin/support', label: 'Tickets', icon: ICONS.support, tone: NAV_TONES.support },
              { path: '/admin/support/kyc-assistance', label: 'KYC Assistance', icon: ICONS.support, tone: NAV_TONES.support },
              { path: '/admin/support/waitlist', label: 'Waitlist Leads', icon: ICONS.support, tone: NAV_TONES.support },
              { path: '/admin/top20-leads', label: 'Website Leads', icon: ICONS.support, tone: NAV_TONES.support },
              { path: '/admin/meta-leads', label: 'Meta Leads', icon: ICONS.support, tone: NAV_TONES.support },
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
              const visibleChildren = item.children.filter((child) => canSeeNavPath(child?.path));
              if (visibleChildren.length === 0) return null;
              return { ...item, children: visibleChildren };
            }
            if (item?.path === '/admin/storefront') return item;
            return canSeeNavPath(item?.path) ? item : null;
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
              <AdminDashboardPage token={authToken} />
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
              <UserDirectoryPage token={authToken} allowedActions={allowedActionCodes} />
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
              <BusinessPage token={authToken} allowedActions={allowedActionCodes} />
            </PermissionGate>
          }
        />
        <Route
          path="businesses/create"
          element={
            <PermissionGate
              isLoading={isPermissionLoading}
              isAllowed={canAccessPath('/admin/businesses') && allowedActionCodes.has('ADMIN_BUSINESS_READ')}
              fallbackPath={routeFallbackPath}
            >
              <BusinessCreatePage token={authToken} />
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
              <BusinessPage token={authToken} allowedActions={allowedActionCodes} />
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
              <BusinessProfileEditPage token={authToken} allowedActions={allowedActionCodes} />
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
              <BusinessPage token={authToken} allowedActions={allowedActionCodes} />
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
              <BusinessPage token={authToken} allowedActions={allowedActionCodes} />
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
              <BusinessProfileEditPage token={authToken} allowedActions={allowedActionCodes} />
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
              <Navigate to="/admin/catalog-manager/industries" replace />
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
              <CategoryPage token={authToken} />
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
              <ProductPage token={authToken} adminUserId={authUserId} />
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
              <ProductCreatePage token={authToken} />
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
              <ProductPage token={authToken} adminUserId={authUserId} />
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
              <ProductPage token={authToken} adminUserId={authUserId} />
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
              <ServicePage token={authToken} adminUserId={authUserId} />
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
              <ServiceCreatePage token={authToken} />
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
              <ServicePage token={authToken} adminUserId={authUserId} />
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
              <ServiceCreatePage token={authToken} />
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
