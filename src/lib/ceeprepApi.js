// CEE Prep's own API client -- deliberately a parallel, independent copy
// of lib/api.js rather than a parameterized version of it. Per the
// owner's decision (central-admin Phase 1, 2026-11-30), CEE Prep keeps
// a fully separate backend/credentials/session from DrGutka: this file
// never shares a token, a base URL, or a refresh call with api.js.
//
// One real difference from DrGutka's API worth calling out: CEE Prep's
// SIMPLE_JWT has ROTATE_REFRESH_TOKENS + BLACKLIST_AFTER_ROTATION on
// (DrGutka's doesn't), so every refresh call returns a NEW refresh token
// and immediately blacklists the old one -- refreshAccessToken() below
// must store that new refresh token too, or the second refresh in a row
// would fail with 401 and force a surprise logout.
const CEEPREP_API_URL = process.env.NEXT_PUBLIC_CEEPREP_API_URL || "http://127.0.0.1:8001/api";

function getTokens() {
  if (typeof window === "undefined") return {};
  return {
    access: window.localStorage.getItem("ceeprep_access"),
    refresh: window.localStorage.getItem("ceeprep_refresh"),
  };
}

export function setTokens({ access, refresh }) {
  if (typeof window === "undefined") return;
  if (access) window.localStorage.setItem("ceeprep_access", access);
  if (refresh) window.localStorage.setItem("ceeprep_refresh", refresh);
}

export function clearTokens() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem("ceeprep_access");
  window.localStorage.removeItem("ceeprep_refresh");
  window.dispatchEvent(new Event("ceeprep-session-ended"));
}

async function refreshAccessToken() {
  const { refresh } = getTokens();
  if (!refresh) return null;
  const res = await fetch(`${CEEPREP_API_URL}/auth/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  });
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      clearTokens();
      return null;
    }
    const error = new Error("CEE Prep session service is temporarily unavailable. Please retry.");
    error.status = res.status;
    throw error;
  }
  const data = await res.json();
  // Rotation: a new refresh token always comes back alongside the new
  // access token -- see the module comment above.
  setTokens({ access: data.access, refresh: data.refresh });
  return data.access;
}

export async function ceeprepFetch(path, { method = "GET", body, auth = true, isRetry = false } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth) {
    const { access } = getTokens();
    if (access) headers.Authorization = `Bearer ${access}`;
  }

  const res = await fetch(`${CEEPREP_API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && auth && !isRetry) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      return ceeprepFetch(path, { method, body, auth, isRetry: true });
    }
  }

  if (res.status === 204) return null;

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const message = data?.detail || summarizeErrors(data) || "Something went wrong.";
    const error = new Error(message);
    error.status = res.status;
    error.data = data;
    throw error;
  }

  return data;
}

function summarizeErrors(data) {
  if (!data || typeof data !== "object") return null;
  const firstKey = Object.keys(data)[0];
  if (!firstKey) return null;
  const value = data[firstKey];
  const message = Array.isArray(value) ? value[0] : value;
  return `${firstKey}: ${message}`;
}

// For endpoints taking a file (PaymentMethod's qr_code_image, Offer's
// banner_image). Deliberately always sends is_active/is_pinned/order as
// explicit strings when present in `fields` -- DRF treats an *omitted*
// boolean field in multipart/form data as an explicit False (its
// documented HTML-checkbox behaviour), which would otherwise silently
// turn a new row off. See backend/api/admin_views.py's matching comment.
export async function ceeprepUploadFields(path, method, fields) {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null) formData.append(key, value);
  });
  const headers = {};
  const { access } = getTokens();
  if (access) headers.Authorization = `Bearer ${access}`;

  const res = await fetch(`${CEEPREP_API_URL}${path}`, { method, headers, body: formData });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message = data?.detail || summarizeErrors(data) || "Upload failed.";
    const error = new Error(message);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data;
}

export const ceeprepApi = {
  get: (path, opts) => ceeprepFetch(path, { ...opts, method: "GET" }),
  post: (path, body, opts) => ceeprepFetch(path, { ...opts, method: "POST", body }),
  patch: (path, body, opts) => ceeprepFetch(path, { ...opts, method: "PATCH", body }),
  del: (path, opts) => ceeprepFetch(path, { ...opts, method: "DELETE" }),
};

export { CEEPREP_API_URL };
