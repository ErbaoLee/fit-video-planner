import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Dumbbell, Flame, Loader2, Play } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { completeWorkout, getPlan, startWorkout } from "../lib/api";
import { MuscleMap } from "../components/MuscleMap";
import { intensityLabel, labelMuscles } from "../lib/muscles";
import type { PlanDay, SavedPlan } from "../lib/types";

export function DayPage() {
  const { planId, dayIndex } = useParams();
  const [plan, setPlan] = useState<SavedPlan | null>(null);
  const [error, setError] = useState("");
  const [completeMessage, setCompleteMessage] = useState("");
  const [completeLoading, setCompleteLoading] = useState(false);

  useEffect(() => {
    if (!planId) return;
    getPlan(planId)
      .then(setPlan)
      .catch((err) => setError(err instanceof Error ? err.message : "训练日读取失败"));
  }, [planId]);

  const day: PlanDay | undefined = plan?.plan.days.find((item) => item.dayIndex === Number(dayIndex));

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

  if (error) return <div className="notice notice-danger">{error}</div>;
  if (!day) return <div className="empty-frame">读取中</div>;

  return (
    <section className="page-stack">
      <Link to="/plan" className="ghost-action inline-back">
        <ArrowLeft size={17} />
        返回周计划
      </Link>

      <header className="day-hero">
        <MuscleMap primary={day.targetMuscles} compact />
        <div>
          <p>{day.dayName}</p>
          <h1>{day.theme}</h1>
          <span className={`intensity-pill intensity-${day.intensity}`}>{intensityLabel(day.intensity)}</span>
        </div>
      </header>

      {day.videos.length > 0 ? (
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
      ) : (
        <div className="empty-frame">
          <Dumbbell size={32} />
          <span>这一天没有可用视频</span>
        </div>
      )}

      {day.videos.length > 0 ? (
        <div className="completion-panel">
          <button className="primary-action" type="button" onClick={handleCompleteDay} disabled={completeLoading}>
            {completeLoading ? <Loader2 className="spin" size={18} /> : <CheckCircle2 size={18} />}
            完成今日训练
          </button>
          {completeMessage ? <span>{completeMessage}</span> : null}
        </div>
      ) : null}

      {day.missingSlots > 0 ? (
        <div className="notice">
          <Flame size={16} />
          当前视频库还缺 {day.missingSlots} 个匹配动作。
        </div>
      ) : null}
    </section>
  );
}
