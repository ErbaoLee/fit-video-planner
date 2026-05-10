import path from "node:path";

export const VIDEO_EXTENSIONS = new Set([".mp4", ".webm", ".mov"]);
export const MARKDOWN_EXTENSIONS = new Set([".md", ".markdown"]);

function pairKey(filename) {
  return path.parse(filename).name.trim().toLowerCase();
}

export function classifyFile(filename) {
  const ext = path.extname(filename).toLowerCase();
  if (VIDEO_EXTENSIONS.has(ext)) return "video";
  if (MARKDOWN_EXTENSIONS.has(ext)) return "doc";
  return "rejected";
}

export function pairUploadedFiles(files) {
  const videos = new Map();
  const docs = new Map();
  const rejectedFiles = [];

  for (const file of files) {
    const kind = classifyFile(file.originalname);
    const key = pairKey(file.originalname);
    if (kind === "video" && !videos.has(key)) videos.set(key, file);
    else if (kind === "doc" && !docs.has(key)) docs.set(key, file);
    else rejectedFiles.push(file);
  }

  const pairs = [];
  const unmatchedVideos = [];
  const unmatchedDocs = [];

  for (const [key, video] of videos.entries()) {
    const doc = docs.get(key);
    if (doc) pairs.push({ key, video, doc });
    else unmatchedVideos.push(video);
  }

  for (const [key, doc] of docs.entries()) {
    if (!videos.has(key)) unmatchedDocs.push(doc);
  }

  return { pairs, unmatchedVideos, unmatchedDocs, rejectedFiles };
}

export function safeStoredFilename(originalName) {
  const ext = path.extname(originalName).toLowerCase();
  const base = path
    .parse(originalName)
    .name.normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);
  const safeBase = base || "video";
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeBase}${ext}`;
}
