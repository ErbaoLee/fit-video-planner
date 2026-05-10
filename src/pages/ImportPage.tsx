import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, FileText, Loader2, UploadCloud, Video } from "lucide-react";
import { Link } from "react-router-dom";
import { importFiles } from "../lib/api";
import type { ImportResponse } from "../lib/types";
import { StatusBadge } from "../components/StatusBadge";

type LocalPair = {
  key: string;
  video?: File;
  doc?: File;
};

function extension(name: string) {
  return name.slice(name.lastIndexOf(".")).toLowerCase();
}

function buildLocalPairs(files: File[]) {
  const map = new Map<string, LocalPair>();
  for (const file of files) {
    const key = file.name.replace(/\.[^.]+$/, "").toLowerCase();
    const item = map.get(key) ?? { key };
    const ext = extension(file.name);
    if ([".mp4", ".webm", ".mov"].includes(ext)) item.video = file;
    if ([".md", ".markdown"].includes(ext)) item.doc = file;
    map.set(key, item);
  }
  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export function ImportPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [result, setResult] = useState<ImportResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const pairs = useMemo(() => buildLocalPairs(files), [files]);
  const readyCount = pairs.filter((pair) => pair.video && pair.doc).length;

  async function handleImport() {
    setError("");
    setResult(null);
    setLoading(true);
    try {
      setResult(await importFiles(files));
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "导入失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="page-stack">
      <header className="page-header">
        <p>本地视频库</p>
        <h1>导入训练视频与文稿</h1>
      </header>

      <div className="import-layout">
        <label className="drop-zone">
          <UploadCloud size={34} />
          <span>选择视频和 Markdown 文稿</span>
          <small>支持 mp4 / webm / mov 与 md / markdown</small>
          <input
            type="file"
            multiple
            accept=".mp4,.webm,.mov,.md,.markdown"
            onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
          />
        </label>

        <div className="import-side">
          <div className="metric-strip">
            <div>
              <strong>{files.length}</strong>
              <span>文件</span>
            </div>
            <div>
              <strong>{readyCount}</strong>
              <span>可导入</span>
            </div>
          </div>
          <button className="primary-action" type="button" disabled={readyCount === 0 || loading} onClick={handleImport}>
            {loading ? <Loader2 className="spin" size={18} /> : <UploadCloud size={18} />}
            开始分析
          </button>
        </div>
      </div>

      {pairs.length > 0 ? (
        <div className="pair-grid">
          {pairs.map((pair) => (
            <article className={`pair-row ${pair.video && pair.doc ? "pair-ok" : "pair-missing"}`} key={pair.key}>
              <div className="pair-name">{pair.key}</div>
              <div className="pair-file">
                <Video size={16} />
                <span>{pair.video?.name ?? "缺少视频"}</span>
              </div>
              <div className="pair-file">
                <FileText size={16} />
                <span>{pair.doc?.name ?? "缺少文稿"}</span>
              </div>
              {pair.video && pair.doc ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            </article>
          ))}
        </div>
      ) : null}

      {error ? <div className="notice notice-danger">{error}</div> : null}

      {result ? (
        <div className="result-panel">
          <h2>导入结果</h2>
          <div className="video-list">
            {result.imported.map((video) => (
              <Link to={`/videos/${video.id}`} className="video-row" key={video.id}>
                <div>
                  <strong>{video.title}</strong>
                  <span>{video.originalVideoName}</span>
                </div>
                <StatusBadge status={video.analysisStatus} />
              </Link>
            ))}
          </div>
          {result.unmatchedVideos.length || result.unmatchedDocs.length || result.rejectedFiles.length ? (
            <div className="notice">
              未导入：{[...result.unmatchedVideos, ...result.unmatchedDocs, ...result.rejectedFiles].join("、")}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
