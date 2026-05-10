import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarDays, CheckCircle2, Dumbbell, Loader2, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { completeWorkout, getPlan, startWorkout } from "../lib/api";
import { MuscleMap } from "../components/MuscleMap";
import { intensityLabel, labelMuscles } from "../lib/muscles";
import type { PlanDay, SavedPlan } from "../lib/types";

function currentPlanDay(days: PlanDay[]) {
  const todayIndex = (new Date().getDay() + 6) % 7;
  const today = days[todayIndex];
  if (today?.type === "training" && today.videos.length > 0) return today;
  return days.find((day) => day.type === "training" && day.videos.length > 0);
}

export function StartTrainingPage() {
  const [plan, setPlan] = useState<SavedPlan | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [completeMessage, setCompleteMessage] = useState("");
  const [completeLoading, setCompleteLoading] = useState(false);

  useEffect(() => {
    const planId = localStorage.getItem("fit:lastPlanId");
    if (!planId) {
      setLoading(false);
      return;
    }
    getPlan(planId)
      .then(setPlan)
      .catch((err) => {
        localStorage.removeItem("fit:lastPlanId");
        setError(err instanceof Error ? err.message : "未能读取最近计划");
      })
      .finally(() => setLoading(false));
  }, []);

  const day = useMemo(() => (plan ? currentPlanDay(plan.plan.days) : undefined), [plan]);
  const firstVideo = day?.videos[0];

  async function handleCompleteDay() {
    if (!plan || !day) return;
    setCompleteLoading(true);
    setCompleteMessage("");
    setError("");
    try {
      const { session } = await startWorkout(plan.id, day.dayIndex);
      await completeWorkout(session.id);
      setCompleteMessage("今日训练已完成，个人主页已更新。");
    } catch (workoutError) {
      setError(workoutError instanceof Error ? workoutError.message : "训练记录保存失败");
    } finally {
      setCompleteLoading(false);
    }
  }

  if (loading) return <div className="empty-frame">读取训练计划中</div>;

  if (error) {
    return (
      <section className="page-stack">
        <div className="notice notice-danger">{error}</div>
        <Link to="/plan" className="primary-action fit-width">
          <CalendarDays size={18} />
          重新生成计划
        </Link>
      </section>
    );
  }

  if (!plan || !day || !firstVideo) {
    return (
      <section className="page-stack">
        <header className="page-header">
          <div>
            <p>开始训练</p>
            <h1>还没有可执行训练</h1>
          </div>
        </header>
        <div className="empty-frame">
          <Dumbbell size={34} />
          <span>请先导入视频并生成周计划。</span>
        </div>
        <div className="quick-actions">
          <Link to="/import" className="ghost-action">
            导入视频
          </Link>
          <Link to="/plan" className="primary-action">
            生成计划
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="page-stack">
      <Link to="/" className="ghost-action inline-back">
        <ArrowLeft size={17} />
        返回主页
      </Link>

      <header className="start-hero">
        <MuscleMap primary={day.targetMuscles} compact />
        <div>
          <p>开始训练</p>
          <h1>{day.theme}</h1>
          <span>{day.dayName} · {intensityLabel(day.intensity)} · {day.videos.length} 个动作</span>
          <div className="start-actions">
            <Link to={`/videos/${firstVideo.id}`} className="primary-action">
              <Play size={18} />
              播放第一个动作
            </Link>
            <Link to={`/plans/${plan.id}/days/${day.dayIndex}`} className="ghost-action">
              查看当天训练
            </Link>
            <button className="ghost-action" type="button" onClick={handleCompleteDay} disabled={completeLoading}>
              {completeLoading ? <Loader2 className="spin" size={18} /> : <CheckCircle2 size={18} />}
              完成今日训练
            </button>
          </div>
          {completeMessage ? <span className="complete-message">{completeMessage}</span> : null}
        </div>
      </header>

      <div className="workout-list">
        {day.videos.map((video, index) => (
          <Link to={`/videos/${video.id}`} className="workout-row" key={`${video.id}-${index}`}>
            <div className="workout-index">{String(index + 1).padStart(2, "0")}</div>
            <MuscleMap primary={video.primaryMuscles} secondary={video.secondaryMuscles} compact />
            <div className="workout-copy">
              <h2>{video.title}</h2>
              <p>{labelMuscles(video.primaryMuscles)}</p>
              <span>{video.equipment.join("、") || "自重"}</span>
            </div>
            <div className="workout-meta">
              <span className={`intensity-pill intensity-${video.intensity}`}>{intensityLabel(video.intensity)}</span>
              <Play size={20} />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
