import { useEffect, useMemo, useState } from "react";
import { BrainCircuit, CalendarDays, Flame, Loader2, Play, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { createPlan, getPlan, listVideos } from "../lib/api";
import { MuscleMap } from "../components/MuscleMap";
import { StatusBadge } from "../components/StatusBadge";
import { intensityLabel, labelMuscles } from "../lib/muscles";
import type { SavedPlan, TrainingGoal, TrainingLevel, VideoItem } from "../lib/types";

const goals: Array<{ value: TrainingGoal; label: string }> = [
  { value: "hypertrophy", label: "增肌" },
  { value: "fat_loss", label: "减脂" },
  { value: "shape", label: "塑形" }
];

const levels: Array<{ value: TrainingLevel; label: string }> = [
  { value: "beginner", label: "初级" },
  { value: "intermediate", label: "中级" },
  { value: "advanced", label: "高级" }
];

function sourceLabel(source?: string) {
  if (source === "llm") return "LLM 生成";
  if (source === "rules_fallback") return "规则兜底";
  if (source === "empty") return "暂无可排动作";
  return "规则生成";
}

export function PlanPage() {
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [goal, setGoal] = useState<TrainingGoal>("shape");
  const [level, setLevel] = useState<TrainingLevel>("beginner");
  const [savedPlan, setSavedPlan] = useState<SavedPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    listVideos().then(setVideos).catch((err) => setError(err instanceof Error ? err.message : "视频库读取失败"));
    const planId = localStorage.getItem("fit:lastPlanId");
    if (planId) {
      getPlan(planId)
        .then(setSavedPlan)
        .catch(() => localStorage.removeItem("fit:lastPlanId"));
    }
  }, []);

  const stats = useMemo(() => {
    return {
      total: videos.length,
      ready: videos.filter((video) => video.analysisStatus === "ready").length,
      failed: videos.filter((video) => video.analysisStatus === "failed" || video.analysisStatus === "needs_review").length
    };
  }, [videos]);

  async function handleGenerate() {
    setLoading(true);
    setError("");
    try {
      const plan = await createPlan(goal, level);
      localStorage.setItem("fit:lastPlanId", String(plan.id));
      setSavedPlan(plan);
    } catch (planError) {
      setError(planError instanceof Error ? planError.message : "计划生成失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="page-stack">
      <header className="page-header plan-header">
        <div>
          <p>训练计划</p>
          <h1>周训练编排</h1>
        </div>
        <Link to="/import" className="ghost-action">
          <RefreshCw size={17} />
          更新视频导入
        </Link>
      </header>

      <div className="control-band">
        <div className="segmented">
          {goals.map((item) => (
            <button className={item.value === goal ? "is-active" : ""} key={item.value} onClick={() => setGoal(item.value)}>
              {item.label}
            </button>
          ))}
        </div>
        <div className="segmented">
          {levels.map((item) => (
            <button className={item.value === level ? "is-active" : ""} key={item.value} onClick={() => setLevel(item.value)}>
              {item.label}
            </button>
          ))}
        </div>
        <button className="primary-action" onClick={handleGenerate} disabled={loading}>
          {loading ? <Loader2 className="spin" size={18} /> : <BrainCircuit size={18} />}
          LLM 生成周计划
        </button>
      </div>

      <div className="metric-strip wide">
        <div>
          <strong>{stats.total}</strong>
          <span>视频</span>
        </div>
        <div>
          <strong>{stats.ready}</strong>
          <span>可排入</span>
        </div>
        <div>
          <strong>{stats.failed}</strong>
          <span>需处理</span>
        </div>
      </div>

      {error ? <div className="notice notice-danger">{error}</div> : null}

      {savedPlan?.plan.planSource ? (
        <div className={savedPlan.plan.planSource === "llm" ? "notice" : "notice notice-danger"}>
          <BrainCircuit size={16} />
          {sourceLabel(savedPlan.plan.planSource)}
          {savedPlan.plan.llmError ? `：${savedPlan.plan.llmError}` : "，每日肌群由所选动作自动汇总。"}
        </div>
      ) : null}

      {videos.length > 0 ? (
        <div className="library-strip">
          {videos.slice(0, 6).map((video) => (
            <Link to={`/videos/${video.id}`} className="library-chip" key={video.id}>
              <span>{video.title}</span>
              <StatusBadge status={video.analysisStatus} />
            </Link>
          ))}
        </div>
      ) : (
        <div className="notice">视频导入为空，请先导入视频和文稿。</div>
      )}

      {savedPlan ? (
        <div className="plan-grid">
          {savedPlan.plan.days.map((day) => {
            const content = (
              <>
                <MuscleMap primary={day.targetMuscles} compact />
                <div className="day-content">
                  <div className="day-topline">
                    <span>{day.dayName}</span>
                    <span className={`intensity-pill intensity-${day.intensity}`}>{intensityLabel(day.intensity)}</span>
                  </div>
                  <h2>{day.theme}</h2>
                  <p>{day.type === "recovery" ? "恢复日" : labelMuscles(day.targetMuscles)}</p>
                  <div className="day-footer">
                    <span>
                      <Play size={14} />
                      {day.videos.length} 个动作
                    </span>
                    {day.missingSlots > 0 ? (
                      <span className="shortage">
                        <Flame size={14} />
                        缺 {day.missingSlots}
                      </span>
                    ) : null}
                  </div>
                </div>
              </>
            );
            return day.type === "training" ? (
              <Link to={`/plans/${savedPlan.id}/days/${day.dayIndex}`} className="day-card" key={day.dayIndex}>
                {content}
              </Link>
            ) : (
              <div className="day-card day-card-rest" key={day.dayIndex}>
                {content}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="empty-frame">
          <CalendarDays size={32} />
          <span>尚未生成周计划</span>
        </div>
      )}
    </section>
  );
}
