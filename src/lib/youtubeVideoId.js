// Admin lets faculty paste either a bare YouTube video ID or a full YouTube
// URL (watch/shorts/youtu.be/embed, with or without tracking params like
// ?si=...) into a "video ID" field whose backend model caps at 20 chars --
// pasting a full URL there overflows that and the save silently 400s.
// This extracts the real 11-char ID before the value ever reaches the API,
// for every form that collects a YouTube video ID (Lecture Builder, QAD sets).
const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

export function extractYoutubeVideoId(input) {
  const value = (input || "").trim();
  if (!value) return "";
  if (YOUTUBE_ID_RE.test(value)) return value;

  let url;
  try {
    url = new URL(value.includes("://") ? value : `https://${value}`);
  } catch {
    return value; // not a URL we can parse -- let the backend's own validation reject it
  }

  const host = url.hostname.replace(/^www\./, "");
  let candidate = "";
  if (host === "youtu.be") {
    candidate = url.pathname.slice(1).split("/")[0];
  } else if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
    if (url.pathname === "/watch") {
      candidate = url.searchParams.get("v") || "";
    } else if (url.pathname.startsWith("/shorts/") || url.pathname.startsWith("/embed/") || url.pathname.startsWith("/live/")) {
      candidate = url.pathname.split("/")[2] || "";
    }
  }

  return YOUTUBE_ID_RE.test(candidate) ? candidate : value;
}
