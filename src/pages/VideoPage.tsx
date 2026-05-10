import { useEffect, useState } from "react";
import { ArrowLeft, FileWarning, Loader2, Minus, Plus, RefreshCw, Volume2 } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { createSetAudio, getVideo, reanalyzeVideo } from "../lib/api";
import { MuscleMap } from "../components/MuscleMap";
import { StatusBadge } from "../components/StatusBadge";
import { intensityLabel, labelMuscles, levelLabel } from "../lib/muscles";
import type { VideoItem } from "../lib/types";

export function VideoPage() {
  const { videoId } = useParams();
  const [video, setVideo] = useState<VideoItem | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [reps, setReps] = useState(12);
  const [audioUrl, setAudioUrl] = useState("");
  const [audioScript, setAudioScript] = useState("");
  const [audioCached, setAudioCached] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState("");

  useEffect(() => {
    if (!videoId) return;
    getVideo(videoId)
      .then(setVideo)
      .catch((err) => setError(err instanceof Error ? err.message : "视频读取失败"));
  }, [videoId]);

  async function handleReanalyze() {
    if (!video) return;
    setLoading(true);
    setError("");
    try {
      setVideo(await reanalyzeVideo(video.id));
    } catch (analysisError) {
      setError(analysisError instanceof Error ? analysisError.message : "重新分析失败");
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateAudio() {
    if (!video) return;
    setAudioLoading(true);
    setAudioError("");
    try {
      const audio = await createSetAudio(video.id, reps, 1);
      setAudioUrl(audio.audioUrl);
      setAudioScript(audio.script);
      setAudioCached(audio.cached);
    } catch (ttsError) {
      setAudioError(ttsError instanceof Error ? ttsError.message : "语音生成失败");
    } finally {
      setAudioLoading(false);
    }
  }

  if (error) return <div className="notice notice-danger">{error}</div>;
  if (!video) return <div className="empty-frame">读取中</div>;

  const analysis = video.analysis;
  const canGenerateAudio = video.analysisStatus === "ready" && Boolean(analysis);

  return (
    <section className="page-stack">
      <div className="video-toolbar">
        <Link to="/plan" className="ghost-action">
          <ArrowLeft size={17} />
          返回计划
        </Link>
        <button className="ghost-action" onClick={handleReanalyze} disabled={loading}>
          {loading ? <Loader2 className="spin" size={17} /> : <RefreshCw size={17} />}
          重新分析
        </button>
      </div>

      <div className="video-detail-grid">
        <div className="left-column">
          <div className="video-stage">
            <video src={video.videoUrl} controls preload="metadata" />
          </div>
          <div className="anatomy-panel">
            <MuscleMap primary={analysis?.primaryMuscles ?? []} secondary={analysis?.secondaryMuscles ?? []} />
          </div>
        </div>

        <aside className="detail-panel">
          <div className="detail-heading">
            <div>
              <p>动作详情</p>
              <h1>{analysis?.name || video.title}</h1>
            </div>
            <StatusBadge status={video.analysisStatus} />
          </div>

          {analysis ? (
            <>
              <div className="detail-stat">
                <span>训练部位</span>
                <strong>{labelMuscles(analysis.primaryMuscles)}</strong>
              </div>
              <div className="detail-stat">
                <span>训练强度</span>
                <strong>{intensityLabel(analysis.intensity)} · {levelLabel(analysis.level)}</strong>
              </div>
              <div className="detail-stat">
                <span>器械</span>
                <strong>{analysis.equipment.join("、") || "自重"}</strong>
              </div>
              <section className="detail-section">
                <h2>步骤要领</h2>
                <ol>
                  {analysis.steps.map((step, index) => (
                    <li key={`${step}-${index}`}>{step}</li>
                  ))}
                </ol>
              </section>
              {analysis.notes.length > 0 ? (
                <section className="detail-section">
                  <h2>注意事项</h2>
                  <ul>
                    {analysis.notes.map((note, index) => (
                      <li key={`${note}-${index}`}>{note}</li>
                    ))}
                  </ul>
                </section>
              ) : null}
              <section className="voice-panel">
                <div className="voice-heading">
                  <div>
                    <h2>语音跟练</h2>
                    <p>生成这一组的教练口令</p>
                  </div>
                  <Volume2 size={20} />
                </div>
                <div className="rep-control">
                  <button type="button" onClick={() => setReps((value) => Math.max(1, value - 1))} aria-label="减少次数">
                    <Minus size={16} />
                  </button>
                  <label>
                    <span>次数</span>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={reps}
                      onChange={(event) => setReps(Math.min(60, Math.max(1, Number(event.target.value) || 1)))}
                    />
                  </label>
                  <button type="button" onClick={() => setReps((value) => Math.min(60, value + 1))} aria-label="增加次数">
                    <Plus size={16} />
                  </button>
                </div>
                <button className="primary-action" type="button" onClick={handleGenerateAudio} disabled={!canGenerateAudio || audioLoading}>
                  {audioLoading ? <Loader2 className="spin" size={18} /> : <Volume2 size={18} />}
                  {audioUrl ? "重新生成语音" : "生成语音跟练"}
                </button>
                {!canGenerateAudio ? <div className="notice">动作分析完成后才能生成语音跟练。</div> : null}
                {audioError ? <div className="notice notice-danger">{audioError}</div> : null}
                {audioUrl ? (
                  <div className="audio-result">
                    <audio src={audioUrl} controls />
                    <span>{audioCached ? "已使用缓存音频" : "已生成新音频"}</span>
                    <p>{audioScript}</p>
                  </div>
                ) : null}
              </section>
            </>
          ) : (
            <div className="analysis-empty">
              <FileWarning size={28} />
              <span>{video.analysisError || "暂无结构化分析结果"}</span>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
