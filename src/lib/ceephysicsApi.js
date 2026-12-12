// CEE Physics's own API client -- a parallel, independent copy of
// ceeprepApi.js (not a parameterized shared version of it), matching
// that file's own explicit isolation rationale: CEE Physics keeps a
// fully separate backend/credentials/session from both DrGutka and
// CEE Prep. Never shares a token, a base URL, or a refresh call with
// api.js or ceeprepApi.js.
//
// Dev port 8002: distinct from DrGutka's 8000 and CEE Prep's 8001, so
// all three backends can run simultaneously during integration work
// without colliding. Run CEE Physics's backend with
// `python manage.py runserver 8002` locally to match this default.
const CEEPHYSICS_API_URL = process.env.NEXT_PUBLIC_CEEPHYSICS_API_URL || "http://127.0.0.1:8002/api";

function getTokens() {
  if (typeof window === "undefined") return {};
  return {
    access: window.localStorage.getItem("ceephysics_access"),
    refresh: window.localStorage.getItem("ceephysics_refresh"),
  };
}

export function setTokens({ access, refresh }) {
  if (typeof window === "undefined") return;
  if (access) window.localStorage.setItem("ceephysics_access", access);
  if (refresh) window.localStorage.setItem("ceephysics_refresh", refresh);
}

export function clearTokens() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem("ceephysics_access");
  window.localStorage.removeItem("ceephysics_refresh");
  window.dispatchEvent(new Event("ceephysics-session-ended"));
}

async function refreshAccessToken() {
  const { refresh } = getTokens();
  if (!refresh) return null;
  const res = await fetch(`${CEEPHYSICS_API_URL}/auth/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  });
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      clearTokens();
      return null;
    }
    const error = new Error("CEE Physics session service is temporarily unavailable. Please retry.");
    error.status = res.status;
    throw error;
  }
  const data = await res.json();
  // Rotation: CEE Physics inherits CEE Prep's SIMPLE_JWT settings
  // (ROTATE_REFRESH_TOKENS + BLACKLIST_AFTER_ROTATION) -- a new refresh
  // token always comes back alongside the new access token.
  setTokens({ access: data.access, refresh: data.refresh });
  return data.access;
}

export async function ceephysicsFetch(path, { method = "GET", body, auth = true, isRetry = false } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth) {
    const { access } = getTokens();
    if (access) headers.Authorization = `Bearer ${access}`;
  }

  const res = await fetch(`${CEEPHYSICS_API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && auth && !isRetry) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      return ceephysicsFetch(path, { method, body, auth, isRetry: true });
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

// For endpoints taking a file (lecture thumbnails, note PDFs). Same
// explicit-boolean-field discipline as ceeprepUploadFields -- see that
// function's own comment and backend/api/admin_content_views.py.
export async function ceephysicsUploadFields(path, method, fields) {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null) formData.append(key, value);
  });
  const headers = {};
  const { access } = getTokens();
  if (access) headers.Authorization = `Bearer ${access}`;

  const res = await fetch(`${CEEPHYSICS_API_URL}${path}`, { method, headers, body: formData });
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

// For an authenticated binary download (e.g. the bulk-import .docx
// template) -- a plain <a href> can't carry the Bearer token, so this
// fetches the file with auth, then triggers the browser's normal
// save-as via a short-lived object URL.
export async function ceephysicsDownload(path, filename) {
  const headers = {};
  const { access } = getTokens();
  if (access) headers.Authorization = `Bearer ${access}`;

  const res = await fetch(`${CEEPHYSICS_API_URL}${path}`, { headers });
  if (!res.ok) {
    throw new Error("Couldn't download that file.");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const ceephysicsApi = {
  get: (path, opts) => ceephysicsFetch(path, { ...opts, method: "GET" }),
  post: (path, body, opts) => ceephysicsFetch(path, { ...opts, method: "POST", body }),
  put: (path, body, opts) => ceephysicsFetch(path, { ...opts, method: "PUT", body }),
  patch: (path, body, opts) => ceephysicsFetch(path, { ...opts, method: "PATCH", body }),
  del: (path, opts) => ceephysicsFetch(path, { ...opts, method: "DELETE" }),
};

export { CEEPHYSICS_API_URL };
