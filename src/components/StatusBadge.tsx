import { AlertTriangle, CheckCircle2, Clock3, FileWarning } from "lucide-react";
import type { AnalysisStatus } from "../lib/types";

const statusMeta: Record<AnalysisStatus, { label: string; icon: typeof CheckCircle2; className: string }> = {
  pending: { label: "分析中", icon: Clock3, className: "status-pending" },
  ready: { label: "已就绪", icon: CheckCircle2, className: "status-ready" },
  needs_review: { label: "待审核", icon: FileWarning, className: "status-review" },
  failed: { label: "失败", icon: AlertTriangle, className: "status-failed" }
};

export function StatusBadge({ status }: { status: AnalysisStatus }) {
  const meta = statusMeta[status];
  const Icon = meta.icon;
  return (
    <span className={`status-badge ${meta.className}`}>
      <Icon size={14} />
      {meta.label}
    </span>
  );
}
