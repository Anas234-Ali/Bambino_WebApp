/**
 * Centralized API Client for Bambino Baby Stroller Backend (/api/v1).
 *
 * Security design:
 * - Access tokens are kept ONLY in memory (never persisted to localStorage).
 * - Refresh tokens live exclusively in HttpOnly Secure SameSite cookies managed by the backend.
 * - State-changing cookie-authenticated requests attach the double-submit X-CSRF-Token header.
 * - Expired access tokens trigger a single coalesced silent refresh retry.
 */

const API_BASE = (import.meta.env?.VITE_API_URL || '/api/v1').replace(/\/$/, '');

let inMemoryAccessToken = null;
let inMemoryCsrfToken = null;
let refreshPromise = null;
let unauthorizedHandler = null;

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'API_ERROR', details = undefined } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function setCsrfToken(token) {
  inMemoryCsrfToken = token || null;
}

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = typeof fn === 'function' ? fn : null;
}

function readCookie(name) {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
}

function getCsrfToken() {
  return inMemoryCsrfToken || readCookie('bambino_csrf_token') || '';
}

async function performRefresh() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) {
        inMemoryAccessToken = null;
        return null;
      }
      const json = await res.json().catch(() => null);
      if (json?.data?.accessToken) {
        inMemoryAccessToken = json.data.accessToken;
      }
      if (json?.data?.csrfToken) {
        inMemoryCsrfToken = json.data.csrfToken;
      }
      return json?.data?.user || null;
    } catch {
      inMemoryAccessToken = null;
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function apiRequest(
  path,
  { method = 'GET', body = undefined, headers = {}, skipAuthRetry = false, signal = undefined } = {}
) {
  const upperMethod = method.toUpperCase();
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const reqHeaders = { ...headers };

  if (!isFormData && body !== undefined && !reqHeaders['Content-Type']) {
    reqHeaders['Content-Type'] = 'application/json';
  }
  if (inMemoryAccessToken && !reqHeaders.Authorization) {
    reqHeaders.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(upperMethod)) {
    const csrf = getCsrfToken();
    if (csrf && !reqHeaders['X-CSRF-Token']) {
      reqHeaders['X-CSRF-Token'] = csrf;
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: upperMethod,
      credentials: 'include',
      headers: reqHeaders,
      signal,
      body:
        body === undefined
          ? undefined
          : isFormData
          ? body
          : typeof body === 'string'
          ? body
          : JSON.stringify(body),
    });
  } catch (err) {
    throw new ApiError('تعذر الاتصال بالخادم. تأكد من تشغيل الخادم واتصالك بالإنترنت.', {
      status: 0,
      code: 'NETWORK_ERROR',
      details: err?.message,
    });
  }

  // Attempt single silent refresh when access token expires
  if (
    response.status === 401 &&
    !skipAuthRetry &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/register') &&
    !path.startsWith('/auth/refresh')
  ) {
    const refreshedUser = await performRefresh();
    if (refreshedUser) {
      return apiRequest(path, { method, body, headers, skipAuthRetry: true, signal });
    }
    if (unauthorizedHandler) unauthorizedHandler();
  }

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    throw new ApiError(payload?.message || `Request failed (${response.status})`, {
      status: response.status,
      code: payload?.code || 'REQUEST_FAILED',
      details: payload?.details,
    });
  }

  return payload;
}

export function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

// ===== Domain API Helpers =====

export const authApi = {
  csrf: () => apiRequest('/auth/csrf', { skipAuthRetry: true }),
  register: (data) => apiRequest('/auth/register', { method: 'POST', body: data, skipAuthRetry: true }),
  login: (data) => apiRequest('/auth/login', { method: 'POST', body: data, skipAuthRetry: true }),
  refresh: () => performRefresh(),
  logout: () => apiRequest('/auth/logout', { method: 'POST', skipAuthRetry: true }),
  logoutAll: () => apiRequest('/auth/logout-all', { method: 'POST' }),
  me: () => apiRequest('/auth/me', { skipAuthRetry: true }),
  forgotPassword: (email) =>
    apiRequest('/auth/forgot-password', { method: 'POST', body: { email }, skipAuthRetry: true }),
  resetPassword: (token, newPassword) =>
    apiRequest('/auth/reset-password', {
      method: 'POST',
      body: { token, newPassword },
      skipAuthRetry: true,
    }),
  changePassword: (currentPassword, newPassword) =>
    apiRequest('/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
    }),
};

export const userApi = {
  getProfile: () => apiRequest('/users/profile'),
  updateProfile: (data) => apiRequest('/users/profile', { method: 'PUT', body: data }),
  listAddresses: () => apiRequest('/users/addresses'),
  createAddress: (data) => apiRequest('/users/addresses', { method: 'POST', body: data }),
  updateAddress: (id, data) => apiRequest(`/users/addresses/${id}`, { method: 'PUT', body: data }),
  deleteAddress: (id) => apiRequest(`/users/addresses/${id}`, { method: 'DELETE' }),
  listSessions: () => apiRequest('/users/sessions'),
  revokeSession: (family) => apiRequest(`/users/sessions/${family}`, { method: 'DELETE' }),
};

export const productsApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/products${qs ? `?${qs}` : ''}`);
  },
  get: (id) => apiRequest(`/products/${encodeURIComponent(id)}`),
  getReviews: (id) => apiRequest(`/products/${encodeURIComponent(id)}/reviews`),
  addReview: (id, data) =>
    apiRequest(`/products/${encodeURIComponent(id)}/reviews`, { method: 'POST', body: data }),
  create: (data) => apiRequest('/products', { method: 'POST', body: data }),
  update: (id, data) => apiRequest(`/products/${encodeURIComponent(id)}`, { method: 'PUT', body: data }),
  duplicate: (id) => apiRequest(`/products/${encodeURIComponent(id)}/duplicate`, { method: 'POST' }),
  remove: (id, archive = false) =>
    apiRequest(`/products/${encodeURIComponent(id)}${archive ? '?archive=true' : ''}`, {
      method: 'DELETE',
    }),
};

export const categoriesApi = {
  list: (includeHidden = false) =>
    apiRequest(`/categories${includeHidden ? '?includeHidden=true' : ''}`),
  create: (data) => apiRequest('/categories', { method: 'POST', body: data }),
  update: (id, data) => apiRequest(`/categories/${encodeURIComponent(id)}`, { method: 'PUT', body: data }),
  remove: (id) => apiRequest(`/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

export const cartApi = {
  get: () => apiRequest('/cart'),
  addItem: (item) => apiRequest('/cart/items', { method: 'POST', body: item }),
  sync: (items) => apiRequest('/cart/sync', { method: 'POST', body: { items } }),
  updateItem: (productId, variantKey, quantity) =>
    apiRequest(
      `/cart/items/${encodeURIComponent(productId)}/${encodeURIComponent(variantKey || 'default')}`,
      { method: 'PUT', body: { quantity } }
    ),
  removeItem: (productId, variantKey) =>
    apiRequest(
      `/cart/items/${encodeURIComponent(productId)}/${encodeURIComponent(variantKey || 'default')}`,
      { method: 'DELETE' }
    ),
  clear: () => apiRequest('/cart', { method: 'DELETE' }),
};

export const wishlistApi = {
  get: () => apiRequest('/wishlist'),
  add: (productId) => apiRequest('/wishlist', { method: 'POST', body: { productId } }),
  remove: (productId) =>
    apiRequest(`/wishlist/${encodeURIComponent(productId)}`, { method: 'DELETE' }),
};

export const ordersApi = {
  create: (data, idempotencyKey) =>
    apiRequest('/orders', {
      method: 'POST',
      body: data,
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
    }),
  myOrders: () => apiRequest('/orders/my-orders'),
  get: (id) => apiRequest(`/orders/${encodeURIComponent(id)}`),
  track: (id) => apiRequest(`/orders/${encodeURIComponent(id)}/track`),
  updateStatus: (id, data) =>
    apiRequest(`/orders/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: data }),
  updateNotes: (id, data) =>
    apiRequest(`/orders/${encodeURIComponent(id)}/notes`, { method: 'PATCH', body: data }),
  logWhatsApp: (id, data) =>
    apiRequest(`/orders/${encodeURIComponent(id)}/whatsapp-log`, { method: 'POST', body: data }),
  restoreCoupon: (id) =>
    apiRequest(`/orders/${encodeURIComponent(id)}/restore-coupon`, { method: 'POST' }),
};

export const couponsApi = {
  validate: (data) => apiRequest('/coupons/validate', { method: 'POST', body: data }),
};

export const reviewsApi = {
  listGallery: (includeHidden = false) =>
    apiRequest(`/reviews${includeHidden ? '?includeHidden=true' : ''}`),
  createGallery: (data) => apiRequest('/reviews', { method: 'POST', body: data }),
  updateGallery: (id, data) =>
    apiRequest(`/reviews/${encodeURIComponent(id)}`, { method: 'PUT', body: data }),
  remove: (id) => apiRequest(`/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

export const settingsApi = {
  getPublic: () => apiRequest('/settings'),
};

export const paymentsApi = {
  methods: () => apiRequest('/payments/methods'),
};

export const uploadsApi = {
  single: (file, folder = 'products') => {
    const fd = new FormData();
    fd.append('image', file);
    return apiRequest(`/uploads/image?folder=${encodeURIComponent(folder)}`, {
      method: 'POST',
      body: fd,
    });
  },
  multiple: (files, folder = 'products') => {
    const fd = new FormData();
    Array.from(files).forEach((file) => fd.append('images', file));
    return apiRequest(`/uploads/images?folder=${encodeURIComponent(folder)}`, {
      method: 'POST',
      body: fd,
    });
  },
};

export const adminApi = {
  dashboard: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/admin/dashboard${qs ? `?${qs}` : ''}`);
  },
  listProducts: () => apiRequest('/admin/products?limit=100'),
  listOrders: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/admin/orders${qs ? `?${qs}` : ''}`);
  },
  listCustomers: (q = '') =>
    apiRequest(`/admin/customers${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  updateCustomer: (id, data) =>
    apiRequest(`/admin/customers/${encodeURIComponent(id)}`, { method: 'PUT', body: data }),
  mergeCustomers: (primaryId, duplicateId) =>
    apiRequest('/admin/customers/merge', { method: 'POST', body: { primaryId, duplicateId } }),
  deleteCustomer: (id) =>
    apiRequest(`/admin/customers/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listCoupons: () => apiRequest('/admin/coupons'),
  createCoupon: (data) => apiRequest('/admin/coupons', { method: 'POST', body: data }),
  updateCoupon: (id, data) =>
    apiRequest(`/admin/coupons/${encodeURIComponent(id)}`, { method: 'PUT', body: data }),
  toggleCoupon: (id) =>
    apiRequest(`/admin/coupons/${encodeURIComponent(id)}/toggle`, { method: 'PATCH' }),
  resetCouponUsage: (id) =>
    apiRequest(`/admin/coupons/${encodeURIComponent(id)}/reset-usage`, { method: 'POST' }),
  deleteCoupon: (id) =>
    apiRequest(`/admin/coupons/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listNotifications: () => apiRequest('/admin/notifications'),
  markNotificationRead: (id) =>
    apiRequest(`/admin/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () =>
    apiRequest('/admin/notifications/read-all', { method: 'PATCH' }),
  clearNotifications: () => apiRequest('/admin/notifications', { method: 'DELETE' }),
  updateSettings: (data) => apiRequest('/admin/settings', { method: 'PUT', body: data }),
  exportCatalog: () => apiRequest('/admin/catalog/export'),
  importCatalog: (data) => apiRequest('/admin/catalog/import', { method: 'POST', body: data }),
  listStaff: () => apiRequest('/admin/staff'),
  createStaff: (data) => apiRequest('/admin/staff', { method: 'POST', body: data }),
  updateStaff: (id, data) =>
    apiRequest(`/admin/staff/${encodeURIComponent(id)}`, { method: 'PUT', body: data }),
  auditLogs: (page = 1) => apiRequest(`/admin/audit-logs?page=${page}`),
  whatsappStatus: () => apiRequest('/admin/whatsapp/status'),
};
