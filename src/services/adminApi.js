import { API_ORIGIN } from '../config/runtime';

const API_BASE = API_ORIGIN;
const buildUrl = (path) => `${API_BASE}/api${path}`;

const parseError = async (response) => {
  const fallback = `Request failed. Status ${response.status}`;
  try {
    const text = await response.text();
    if (!text) return fallback;
    try {
      const data = JSON.parse(text);
      if (data?.message) return data.message;
    } catch (error) {
      // Ignore JSON parse errors and return raw text.
    }
    return text;
  } catch (error) {
    return fallback;
  }
};

const request = async (path, { method = 'GET', body, token } = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(buildUrl(path), {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const err = new Error(await parseError(response));
    err.status = response.status;
    throw err;
  }

  if (response.status === 204) return null;
  return response.json();
};

export const fetchUsers = (token) => request('/users/all', { token });
export const createUserAccount = (token, payload) =>
  request('/users/register', { method: 'POST', body: payload, token });
export const fetchEmployees = (token) => request('/admin/employees', { token });
export const updateUser = (token, id, payload) => request(`/users/${id}`, { method: 'PUT', body: payload, token });
export const blockUser = (token, id) => request(`/users/${id}/block`, { method: 'POST', token });
export const deleteUser = (token, id) => request(`/users/${id}/delete`, { method: 'POST', token });
export const deleteUsersBulk = (token, userIds) =>
  request('/users/delete-bulk', { method: 'POST', body: { user_ids: userIds }, token });
export const createEmployee = (token, payload) =>
  request('/admin/employees', { method: 'POST', body: payload, token });
export const updateEmployee = (token, id, payload) =>
  request(`/admin/employees/${id}`, { method: 'PUT', body: payload, token });
export const deleteEmployee = (token, id) => request(`/admin/employees/${id}`, { method: 'DELETE', token });
export const listRoles = (token) => request('/roles', { token });
export const createRole = (token, payload) => request('/roles', { method: 'POST', body: payload, token });
export const updateRole = (token, id, payload) => request(`/roles/${id}`, { method: 'PUT', body: payload, token });
export const deleteRole = (token, id) => request(`/roles/${id}`, { method: 'DELETE', token });
export const fetchPermissionCatalog = (token) => request('/admin/rbac/catalog', { token });
export const fetchRolePermissions = (token, roleId) => request(`/admin/rbac/roles/${roleId}/permissions`, { token });
export const saveRolePermissions = (token, roleId, actionIds) =>
  request(`/admin/rbac/roles/${roleId}/permissions`, { method: 'PUT', body: { actionIds }, token });
export const fetchMyPermissions = (token) => request('/admin/permissions', { token });
export const fetchAppVisibilityScope = (token, scope) => request(`/admin/app-visibility/${scope}`, { token });
export const saveAppVisibilityScope = (token, scope, items) =>
  request(`/admin/app-visibility/${scope}`, { method: 'PUT', body: { scope, items }, token });
export const fetchUserDetails = (token, id) => request(`/users/${id}/details`, { token });
export const fetchBusinessDetails = (token, id) => request(`/admin/businesses/${id}/details`, { token });
export const logoutUser = (token, id) => request(`/users/${id}/logout`, { method: 'POST', token });
export const fetchBusinesses = (token, params = {}) => {
  const urlParams = new URLSearchParams();
  if (typeof params === 'object' && params !== null) {
    if (params.page !== undefined && params.page !== null) urlParams.set('page', String(params.page));
    if (params.size !== undefined && params.size !== null) urlParams.set('size', String(params.size));
    if (params.search) urlParams.set('search', params.search);
    if (params.status) urlParams.set('status', params.status);
  }
  const query = urlParams.toString() ? `?${urlParams.toString()}` : '';
  return request(`/admin/businesses${query}`, { token });
};
export const updateBusinessAccount = (token, id, payload) =>
  request(`/admin/businesses/${id}`, { method: 'PUT', body: payload, token });
export const updateBusinessProfile = (token, userId, payload, status) => {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/admin/profile/${userId}/business${query}`, { method: 'PUT', body: payload, token });
};
export const updateBusinessProfileStatus = (token, profileId, status, rejectionReason = null) =>
  request(`/admin/profile/${profileId}/status?status=${encodeURIComponent(status)}`, { 
    method: 'POST', 
    body: rejectionReason ? { rejectionReason } : undefined,
    token 
  });

export const listIndustries = (token) => request('/industries', { token });
// Public list the mobile app reads (no admin permission needed); active=false returns all industries.
export const listHierarchyIndustries = () => request('/hierarchy/industries?active=false');
export const getIndustry = (token, id) => request(`/industries/${id}`, { token });
export const sendOtp    = (mobileNumber) => request('/users/send-otp',   { method: 'POST', body: { mobileNumber } });
export const verifyOtp  = (mobileNumber, otpCode) => request('/users/verify-otp', { method: 'POST', body: { mobileNumber, otpCode } });
export const sendBusinessCreateOtp = (token, mobileNumber) =>
  request('/admin/businesses/send-otp', { method: 'POST', body: { mobileNumber }, token });
export const verifyBusinessCreateOtp = (token, mobileNumber, otpCode) =>
  request('/admin/businesses/verify-otp', { method: 'POST', body: { mobileNumber, otpCode }, token });
/** A shop our team made without OTP: null when the owner proved the number, else { state: WAITING | LIVE | CONFIRMED | DENIED }. */
export const fetchOwnerConfirm = (token, id) => request(`/admin/businesses/${id}/owner-confirm`, { token });
/** Online orders, delivery, opening hours and the map point. A save sends only what changes. */
export const fetchShopSettings = (token, id) => request(`/admin/businesses/${id}/settings`, { token });
export const saveShopSettings = (token, id, body) => request(`/admin/businesses/${id}/settings`, { method: 'PUT', body, token });
/** The same change for up to 100 shops: { done, failed: [{ id, name, reason }] }. */
export const saveManyShopSettings = (token, ids, change) => request('/admin/businesses/settings', { method: 'POST', body: { ids, change }, token });
/** Approved and seen by buyers at once, without the owner. */
export const makeShopLive = (token, id) => request(`/admin/businesses/${id}/live`, { method: 'POST', token });
export const sendOwnerOtp = (token, id) => request(`/admin/businesses/${id}/owner-confirm/send-otp`, { method: 'POST', token });
export const confirmOwner = (token, id, otp) => request(`/admin/businesses/${id}/owner-confirm`, { method: 'POST', body: { otp }, token });
export const changeOwnerNumber = (token, id, number) => request(`/admin/businesses/${id}/owner-confirm/number`, { method: 'PUT', body: { number }, token });
export const fetchQuickCategories = (token) => request('/admin/quick-add/categories', { token });
export const fetchQuickAdd = (token, shopId, ids = []) => request(`/admin/quick-add/${shopId}${ids.length ? `?ids=${ids.join(',')}` : ''}`, { token });
export const saveQuickAdd = (token, shopId, lines, add) => request(`/admin/quick-add/${shopId}`, { method: 'POST', body: { lines, add }, token });
export const removeQuickAdd = (token, shopId, id) => request(`/admin/quick-add/${shopId}/${id}`, { method: 'DELETE', token });
export const listCountries  = (token) => request('/locations/countries', { token });
export const listStates     = (token, countryCode) => request(`/locations/states?countryCode=${encodeURIComponent(countryCode)}`, { token });
export const listCities     = (token, stateCode)   => request(`/locations/cities?stateCode=${encodeURIComponent(stateCode)}`, { token });
export const listBusinessTypes = (token, segment) => {
  const params = segment ? `?segment=${encodeURIComponent(segment.toUpperCase())}` : '';
  return request(`/profile/business/types${params}`, { token });
};
export const createIndustry = (token, payload) => request('/industries', { method: 'POST', body: payload, token });
export const updateIndustry = (token, id, payload) =>
  request(`/industries/${id}`, { method: 'PUT', body: payload, token });
export const updateIndustryOrder = (token, id, position) =>
  request(`/industries/${id}/order`, { method: 'POST', body: { position }, token });
export const getIndustryDeleteImpact = (token, id) => request(`/industries/${id}/delete-impact`, { token });
export const reassignIndustry = (token, id, targetId) =>
  request(`/industries/${id}/reassign`, { method: 'POST', body: { targetId }, token });
export const deleteIndustry = (token, id) => request(`/industries/${id}`, { method: 'DELETE', token });

// Taxonomy lists hide inactive rows (e.g. "[old #id]" rows retired by a merge) unless a page asks for them.
const withoutInactive = (response, includeInactive) =>
  includeInactive || !Array.isArray(response?.data)
    ? response
    : { ...response, data: response.data.filter((item) => item?.active !== 0 && item?.active !== false) };

export const listMainCategories = async (token, { includeInactive = false } = {}) =>
  withoutInactive(await request('/main-categories', { token }), includeInactive);
export const getMainCategory = (token, id) => request(`/main-categories/${id}`, { token });
export const createMainCategory = (token, payload) =>
  request('/main-categories', { method: 'POST', body: payload, token });
export const updateMainCategory = (token, id, payload) =>
  request(`/main-categories/${id}`, { method: 'PUT', body: payload, token });
export const updateMainCategoryOrder = (token, id, position, industryId) =>
  request(`/main-categories/${id}/order`, { method: 'POST', body: { position, industryId }, token });
export const getMainCategoryDeleteImpact = (token, id) => request(`/main-categories/${id}/delete-impact`, { token });
export const reassignMainCategory = (token, id, targetId) =>
  request(`/main-categories/${id}/reassign`, { method: 'POST', body: { targetId }, token });
export const deleteMainCategory = (token, id) => request(`/main-categories/${id}`, { method: 'DELETE', token });

export const listCategories = async (token, mainCategoryId, { includeInactive = false } = {}) => {
  const query = mainCategoryId ? `?mainCategoryId=${mainCategoryId}` : '';
  return withoutInactive(await request(`/categories${query}`, { token }), includeInactive);
};
export const getCategory = (token, id) => request(`/categories/${id}`, { token });
export const createCategory = (token, payload) => request('/categories', { method: 'POST', body: payload, token });
export const updateCategory = (token, id, payload) =>
  request(`/categories/${id}`, { method: 'PUT', body: payload, token });
export const updateCategoryOrder = (token, id, position, mainCategoryId) =>
  request(`/categories/${id}/order`, { method: 'POST', body: { position, mainCategoryId }, token });
export const getCategoryDeleteImpact = (token, id) => request(`/categories/${id}/delete-impact`, { token });
export const reassignCategory = (token, id, targetId) =>
  request(`/categories/${id}/reassign`, { method: 'POST', body: { targetId }, token });
export const deleteCategory = (token, id) => request(`/categories/${id}`, { method: 'DELETE', token });

export const listProductCollections = (token, active) => {
  const query = active === true || active === false ? `?active=${active}` : '';
  return request(`/collections${query}`, { token });
};
export const createProductCollection = (token, payload) =>
  request('/collections', { method: 'POST', body: payload, token });
export const updateProductCollection = (token, id, payload) =>
  request(`/collections/${id}`, { method: 'PUT', body: payload, token });
export const deleteProductCollection = (token, id) =>
  request(`/collections/${id}`, { method: 'DELETE', token });

export const listSubCategories = async (token, categoryId, { includeInactive = false } = {}) => {
  const query = categoryId ? `?categoryId=${categoryId}` : '';
  return withoutInactive(await request(`/sub-categories${query}`, { token }), includeInactive);
};
export const getSubCategory = (token, id) => request(`/sub-categories/${id}`, { token });
export const createSubCategory = (token, payload) =>
  request('/sub-categories', { method: 'POST', body: payload, token });
export const updateSubCategory = (token, id, payload) =>
  request(`/sub-categories/${id}`, { method: 'PUT', body: payload, token });
export const updateSubCategoryOrder = (token, id, position, categoryId) =>
  request(`/sub-categories/${id}/order`, { method: 'POST', body: { position, categoryId }, token });
export const getSubCategoryDeleteImpact = (token, id) => request(`/sub-categories/${id}/delete-impact`, { token });
export const reassignSubCategory = (token, id, targetId) =>
  request(`/sub-categories/${id}/reassign`, { method: 'POST', body: { targetId }, token });
export const deleteSubCategory = (token, id) => request(`/sub-categories/${id}`, { method: 'DELETE', token });

export const listProducts = (token, filters = {}) => {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.source) params.set('source', filters.source);
  if (filters.appListingStatus) params.set('appListingStatus', filters.appListingStatus);
  if (filters.query) params.set('query', filters.query);
  if (filters.category) params.set('category', filters.category);
  if (filters.business) params.set('business', filters.business);
  if (filters.brand) params.set('brand', filters.brand);
  if (filters.industryId) params.set('industryId', String(filters.industryId));
  if (filters.mainCategoryId) params.set('mainCategoryId', String(filters.mainCategoryId));
  if (filters.categoryId) params.set('categoryId', String(filters.categoryId));
  if (filters.page !== null && filters.page !== undefined) params.set('page', String(filters.page));
  if (filters.size !== null && filters.size !== undefined) params.set('size', String(filters.size));
  const query = params.toString() ? `?${params.toString()}` : '';
  return request(`/admin/product/getall${query}`, { token });
};
export const listProductsByUser = (token, userId) => request(`/admin/product/by-user?userId=${userId}`, { token });
export const listProductsByBusinessUser = (token, userId) => request(`/admin/businesses/${userId}/products`, { token });
export const listServicesByBusinessUser = (token, userId) => request(`/admin/businesses/${userId}/services`, { token });
export const getBusinessLeadSummary = (token, userId) => request(`/admin/businesses/${userId}/leads`, { token });
export const getBusinessOrderSummary = (token, userId) => request(`/admin/businesses/${userId}/orders`, { token });
export const getBusinessPaymentSummary = (token, userId) => request(`/admin/businesses/${userId}/payments`, { token });
export const createProduct = (token, payload) =>
  request('/admin/product/create', { method: 'POST', body: payload, token });
export const getProduct = (token, id) => request(`/admin/product/${id}`, { token });
export const updateProduct = (token, id, payload) =>
  request(`/admin/product/${id}/update`, { method: 'PUT', body: payload, token });
export const deleteProduct = (token, id) => request(`/admin/product/${id}`, { method: 'DELETE', token });
export const deleteProductsBulk = (token, productIds) =>
  request('/admin/product/delete-bulk', { method: 'POST', body: { product_ids: productIds }, token });
export const updateProductVariantStatus = (token, productId, variantId, payload) =>
  request(`/admin/product/${productId}/variants/${variantId}/status`, { method: 'PUT', body: payload, token });
export const reviewProductBrand = (token, productId, payload) =>
  request(`/admin/product/${productId}/brand/review`, { method: 'PUT', body: payload, token });
export const reviewProductAppListing = (token, productId, payload) =>
  request(`/admin/product/${productId}/app-listing-review`, { method: 'PUT', body: payload, token });

// --- Admin Service APIs ---

export const listServices = (token, filters = {}) => {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.query) params.set('query', filters.query);
  if (filters.page !== null && filters.page !== undefined) params.set('page', String(filters.page));
  if (filters.size !== null && filters.size !== undefined) params.set('size', String(filters.size));
  const query = params.toString() ? `?${params.toString()}` : '';
  return request(`/admin/service/getall${query}`, { token });
};

export const getService = (token, id) => request(`/admin/service/${id}`, { token });

export const createService = (token, payload) =>
  request('/admin/service/create', { method: 'POST', body: payload, token });

export const updateService = (token, id, payload) =>
  request(`/admin/service/${id}/update`, { method: 'PUT', body: payload, token });

export const assignServiceCategory = (token, id, mainCategoryId, categoryId, subCategoryId) => {
  const params = new URLSearchParams();
  params.set('mainCategoryId', mainCategoryId);
  params.set('categoryId', categoryId);
  if (subCategoryId) params.set('subCategoryId', subCategoryId);
  const query = `?${params.toString()}`;
  return request(`/admin/service/${id}/assign-category${query}`, { method: 'PUT', token });
};

export const deleteService = (token, id) => request(`/admin/service/${id}`, { method: 'DELETE', token });

const requestMultipart = async (path, { method = 'POST', formData, token: authToken } = {}) => {
  const headers = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const response = await fetch(buildUrl(path), { method, headers, body: formData });
  if (!response.ok) throw new Error(await parseError(response));
  if (response.status === 204) return null;
  return response.json();
};

export const downloadCatalogTemplate = (token) =>
  fetch(buildUrl('/admin/catalog/import/template'), {
    headers: { Authorization: `Bearer ${token}` },
  }).then((r) => {
    if (!r.ok) throw new Error('Template download failed');
    return r.blob();
  });

export const previewCatalogImport = (token, industryId, mode, file) => {
  const formData = new FormData();
  formData.append('industryId', industryId);
  formData.append('mode', mode);
  formData.append('file', file);
  return requestMultipart('/admin/catalog/import/preview', { formData, token });
};

export const commitCatalogImport = (token, payload) =>
  request('/admin/catalog/import/commit', { method: 'POST', body: payload, token });

export const listBrandOptions = (token, query) => {
  const search = query ? `?query=${encodeURIComponent(query)}` : '';
  return request(`/admin/brands/options${search}`, { token });
};
export const listBrands = (token, filters = {}) => {
  const params = new URLSearchParams();
  if (filters.query) params.set('query', filters.query);
  if (filters.approvalStatus) params.set('approvalStatus', filters.approvalStatus);
  if (filters.isActive === true || filters.isActive === false) params.set('isActive', filters.isActive);
  if (filters.excludeMerged === true) params.set('excludeMerged', 'true');
  const search = params.toString() ? `?${params.toString()}` : '';
  return request(`/admin/brands${search}`, { token });
};
export const getBrand = (token, id) => request(`/admin/brands/${id}`, { token });
export const createBrand = (token, payload) =>
  request('/admin/brands', { method: 'POST', body: payload, token });
export const updateBrand = (token, id, payload) =>
  request(`/admin/brands/${id}`, { method: 'PUT', body: payload, token });
export const deleteBrand = (token, id) => request(`/admin/brands/${id}`, { method: 'DELETE', token });

export const listAttributeDefinitions = (token, active) => {
  const query = active === true || active === false ? `?active=${active}` : '';
  return request(`/admin/product-attribute/getall${query}`, { token });
};
export const createAttributeDefinition = (token, payload) =>
  request('/admin/product-attribute/create', { method: 'POST', body: payload, token });
export const updateAttributeDefinition = (token, id, payload) =>
  request(`/admin/product-attribute/${id}/update`, { method: 'PUT', body: payload, token });
export const deleteAttributeDefinition = (token, id) =>
  request(`/admin/product-attribute/${id}`, { method: 'DELETE', token });
export const purgeAllAttributeDefinitions = (token) =>
  request('/admin/product-attribute/purge-all', { method: 'DELETE', token });

export const listAttributeMappings = (token, filters = {}) => {
  const params = new URLSearchParams();
  if (filters.mainCategoryId) params.set('mainCategoryId', filters.mainCategoryId);
  if (filters.categoryId) params.set('categoryId', filters.categoryId);
  if (filters.subCategoryId) params.set('subCategoryId', filters.subCategoryId);
  if (filters.active === true || filters.active === false) params.set('active', filters.active);
  const query = params.toString() ? `?${params.toString()}` : '';
  return request(`/admin/product-attribute-map/getall${query}`, { token });
};
export const createAttributeMapping = (token, payload) =>
  request('/admin/product-attribute-map/create', { method: 'POST', body: payload, token });
export const updateAttributeMapping = (token, id, payload) =>
  request(`/admin/product-attribute-map/${id}/update`, { method: 'PUT', body: payload, token });
export const deleteAttributeMapping = (token, id) =>
  request(`/admin/product-attribute-map/${id}`, { method: 'DELETE', token });

export const listUoms = (token) => request('/uom/getall', { token });
export const createUom = (token, payload) => request('/uom/create', { method: 'POST', body: payload, token });
export const updateUom = (token, id, payload) => request(`/uom/${id}/update`, { method: 'PUT', body: payload, token });
export const deleteUom = (token, id) => request(`/uom/${id}`, { method: 'DELETE', token });

export const getInquiryConfig = (token) => request('/admin/inquiry/config', { token });
export const updateInquiryConfig = (token, payload) =>
  request('/admin/inquiry/config', { method: 'PUT', body: payload, token });

export const getInquiryReport = (token, filters = {}) => {
  const params = new URLSearchParams();
  if (filters.date_from) params.set('date_from', filters.date_from);
  if (filters.date_to) params.set('date_to', filters.date_to);
  if (filters.user_id) params.set('user_id', filters.user_id);
  const query = params.toString() ? `?${params.toString()}` : '';
  return request(`/admin/inquiry/report${query}`, { token });
};

// App config management
// pageKey scopes the call to one page's own draft/published row instead of the legacy
// shared row — omit it to keep operating on the legacy/global row untouched.
const withPageKey = (path, pageKey) =>
  pageKey ? `${path}?pageKey=${encodeURIComponent(pageKey)}` : path;

export const getAppConfigDraft = (token, pageKey) => request(withPageKey('/admin/app-config/draft', pageKey), { token });
export const getMergedAppConfigDraft = (token) => request('/admin/app-config/draft/merged', { token });
export const saveAppConfigDraft = (token, payload, pageKey) =>
  request(withPageKey('/admin/app-config/draft', pageKey), { method: 'PUT', body: payload, token });
export const validateAppConfig = (token, payload) =>
  request('/admin/app-config/validate', { method: 'POST', body: payload, token });
export const publishAppConfig = (token, pageKey) =>
  request(withPageKey('/admin/app-config/publish', pageKey), { method: 'POST', token });
export const listAppConfigVersions = (token, pageKey) =>
  request(withPageKey('/admin/app-config/versions', pageKey), { token });
export const rollbackAppConfig = (token, payload) =>
  request('/admin/app-config/rollback', { method: 'POST', body: payload, token });
export const getAppConfigPresets = (token) => request('/admin/app-config/presets', { token });
export const getSupportedBlockTypes = (token) => request('/admin/app-config/block-types', { token });
export const listKnownAppConfigPages = (token) => request('/admin/app-config/pages', { token });
export const getPublishedAppConfig = () => request('/app-config');
export const getHomeCategoryPreview = (token, { ids = [], limit = 2, rankingWindowDays } = {}) => {
  const cleanIds = Array.isArray(ids)
    ? ids
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    : [];
  const params = new URLSearchParams();
  params.set('ids', cleanIds.join(','));
  params.set('limit', String(limit || 2));
  if (rankingWindowDays !== undefined && rankingWindowDays !== null && rankingWindowDays !== '') {
    params.set('rankingWindowDays', String(rankingWindowDays));
  }
  return request(`/home/category-preview?${params.toString()}`, { token });
};

export const getBrandFeedPreview = (filters = {}) => {
  const params = new URLSearchParams();
  if (filters.industryId) params.set('industryId', String(filters.industryId));
  if (filters.mainCategoryId) params.set('mainCategoryId', String(filters.mainCategoryId));
  if (filters.limit !== undefined && filters.limit !== null && filters.limit !== '') {
    params.set('limit', String(filters.limit));
  }
  const query = params.toString() ? `?${params.toString()}` : '';
  return request(`/brand/getall${query}`);
};

export const uploadBannerImages = async (token, files) => {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const body = new FormData();
  Array.from(files || []).forEach((file) => body.append('files', file));

  const response = await fetch(buildUrl('/user/product/images'), {
    method: 'POST',
    headers,
    body,
  });

  if (!response.ok) {
    const err = new Error(await parseError(response));
    err.status = response.status;
    throw err;
  }
  if (response.status === 204) return null;
  return response.json();
};

export const importTimeZones = async (token, file, replace = true) => {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const body = new FormData();
  if (file) {
    body.append('file', file);
  }

  const response = await fetch(
    buildUrl(`/admin/locations/timezones/import?replace=${replace ? 'true' : 'false'}`),
    {
      method: 'POST',
      headers,
      body,
    }
  );

  if (!response.ok) {
    const err = new Error(await parseError(response));
    err.status = response.status;
    throw err;
  }
  if (response.status === 204) return null;

  const payload = await response.json();
  if (payload?.success === false) {
    throw new Error(payload?.message || 'Failed to import timezones.');
  }
  return payload?.data || payload;
};

// Subscription management
export const listSubscriptionFeatures = (token) => request('/admin/feature/list', { token });
export const createSubscriptionFeature = (token, payload) =>
  request('/admin/feature/create', { method: 'POST', body: payload, token });
export const updateSubscriptionFeature = (token, id, payload) =>
  request(`/admin/feature/${id}`, { method: 'PUT', body: payload, token });
export const deleteSubscriptionFeature = (token, id) =>
  request(`/admin/feature/${id}`, { method: 'DELETE', token });

// The Plans page: our two plans in one sheet
export const getPlanSheet = (token) => request('/admin/plan-sheet', { token });
export const getPlanSheetHistory = (token) => request('/admin/plan-sheet/history', { token });
export const publishPlanSheet = (token, payload) => request('/admin/plan-sheet', { method: 'POST', body: payload, token });
export const sendPlanSheetToErp = (token) => request('/admin/plan-sheet/send-erp', { method: 'POST', token });
export const sellOldPlan = (token, id, onSale) => request(`/admin/plan-sheet/old/${id}?onSale=${onSale}`, { method: 'PUT', token });

export const listSubscriptionPlans = (token) => request('/admin/plan/list', { token });
export const createSubscriptionPlan = (token, payload) =>
  request('/admin/plan/create', { method: 'POST', body: payload, token });
export const updateSubscriptionPlan = (token, id, payload) =>
  request(`/admin/plan/${id}`, { method: 'PUT', body: payload, token });
export const deleteSubscriptionPlan = (token, id) =>
  request(`/admin/plan/${id}`, { method: 'DELETE', token });

export const activateSubscriptionPlan = (token, payload) =>
  request('/admin/subscription/assign', { method: 'POST', body: payload, token });





export const assignSubscriptionPlan = (token, payload) =>
  request('/admin/subscription/assign', { method: 'POST', body: payload, token });
export const listSubscriptionAssignments = (token, filters = {}) => {
  const params = new URLSearchParams();
  if (filters.user_id) params.set('user_id', filters.user_id);
  if (filters.status) params.set('status', filters.status);
  const query = params.toString() ? `?${params.toString()}` : '';
  return request(`/admin/subscription/list${query}`, { token });
};

export const activateBusinessSubscription = (token, subscriptionId, payload = {}) =>
  request(`/admin/subscription/${subscriptionId}/activate`, { method: 'POST', body: payload, token });

export const getBusinessFeatureUsage = (token, userId) =>
  request(`/admin/subscription/feature-usage?user_id=${userId}`, { token });

// Subscription coupon management
export const listSubscriptionCoupons = (token) =>
  request('/admin/subscription/coupons', { token });
export const getSubscriptionCoupon = (token, id) =>
  request(`/admin/subscription/coupons/${id}`, { token });
export const createSubscriptionCoupon = (token, payload) =>
  request('/admin/subscription/coupons', { method: 'POST', body: payload, token });
export const updateSubscriptionCoupon = (token, id, payload) =>
  request(`/admin/subscription/coupons/${id}`, { method: 'PUT', body: payload, token });
export const updateSubscriptionCouponStatus = (token, id, active) =>
  request(`/admin/subscription/coupons/${id}/status`, { method: 'PATCH', body: { active }, token });
export const deleteSubscriptionCoupon = (token, id) =>
  request(`/admin/subscription/coupons/${id}`, { method: 'DELETE', token });
export const listSubscriptionCouponRedemptions = (token, couponId, filters = {}) => {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.planId) params.set('planId', filters.planId);
  if (filters.mobile) params.set('mobile', filters.mobile);
  if (filters.query) params.set('query', filters.query);
  const query = params.toString() ? `?${params.toString()}` : '';
  return request(
    couponId
      ? `/admin/subscription/coupons/${couponId}/redemptions${query}`
      : `/admin/subscription/coupon-redemptions${query}`,
    { token },
  );
};

// Growth coins and referral program
export const getGrowthCoinsOverview = (token) => request('/admin/growth-coins/overview', { token });
export const listGrowthCoinRules = (token) => request('/admin/growth-coins/rules', { token });
export const updateGrowthCoinRule = (token, ruleCode, payload) =>
  request(`/admin/growth-coins/rules/${encodeURIComponent(ruleCode)}`, { method: 'PUT', body: payload, token });

// Addon pricing management
export const upsertAddonPricing = (token, payload) =>
  request('/admin/addon/pricing', { method: 'POST', body: payload, token });

export const getAddonHistory = (token, userId) =>
  request(`/admin/addon/history?user_id=${userId}`, { token });

// Order disputes
export const listOrderDisputes = (token, status) => {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/admin/orders/disputes${query}`, { token });
};
export const resolveOrderDispute = (token, disputeId, payload) =>
  request(`/admin/orders/disputes/${disputeId}/resolve`, { method: 'POST', body: payload, token });

export const listOrderReturns = (token, status) => {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/admin/orders/returns${query}`, { token });
};
export const overrideOrderReturn = (token, returnId, payload) =>
  request(`/admin/orders/returns/${returnId}/override`, { method: 'POST', body: payload, token });

export const listPayoutOrders = (token, payoutStatus) => {
  const query = payoutStatus ? `?payoutStatus=${encodeURIComponent(payoutStatus)}` : '';
  return request(`/admin/orders/payouts${query}`, { token });
};
export const confirmPayout = (token, id, isStorefront) =>
  request(`/admin/orders/payouts/${id}/confirm${isStorefront ? '?isStorefront=true' : ''}`, { method: 'POST', token });

export const refundPayout = (token, id) =>
  request(`/admin/orders/payouts/${id}/refund`, { method: 'POST', token });

export const listManualDeliveryClaims = (token, status) => {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/admin/orders/payouts/manual-delivery-claims${query}`, { token });
};

export const reviewManualDeliveryClaim = (token, claimId, payload = {}) => {
  const params = new URLSearchParams();
  params.set('status', payload.status || 'APPROVED');
  if (payload.approvedAmount !== undefined && payload.approvedAmount !== null && payload.approvedAmount !== '') {
    params.set('approvedAmount', payload.approvedAmount);
  }
  if (payload.adminNote) {
    params.set('adminNote', payload.adminNote);
  }
  return request(`/admin/orders/payouts/manual-delivery-claims/${claimId}/review?${params.toString()}`, {
    method: 'POST',
    token,
  });
};

export const getUserBusinessScore = (token, userId) =>
  request(`/admin/business-score?user_id=${userId}`, { token });

export const getUserBusinessScoreHistory = (token, userId, limit = 25) =>
  request(`/admin/business-score/history?user_id=${userId}&limit=${limit}`, { token });

// ── Advertisements ────────────────────────────────────────────────────────────

// Admin: subscription revenue dashboard
export const getSubscriptionRevenue = (token) =>
  request('/admin/subscription/revenue', { token });

// Admin: audit logs
export const getAuditLogs = (token, { category, actorId, sensitiveOnly, dateFrom, dateTo, page = 0, size = 50 } = {}) => {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (actorId) params.set('actorId', actorId);
  if (sensitiveOnly) params.set('sensitiveOnly', 'true');
  if (dateFrom) params.set('dateFrom', dateFrom);
  if (dateTo) params.set('dateTo', dateTo);
  params.set('page', page);
  params.set('size', size);
  return request(`/admin/audit-logs?${params.toString()}`, { token });
};

// Admin: list all ads, optionally filtered by status (PENDING, ACTIVE, EXPIRED, REJECTED)
export const listAllAds = (token, status = null) => {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/admin/advertisements${query}`, { token });
};

// Admin: get single ad detail
export const getAdById = (token, adId) =>
  request(`/admin/advertisements/${adId}`, { token });

// Admin: approve / reject / force-expire an ad
// payload: { status: 'ACTIVE' | 'REJECTED' | 'EXPIRED', adminNote?: string }
export const updateAdStatus = (token, adId, payload) =>
  request(`/admin/advertisements/${adId}/status`, { method: 'PATCH', body: payload, token });

// Admin: Pricing Config
export const getAdPricingConfig = (token) =>
  request('/advertisements/pricing-config', { token });

export const updateAdPricingConfig = (token, payload) =>
  request('/admin/advertisements/pricing-config', { method: 'PUT', body: payload, token });

// Review moderation
export const listAdminProductReviews = (token, filters = {}) => {
  const params = new URLSearchParams();
  if (filters.productId !== null && filters.productId !== undefined && filters.productId !== '') {
    params.set('productId', String(filters.productId));
  }
  if (filters.status) params.set('status', filters.status);
  if (filters.reportedOnly === true) params.set('reportedOnly', 'true');
  if (filters.query) params.set('query', filters.query);
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  const query = params.toString() ? `?${params.toString()}` : '';
  return request(`/admin/reviews/products${query}`, { token });
};

export const listAdminBusinessReviews = (token, filters = {}) => {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.reportedOnly === true) params.set('reportedOnly', 'true');
  if (filters.query) params.set('query', filters.query);
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  const query = params.toString() ? `?${params.toString()}` : '';
  return request(`/admin/reviews/businesses${query}`, { token });
};

export const updateAdminProductReviewStatus = (token, reviewId, status) =>
  request(`/admin/reviews/products/${reviewId}/status`, { method: 'PATCH', body: { status }, token });

export const updateAdminBusinessReviewStatus = (token, reviewId, status) =>
  request(`/admin/reviews/businesses/${reviewId}/status`, { method: 'PATCH', body: { status }, token });

export const updateAdminReviewReportStatus = (token, reportId, status) =>
  request(`/admin/reviews/reports/${reportId}`, { method: 'PATCH', body: { status }, token });

export const fetchKycAssistanceRequests = (token) =>
  request('/admin/support/kyc-assistance', { token });

export const updateKycAssistanceStatus = (token, id, status, adminNote = null) =>
  request(`/admin/support/kyc-assistance/${id}/status`, { method: 'PATCH', body: { status, adminNote }, token });

export const assignKycAssistanceRequest = (token, id, adminId) =>
  request(`/admin/support/kyc-assistance/${id}/assign`, { method: 'PATCH', body: { adminId }, token });

export const fetchWaitlistLeads = (token) =>
  request('/admin/support/waitlist', { token });

export const updateWaitlistLeadStatus = (token, id, status) =>
  request(`/admin/support/waitlist/${id}/status`, { method: 'PATCH', body: { status }, token });

export const updateWaitlistLeadNotes = (token, id, notes) =>
  request(`/admin/support/waitlist/${id}/notes`, { method: 'PATCH', body: { notes }, token });

export const updateWaitlistLeadFollowUp = (token, id, { assignedTo, nextFollowUpAt }) =>
  request(`/admin/support/waitlist/${id}/follow-up`, {
    method: 'PATCH',
    body: { assignedTo: assignedTo || '', nextFollowUpAt: nextFollowUpAt || '' },
    token,
  });

// Website Top 20 contest leads
export const fetchTop20Leads = (token) => request('/admin/top20/leads', { token });

export const updateTop20Lead = (token, id, changes) =>
  request(`/admin/top20/leads/${id}`, { method: 'PATCH', body: changes, token });

export const fetchTop20Contest = (token) => request('/admin/top20/contest', { token });

export const announceTop20Winners = (token) => request('/admin/top20/winners', { method: 'POST', token });

export const hideTop20Winners = (token) => request('/admin/top20/winners', { method: 'DELETE', token });

export const fetchTop20VoteCounts = (token) => request('/admin/top20/votes', { token });

export const fetchTop20Votes = (token, leadId) => request(`/admin/top20/leads/${leadId}/votes`, { token });

export const setTop20VoteCounted = (token, voteId, counted) =>
  request(`/admin/top20/votes/${voteId}`, { method: 'PATCH', body: { counted }, token });

// Leads from Facebook and Instagram ads
// All sales leads in one list, one row for each mobile number.
export const fetchCrmLeads = (token) => request('/admin/crm/leads', { token });

export const addCrmLead = (token, lead) => request('/admin/crm/leads', { method: 'POST', body: lead, token });

export const updateCrmLead = (token, phone, changes) =>
  request(`/admin/crm/leads/${encodeURIComponent(phone)}`, { method: 'PATCH', body: changes, token });

export const fetchMetaLeads = (token) => request('/admin/meta-leads', { token });

export const importMetaLeads = (token, rows) => request('/admin/meta-leads/import', { method: 'POST', body: rows, token });

export const updateMetaLead = (token, id, changes) =>
  request(`/admin/meta-leads/${id}`, { method: 'PATCH', body: changes, token });

export const fetchWaitlistConfig = (token) =>
  request('/admin/support/waitlist/config', { token });

export const updateWaitlistConfigLimit = (token, limit) =>
  request('/admin/support/waitlist/config', { method: 'PUT', body: { limit }, token });

export const fetchWebsiteCmsPages = (token) =>
  request('/admin/website-cms/pages', { token });

export const fetchWebsiteCmsPage = (token, slug) =>
  request(`/admin/website-cms/pages/${encodeURIComponent(slug)}`, { token });

export const updateWebsiteCmsPage = (token, slug, payload) =>
  request(`/admin/website-cms/pages/${encodeURIComponent(slug)}`, { method: 'PUT', body: payload, token });

export const publishWebsiteCmsPage = (token, slug) =>
  request(`/admin/website-cms/pages/${encodeURIComponent(slug)}/publish`, { method: 'POST', token });

export const fetchWebsiteSocialLinks = (token) =>
  request('/admin/website-cms/social-links', { token });

export const saveWebsiteSocialLink = (token, payload) =>
  request('/admin/website-cms/social-links', { method: 'POST', body: payload, token });

export const deleteWebsiteSocialLink = (token, id) =>
  request(`/admin/website-cms/social-links/${id}`, { method: 'DELETE', token });

export const listAdminLeads = (token, filters = {}) => {
  const params = new URLSearchParams();
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  if (filters.source) params.set('source', filters.source);
  if (filters.buyerVisible !== undefined && filters.buyerVisible !== null && filters.buyerVisible !== '') {
    params.set('buyerVisible', String(filters.buyerVisible));
  }
  if (filters.creditConsumed !== undefined && filters.creditConsumed !== null && filters.creditConsumed !== '') {
    params.set('creditConsumed', String(filters.creditConsumed));
  }
  if (filters.sellerId) params.set('sellerId', String(filters.sellerId));
  if (filters.query) params.set('query', filters.query);
  const query = params.toString() ? `?${params.toString()}` : '';
  return request(`/admin/leads/intents${query}`, { token });
};

export const getAdminLeadDetail = (token, id) =>
  request(`/admin/leads/intents/${id}`, { token });

export const assignLeadManually = (token, intentId, sellerId) =>
  request(`/admin/leads/intents/${intentId}/assign`, { method: 'POST', body: { sellerId }, token });

export const deleteLeadAssignment = (token, assignmentId) =>
  request(`/admin/leads/assignments/${assignmentId}`, { method: 'DELETE', token });

export const getCreditAudit = (token) =>
  request('/admin/leads/credit-audit', { token });

export const getContactUnlockAudit = (token) =>
  request('/admin/leads/contact-unlock-audit', { token });

export const getSpamReports = (token) =>
  request('/admin/leads/spam-reports', { token });

export const searchSellers = (token, query) =>
  request(`/admin/leads/search-sellers?query=${encodeURIComponent(query)}`, { token });

// ── Support Tickets ──────────────────────────────────────────
export const fetchSupportTickets = (token, { status, subject, search, page = 0, size = 20 } = {}) => {
  const params = new URLSearchParams();
  if (status) params.append('status', status);
  if (subject) params.append('subject', subject);
  if (search) params.append('search', search);
  params.append('page', page);
  params.append('size', size);
  return request(`/admin/support/tickets?${params.toString()}`, { token });
};

export const fetchSupportTicketStats = (token) =>
  request('/admin/support/tickets/stats', { token });

export const fetchSupportTicketById = (token, id) =>
  request(`/admin/support/tickets/${id}`, { token });

export const updateSupportTicketStatus = (token, id, payload) =>
  request(`/admin/support/tickets/${id}/status`, { method: 'PUT', body: payload, token });

// ── Dashboard Overview Tracking ──────────────────────────────
export const getDashboardOverview = (token) =>
  request('/admin/dashboard/overview', { token });

// ── Website Blog ───────────────────────────────────────────────
export const fetchBlogPosts = (token) => request('/admin/blog/posts', { token });

export const fetchBlogPost = (token, id) => request(`/admin/blog/posts/${id}`, { token });

export const createBlogPost = (token, payload) =>
  request('/admin/blog/posts', { method: 'POST', body: payload, token });

export const updateBlogPost = (token, id, payload) =>
  request(`/admin/blog/posts/${id}`, { method: 'PUT', body: payload, token });

export const publishBlogPost = (token, id) =>
  request(`/admin/blog/posts/${id}/publish`, { method: 'POST', token });

export const unpublishBlogPost = (token, id) =>
  request(`/admin/blog/posts/${id}/unpublish`, { method: 'POST', token });

export const deleteBlogPost = (token, id) =>
  request(`/admin/blog/posts/${id}`, { method: 'DELETE', token });

export const uploadBlogImage = async (token, file) => {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const body = new FormData();
  body.append('file', file);

  const response = await fetch(buildUrl('/admin/blog/upload-image'), {
    method: 'POST',
    headers,
    body,
  });

  if (!response.ok) {
    const err = new Error(await parseError(response));
    err.status = response.status;
    throw err;
  }
  return response.json();
};

// ── Admin Notification Broadcasts ──────────────────────────────
export const uploadBroadcastBanner = async (token, file) => {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const body = new FormData();
  body.append('file', file);

  const response = await fetch(buildUrl('/admin/notification-broadcasts/upload-banner'), {
    method: 'POST',
    headers,
    body,
  });

  if (!response.ok) {
    const err = new Error(await parseError(response));
    err.status = response.status;
    throw err;
  }
  return response.json();
};

export const createNotificationBroadcastDraft = (token, payload) =>
  request('/admin/notification-broadcasts/draft', { method: 'POST', body: payload, token });

export const updateNotificationBroadcastDraft = (token, id, payload) =>
  request(`/admin/notification-broadcasts/${id}`, { method: 'PUT', body: payload, token });

export const estimateNotificationBroadcastAudience = (token, id) =>
  request(`/admin/notification-broadcasts/${id}/estimate-audience`, { method: 'POST', token });

export const sendNotificationBroadcast = (token, id, scheduledAt = null) =>
  request(`/admin/notification-broadcasts/${id}/schedule`, {
    method: 'POST',
    body: scheduledAt ? { scheduledAt } : {},
    token,
  });

export const cancelNotificationBroadcast = (token, id) =>
  request(`/admin/notification-broadcasts/${id}/cancel`, { method: 'POST', token });

export const listNotificationBroadcasts = (token, status = null) =>
  request(`/admin/notification-broadcasts${status ? `?status=${status}` : ''}`, { token });

export const searchBusinessesForLink = (token, query) =>
  fetchBusinesses(token, { search: query, page: 0, size: 10 });

export const searchProductsForLink = (token, query) =>
  listProducts(token, { query, page: 0, size: 10 });

export const searchServicesForLink = (token, query) =>
  listServices(token, { query, page: 0, size: 10 });


// Deal360 ERP (separate product): shops' plans and the ERP plan table — this server passes them to the ERP server
const erpQuery = (params) => {
  const q = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') q.set(k, v);
  });
  const s = q.toString();
  return s ? `?${s}` : '';
};
export const getErpFeatures = (token) => request('/admin/erp/features', { token });
export const getErpPlans = (token) => request('/admin/erp/plans', { token });
export const updateErpPlan = (token, planId, payload) => request(`/admin/erp/plans/${planId}`, { method: 'PUT', body: payload, token });
export const getErpShops = (token, params) => request(`/admin/erp/shops${erpQuery(params)}`, { token });
export const getAiQuestions = (token, params) => request(`/admin/erp/assistant/questions${erpQuery(params)}`, { token });
export const setAiQuestionSolved = (token, questionId, solved) => request(`/admin/erp/assistant/questions/${questionId}?solved=${solved}`, { method: 'PUT', token });
export const getErpShop = (token, tenantId) => request(`/admin/erp/shops/${tenantId}`, { token });
export const setErpShopPlan = (token, tenantId, payload) => request(`/admin/erp/shops/${tenantId}/plan`, { method: 'PUT', body: payload, token });
export const setErpShopTrial = (token, tenantId, payload) => request(`/admin/erp/shops/${tenantId}/trial`, { method: 'PUT', body: payload, token });
export const setErpShopAddons = (token, tenantId, payload) => request(`/admin/erp/shops/${tenantId}/addons`, { method: 'PUT', body: payload, token });
export const blockErpShop = (token, tenantId, reason) => request(`/admin/erp/shops/${tenantId}/block`, { method: 'POST', body: { reason }, token });
export const unblockErpShop = (token, tenantId, reason) => request(`/admin/erp/shops/${tenantId}/unblock`, { method: 'POST', body: { reason }, token });
export const getErpChanges = (token, params) => request(`/admin/erp/audit${erpQuery(params)}`, { token });

// Numbers from an uploaded Excel list, for people who do not know Deal360 yet.
export const fetchUnknownLeads = (token) => request('/admin/crm/unknown-leads', { token });

export const importUnknownLeads = (token, listName, rows) =>
  request('/admin/crm/unknown-leads/import', { method: 'POST', body: { listName, rows }, token });

export const updateUnknownLead = (token, phone, changes) =>
  request(`/admin/crm/unknown-leads/${encodeURIComponent(phone)}`, { method: 'PATCH', body: changes, token });

// Mobile numbers that are not on WhatsApp, for known and unknown leads.
export const fetchNoWhatsApp = (token) => request('/admin/crm/no-whatsapp', { token });

export const setNoWhatsApp = (token, phone, marked) =>
  request(`/admin/crm/no-whatsapp/${encodeURIComponent(phone)}`, { method: marked ? 'PUT' : 'DELETE', token });

// How often the Diva AI popup of the website was shown, closed with "Not now", or got a number.
export const fetchPopupCounts = (token) => request('/admin/crm/popup', { token });

// Merchants to call today, and how far the new merchants came.
export const fetchToday = (token) => request('/admin/today', { token });

// Day by day since the start of last month, for the graphs of the Today page.
export const fetchTodayNumbers = (token) => request('/admin/today/numbers', { token });

// `kind` is business or users.
export const fetchPeople = (token, kind) => request(`/admin/people/${kind === 'users' ? 'users' : 'businesses'}`, { token });

export const saveMerchantCall = (token, userId, received) =>
  request(`/admin/today/calls/${userId}?received=${received}`, { method: 'PUT', token });

export const undoMerchantCall = (token, userId) => request(`/admin/today/calls/${userId}`, { method: 'DELETE', token });

// The Categories page: the four levels in one list, and moving one of them.
export const fetchCategoryRows = (token) => request('/admin/categories', { token });
// The Products page. `kind` is PRODUCT or SERVICE, `answer` is APPROVE, REQUEST_CHANGES or REJECT.
export const fetchCatalog = (token, kind) => request(`/admin/catalog/${kind}`, { token });
export const fetchCatalogItem = (token, kind, id) => request(`/admin/catalog/${kind}/${id}`, { token });
/** Name, price, MRP and stock of a product that lives in the MPOS of the shop. */
export const updateShopItem = (token, id, body) => request(`/admin/catalog/PRODUCT/${id}/shop-item`, { method: 'PUT', body, token });
export const answerCatalog = (token, kind, answer, ids, message) => request(`/admin/catalog/${kind}/answer/${answer}`, { method: 'PUT', body: { ids, message }, token });
export const placeCategory = (token, level, id, body) => request(`/admin/categories/${level}/${id}/place`, { method: 'PUT', body, token });
