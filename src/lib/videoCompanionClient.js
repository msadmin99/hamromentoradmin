// WEB-CP19B — talks to the local upload companion service running on
// the owner's own Mac (127.0.0.1 only, never reachable from anywhere
// else). This module never sends R2 credentials or any standing admin
// credential to the companion -- only a short-lived, single-use grant
// token obtained from the real production API (ceephysicsApi, already
// authenticated by the normal staff session) immediately before each
// upload. See video-pipeline/companion/app.py for the matching
// server-side security model.
const COMPANION_PORT = process.env.NEXT_PUBLIC_CEEPHYSICS_COMPANION_PORT || "8787";
const COMPANION_BASE = `http://127.0.0.1:${COMPANION_PORT}`;
const HEALTH_CHECK_TIMEOUT_MS = 1500;

export async function checkCompanionHealth() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HEALTH_CHECK_TIMEOUT_MS);
  try {
    const resp = await fetch(`${COMPANION_BASE}/health`, { signal: controller.signal });
    if (!resp.ok) return { connected: false };
    const data = await resp.json();
    return { connected: true, driveConnected: data.drive_connected, activeJob: data.active_job };
  } catch {
    return { connected: false };
  } finally {
    clearTimeout(timer);
  }
}

export async function submitCompanionJob(lectureId, grantToken, file) {
  const formData = new FormData();
  formData.append("lecture_id", String(lectureId));
  formData.append("grant_token", grantToken);
  formData.append("video", file);
  const resp = await fetch(`${COMPANION_BASE}/jobs`, { method: "POST", body: formData });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.detail || "The companion rejected this upload.");
  return data; // { job_id, job_token }
}

export async function recoverCompanionJob(lectureId) {
  // WEB-CP19G: on every mount, ask the companion whether it already
  // knows about a job for this lecture -- the only way to show real
  // progress/cancel controls (or a finished-but-unattached job) after
  // a page refresh, since job_id/job_token never lived anywhere but
  // React state before this.
  const resp = await fetch(`${COMPANION_BASE}/jobs/by-lecture/${lectureId}`);
  if (!resp.ok) return null;
  const data = await resp.json().catch(() => ({ job: null }));
  return data.job || null;
}

export async function pollCompanionJob(jobId, jobToken) {
  const resp = await fetch(`${COMPANION_BASE}/jobs/${jobId}?token=${encodeURIComponent(jobToken)}`);
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.detail || "Lost track of this job.");
  return data;
}

export async function retryCompanionJob(jobId, jobToken) {
  const resp = await fetch(`${COMPANION_BASE}/jobs/${jobId}/retry?token=${encodeURIComponent(jobToken)}`, { method: "POST" });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.detail || "Couldn't retry this job.");
  return data;
}

export async function cancelCompanionJob(jobId, jobToken) {
  const resp = await fetch(`${COMPANION_BASE}/jobs/${jobId}/cancel?token=${encodeURIComponent(jobToken)}`, { method: "POST" });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.detail || "Couldn't cancel this job.");
  return data;
}

export const STAGE_LABELS = {
  queued: "Queued",
  validating_source: "Validating source",
  encoding: "Encoding",
  generating_qualities: "Generating video qualities",
  uploading: "Uploading to R2",
  verifying_upload: "Verifying uploaded files",
  ready_to_attach: "Attaching to lecture",
  attached: "Ready for faculty review",
  failed: "Failed",
  cancelled: "Cancelled",
};

export function formatBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i += 1;
  }
  return `${n.toFixed(1)} ${units[i]}`;
}

export function formatSeconds(s) {
  if (s < 60) return `${Math.round(s)}s`;
  const m = Math.floor(s / 60);
  const rem = Math.round(s % 60);
  return `${m}m ${rem}s`;
}
