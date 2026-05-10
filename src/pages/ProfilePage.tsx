import { useEffect, useMemo, useState } from "react";
import { CalendarCheck2, Flame, Loader2, UserRound } from "lucide-react";
import { getProfileStats } from "../lib/api";
import type { ProfileStats } from "../lib/types";

function formatDate(date: string | null) {
  if (!date) return "暂无记录";
  return date.replaceAll("-", ".");
}

function weekdayLabel(index: number) {
  return ["一", "二", "三", "四", "五", "六", "日"][index] ?? "";
}

export function ProfilePage() {
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getProfileStats()
      .then(setStats)
      .catch((err) => setError(err instanceof Error ? err.message : "个人数据读取失败"))
      .finally(() => setLoading(false));
  }, []);

  const activeWeeks = useMemo(() => {
    if (!stats) return 0;
    return Math.ceil(stats.heatmap.length / 7);
  }, [stats]);

  if (loading) {
    return (
      <div className="empty-frame">
        <Loader2 className="spin" size={28} />
        <span>读取个人主页</span>
      </div>
    );
  }

  if (error) return <div className="notice notice-danger">{error}</div>;
  if (!stats) return <div className="empty-frame">暂无个人数据</div>;

  return (
    <section className="page-stack">
      <header className="profile-hero">
        <div className="profile-avatar">
          <UserRound size={30} />
        </div>
        <div>
          <p>个人主页</p>
          <h1>已训练 {stats.trainedDays} 天</h1>
          <span>最近训练：{formatDate(stats.lastTrainingDate)}</span>
        </div>
      </header>

      <div className="profile-stat-grid">
        <article>
          <CalendarCheck2 size={20} />
          <strong>{stats.trainedDays}</strong>
          <span>训练天数</span>
        </article>
        <article>
          <Flame size={20} />
          <strong>{stats.totalSessions}</strong>
          <span>完成次数</span>
        </article>
      </div>

      <section className="history-panel">
        <div className="history-heading">
          <div>
            <p>训练历史</p>
            <h2>最近 6 个月</h2>
          </div>
          <span>{activeWeeks} 周</span>
        </div>

        <div className="heatmap-wrap">
          <div className="heatmap-weekdays" aria-hidden="true">
            {Array.from({ length: 7 }, (_, index) => (
              <span key={weekdayLabel(index)}>{weekdayLabel(index)}</span>
            ))}
          </div>
          <div className="heatmap-grid" aria-label="训练历史绿点图">
            {stats.heatmap.map((day) => (
              <span
                className={`heat-cell heat-${day.level}`}
                key={day.date}
                title={`${day.date} 完成 ${day.count} 次训练`}
              />
            ))}
          </div>
        </div>

        <div className="heatmap-legend">
          <span>少</span>
          <i className="heat-cell heat-0" />
          <i className="heat-cell heat-1" />
          <i className="heat-cell heat-2" />
          <i className="heat-cell heat-3" />
          <span>多</span>
        </div>
      </section>
    </section>
  );
}
