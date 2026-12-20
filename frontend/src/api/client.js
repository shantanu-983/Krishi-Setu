/**
 * Krishi Setu — Centralized API Client
 *
 * Connects the frontend to the Express/TypeScript backend.
 * Base URL is configurable via VITE_API_BASE_URL environment variable.
 */

import { resolveApiBaseUrl } from './apiBaseUrl';

const BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

const TOKEN_KEY = 'krishi_auth_token';

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore localStorage access failures
  }
}

/**
 * Standard fetch wrapper that handles JSON parsing and unified error envelopes.
 */
async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  try {
    const res = await fetch(url, {
      ...options,
      headers,
    });

    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const json = isJson ? await res.json() : null;

    if (!res.ok) {
      // Notify auth layer when an attached Bearer token is rejected (401)
      if (res.status === 401 && token && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('krishi:auth-expired', {
            detail: { endpoint, code: json?.error?.code || 'AUTH_ERROR' },
          })
        );
      }
      // Backend error envelope: { status: "error", error: { code, message, details } }
      const errMessage = json?.error?.message || json?.message || `Request failed with status ${res.status}`;
      const errCode = json?.error?.code || 'HTTP_ERROR';
      const details = json?.error?.details || null;
      return {
        ok: false,
        error: errMessage,
        code: errCode,
        details,
        status: res.status,
      };
    }

    // Backend success envelope: { status: "success", data: ..., pagination?: ..., disclaimer?: ... }
    return {
      ok: true,
      data: json?.data !== undefined ? json.data : json,
      pagination: json?.pagination,
      disclaimer: json?.disclaimer,
      status: res.status,
    };
  } catch (err) {
    return {
      ok: false,
      error: `Network error: Unable to reach backend at ${BASE_URL}. Ensure the backend server is running. (${err.message})`,
      code: 'NETWORK_ERROR',
      status: 0,
    };
  }
}

function buildQuery(params = {}) {
  const q = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== '') {
      q.append(key, String(val));
    }
  }
  const str = q.toString();
  return str ? `?${str}` : '';
}

/**
 * Multipart/FormData wrapper that leaves Content-Type unset so the browser attaches the boundary.
 */
async function requestFormData(endpoint, formData, method = 'POST') {
  const url = `${BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const token = getStoredToken();
  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  try {
    const res = await fetch(url, {
      method,
      headers,
      body: formData,
    });

    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const json = isJson ? await res.json() : null;

    if (!res.ok) {
      const errMessage = json?.error?.message || json?.message || `Upload failed with status ${res.status}`;
      return {
        ok: false,
        error: errMessage,
        code: json?.error?.code || 'HTTP_ERROR',
        details: json?.error?.details || null,
        status: res.status,
      };
    }

    return {
      ok: true,
      data: json?.data !== undefined ? json.data : json,
      status: res.status,
    };
  } catch (err) {
    return {
      ok: false,
      error: `Network error: Unable to upload to backend at ${BASE_URL}. (${err.message})`,
      code: 'NETWORK_ERROR',
      status: 0,
    };
  }
}

/**
 * Fetches a private binary resource using Authorization header (never putting JWT in URL query params).
 */
async function requestAuthorizedBlob(endpoint) {
  const url = `${BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const token = getStoredToken();
  const headers = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers,
    });

    if (!res.ok) {
      const contentType = res.headers.get('content-type') || '';
      const json = contentType.includes('application/json') ? await res.json() : null;
      return {
        ok: false,
        error: json?.error?.message || json?.message || `Request failed with status ${res.status}`,
        code: json?.error?.code || 'HTTP_ERROR',
        status: res.status,
      };
    }

    const blob = await res.blob();
    return {
      ok: true,
      data: {
        blob,
        mimeType: res.headers.get('content-type') || blob.type || 'application/octet-stream',
      },
      status: res.status,
    };
  } catch (err) {
    return {
      ok: false,
      error: `Network error: Unable to reach backend at ${BASE_URL}. (${err.message})`,
      code: 'NETWORK_ERROR',
      status: 0,
    };
  }
}

export const api = {
  baseUrl: BASE_URL,

  // ── Authentication ───────────────────────────────────────────────────────
  register: (payload) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: () => request('/auth/me'),

  updateProfile: (payload) =>
    request('/auth/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  logout: () => {
    setStoredToken(null);
  },

  // ── Health & Meta ────────────────────────────────────────────────────────
  getHealth: () => request('/health'),
  getDataSourcesStatus: () => request('/data-sources/status'),
  getOgdStatus: () => request('/mandi/ogd-status'),

  // ── Module 1: Crops & Mandis (Reference Data) ───────────────────────────
  getCrops: (params = {}) => request(`/crops${buildQuery(params)}`),
  getCropById: (id) => request(`/crops/${id}`),

  getMandis: (params = {}) => request(`/mandis${buildQuery(params)}`),
  getMandiDistricts: (state) => request(`/mandis/locations/districts${buildQuery({ state })}`),
  getMandiById: (id) => request(`/mandis/${id}`),

  getPrices: (params = {}) => request(`/prices${buildQuery(params)}`),
  getMandiPrices: (params = {}) => request(`/mandi-prices${buildQuery(params)}`),
  getMandiPricesLatest: (params = {}) => request(`/mandi-prices/latest${buildQuery(params)}`),
  getMandiCommodities: (params = {}) => request(`/mandi-prices/commodities${buildQuery(params)}`),

  // ── Module 1: Smart Mandi Decision Engine ───────────────────────────────
  compareMandis: (payload) =>
    request('/mandi-comparison', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  executeMandiDecision: (payload) =>
    request('/mandi-decision/compare', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMandiDecisionById: (id) => request(`/mandi-decision/${id}`),
  confirmMandiDecision: (payload) =>
    request('/mandi-decision/confirm', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getConfirmedMandiDecision: () => request('/mandi-decision/confirmed'),
  calculateRoute: (payload) =>
    request('/routes/calculate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getTransportRates: () => request('/transport/rates'),
  estimateTransport: (payload) =>
    request('/transport/estimate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // ── Module 2: Crop Opportunity Engine ───────────────────────────────────
  assessCrops: (payload) =>
    request('/crop-assessments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // ── Authoritative Administrative Locations ──────────────────────────────
  getStates: () => request('/locations/states'),
  getDistricts: (state) => request(`/locations/districts${buildQuery({ state })}`),
  getSubDistricts: (state, district) => request(`/locations/sub-districts${buildQuery({ state, district })}`),
  validateLocation: (payload) =>
    request('/locations/validate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // ── Module 3: Climate Risk Engine ───────────────────────────────────────
  // Phase A response includes: dataStatus ('LIVE' | 'CACHED_FRESH' | 'STALE_FALLBACK' | 'HISTORICAL' | 'UNAVAILABLE'),
  // isCached, isStale, isDegraded, degradedReason, current (nullable), forecastDays, advisories, historicalSummary.
  getWeather: (params) => request(`/weather${buildQuery(params)}`),
  getDailyForecast: (latOrParams, lon, days = 7) => {
    if (typeof latOrParams === 'object' && latOrParams !== null) {
      return request(`/weather${buildQuery(latOrParams)}`);
    }
    return request(`/weather${buildQuery({ latitude: latOrParams, longitude: lon, days })}`);
  },
  getWeatherHistorical: (params) => request(`/weather/historical${buildQuery(params)}`),

  // ── Module 4: Government Support Engine ─────────────────────────────────
  getSchemes: (params = {}) => request(`/schemes${buildQuery(params)}`),
  getSchemeById: (id) => request(`/schemes/${id}`),
  getSchemeCategories: () => request('/schemes/categories'),
  getSchemeRecommendations: (payload = {}) =>
    request('/schemes/recommendations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getSchemeMissingFields: () => request('/schemes/missing-fields'),
  adminGetAllSchemes: (params = {}) => request(`/schemes/admin/all${buildQuery(params)}`),
  adminGetSchemeVerificationQueue: () => request('/schemes/admin/verification-queue'),
  adminGetSchemeAuditLogs: (params = {}) => request(`/schemes/admin/audit-logs${buildQuery(params)}`),
  adminCreateScheme: (payload) =>
    request('/schemes/admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateScheme: (id, payload) =>
    request(`/schemes/admin/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminUpdateSchemeStatus: (id, payload) =>
    request(`/schemes/admin/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // ── Module 5: Village Agriculture Dashboard ─────────────────────────────
  getVillages: (params = {}) => request(`/villages${buildQuery(params)}`),
  getVillageById: (id) => request(`/villages/${id}`),
  getVillageDashboard: (villageId) => request(`/villages/${villageId}/dashboard`),

  // ── Module 6: Farming Schedule, Tasks & Appointments ────────────────────
  getTasks: (params = {}) => request(`/schedules${buildQuery(params)}`),
  getTaskById: (id) => request(`/schedules/${id}`),
  createTask: (payload) =>
    request('/schedules', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTask: (id, payload) =>
    request(`/schedules/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteTask: (id) =>
    request(`/schedules/${id}`, {
      method: 'DELETE',
    }),
  getScheduleSummary: () => request('/schedules/summary'),
  getAppointments: (params = {}) =>
    request(`/schedules/appointments${buildQuery(params)}`),
  getAppointmentById: (id) => request(`/schedules/appointments/${id}`),
  createAppointment: (payload) =>
    request('/schedules/appointments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAppointment: (id, payload) =>
    request(`/schedules/appointments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteAppointment: (id) =>
    request(`/schedules/appointments/${id}`, {
      method: 'DELETE',
    }),

  // ── Module 7: AI Agriculture Assistant ──────────────────────────────────
  sendAiChat: (payload) =>
    request('/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // ── Module 8: Notification Center ───────────────────────────────────────
  getNotifications: () => request('/notifications'),
  markNotificationRead: (id) =>
    request(`/notifications/${id}/read`, {
      method: 'PATCH',
    }),
  markAllNotificationsRead: () =>
    request('/notifications/mark-all-read', {
      method: 'POST',
    }),

  // ── Module 9: National Soil Intelligence ────────────────────────────────
  getSoilProfile: (params = {}) => request(`/soil/profile${buildQuery(params)}`),
  getSoilProfileById: (id) => request(`/soil/profile/${id}`),
  getSoilCoverage: (params = {}) => request(`/soil/coverage${buildQuery(params)}`),
  getSoilSources: () => request('/soil/sources'),
  getSoilParameters: () => request('/soil/parameters'),
  submitSoilLabReport: (payload) =>
    request('/soil/lab-report', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // ── Module 10: Krishi Yantra (Machinery Rental & Booking) ───────────────
  getYantraStatus: () => request('/yantra/status'),
  getYantraCatalogue: (params = {}) => request(`/yantra/catalogue${buildQuery(params)}`),
  searchYantraListings: (params = {}) => request(`/yantra/listings/search${buildQuery(params)}`),
  getYantraListingById: (id) => request(`/yantra/listings/${id}`),
  getYantraListingAvailability: (id, date) =>
    request(`/yantra/listings/${id}/availability${buildQuery({ date })}`),
  estimateYantraBooking: (payload) =>
    request('/yantra/bookings/estimate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createYantraBooking: (payload) =>
    request('/yantra/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMyYantraBookings: (params = {}) => request(`/yantra/bookings/my${buildQuery(params)}`),
  getYantraBookingById: (id) => request(`/yantra/bookings/${id}`),
  cancelYantraBooking: (id, payload = {}) =>
    request(`/yantra/bookings/${id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // ── Module 10B: Krishi Yantra Provider Dashboard ────────────────────────
  getMyYantraProvider: () => request('/yantra/providers/me'),
  registerYantraProvider: (payload) =>
    request('/yantra/providers/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateMyYantraProvider: (payload) =>
    request('/yantra/providers/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  resubmitYantraProvider: (payload = {}) =>
    request('/yantra/providers/me/resubmit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listMyYantraKycDocuments: () => request('/yantra/providers/me/documents'),
  uploadMyYantraKycDocument: (docType, file) => {
    const fd = new FormData();
    fd.append('docType', docType);
    fd.append('document', file);
    return requestFormData('/yantra/providers/me/documents', fd, 'POST');
  },
  fetchMyYantraKycDocumentBlob: (docId) =>
    requestAuthorizedBlob(`/yantra/providers/me/documents/${encodeURIComponent(docId)}`),
  deleteMyYantraKycDocument: (docId) =>
    request(`/yantra/providers/me/documents/${encodeURIComponent(docId)}`, {
      method: 'DELETE',
    }),

  getYantraProviderOverview: () => request('/yantra/provider/overview'),
  getYantraProviderListings: () => request('/yantra/provider/listings'),
  createYantraProviderListing: (payload) =>
    request('/yantra/provider/listings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateYantraProviderListing: (id, payload) =>
    request(`/yantra/provider/listings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  toggleYantraProviderListingAvailability: (id, isAvailableForBooking) =>
    request(`/yantra/provider/listings/${id}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({ isAvailableForBooking }),
    }),
  uploadYantraListingImages: (id, files, caption) => {
    const fd = new FormData();
    for (const f of Array.from(files || [])) {
      fd.append('images', f);
    }
    if (caption && String(caption).trim()) {
      fd.append('caption', String(caption).trim());
    }
    return requestFormData(`/yantra/provider/listings/${id}/images`, fd, 'POST');
  },
  deleteYantraListingImage: (id, fileKey) =>
    request(`/yantra/provider/listings/${id}/images/${encodeURIComponent(fileKey)}`, {
      method: 'DELETE',
    }),
  resubmitYantraProviderListing: (id, payload = {}) =>
    request(`/yantra/provider/listings/${id}/resubmit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getYantraOperators: () => request('/yantra/operators'),
  createYantraOperator: (payload) =>
    request('/yantra/operators', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateYantraOperator: (id, payload) =>
    request(`/yantra/operators/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  updateYantraOperatorAvailability: (id, payload) =>
    request(`/yantra/operators/${id}/availability`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getYantraProviderBookings: (params = {}) =>
    request(`/yantra/provider/bookings${buildQuery(params)}`),
  acceptYantraProviderBooking: (id, operatorId) =>
    request(`/yantra/provider/bookings/${id}/accept`, {
      method: 'PATCH',
      body: JSON.stringify({ operatorId }),
    }),
  rejectYantraProviderBooking: (id, reason) =>
    request(`/yantra/provider/bookings/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    }),
  startYantraProviderBooking: (id) =>
    request(`/yantra/provider/bookings/${id}/start`, {
      method: 'PATCH',
    }),
  completeYantraProviderBooking: (id, completionNote) =>
    request(`/yantra/provider/bookings/${id}/complete`, {
      method: 'PATCH',
      body: JSON.stringify(completionNote && completionNote.trim() ? { completionNote: completionNote.trim() } : {}),
    }),

  // ── Krishi Yantra Admin Dashboard (JWT Bearer role === 'admin' only; NO ADMIN_API_KEY) ──
  getAdminYantraOverview: () => request('/yantra/admin/overview'),
  getAdminYantraProviders: (params = {}) =>
    request(`/yantra/admin/providers${buildQuery(params)}`),
  getAdminYantraProviderById: (id) =>
    request(`/yantra/admin/providers/${id}`),
  fetchAdminYantraKycDocumentBlob: (providerId, docId) =>
    requestAuthorizedBlob(`/yantra/admin/providers/${providerId}/documents/${docId}`),
  verifyAdminYantraProvider: (id, payload) =>
    request(`/yantra/admin/providers/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getAdminYantraListings: (params = {}) =>
    request(`/yantra/admin/listings${buildQuery(params)}`),
  getAdminYantraListingById: (id) =>
    request(`/yantra/admin/listings/${id}`),
  approveAdminYantraListing: (id, payload) =>
    request(`/yantra/admin/listings/${id}/approve`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getAdminYantraCatalogue: () => request('/yantra/admin/catalogue'),
  createAdminYantraCatalogueItem: (payload) =>
    request('/yantra/admin/catalogue', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAdminYantraCatalogueItem: (id, payload) =>
    request(`/yantra/admin/catalogue/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  updateAdminYantraCategory: (id, payload) =>
    request(`/yantra/admin/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Read-only booking monitoring
  getAdminYantraBookings: (params = {}) =>
    request(`/yantra/admin/bookings${buildQuery(params)}`),
  getAdminYantraBookingById: (id) =>
    request(`/yantra/bookings/${id}`),

  // Reviews & Complaints Moderation
  getAdminYantraReviews: (params = {}) =>
    request(`/yantra/admin/reviews${buildQuery(params)}`),
  moderateAdminYantraReview: (id, payload) =>
    request(`/yantra/admin/reviews/${id}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getAdminYantraComplaints: (params = {}) =>
    request(`/yantra/admin/complaints${buildQuery(params)}`),
  updateAdminYantraComplaint: (id, payload) =>
    request(`/yantra/admin/complaints/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Read-only Audit Logs
  getAdminYantraAuditLogs: (params = {}) =>
    request(`/yantra/admin/audit-logs${buildQuery(params)}`),

  // Farmer Reviews & Complaints
  submitYantraBookingReview: (bookingId, payload) =>
    request(`/yantra/bookings/${bookingId}/reviews`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getYantraListingReviews: (listingId, params = {}) =>
    request(`/yantra/listings/${listingId}/reviews${buildQuery(params)}`),
  submitYantraComplaint: (payload) =>
    request('/yantra/complaints', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMyYantraComplaints: (params = {}) =>
    request(`/yantra/complaints/my${buildQuery(params)}`),
};

export default api;
