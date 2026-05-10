import type {
  ImportResponse,
  ProfileStats,
  SavedPlan,
  SetAudioResponse,
  TrainingGoal,
  TrainingLevel,
  VideoItem,
  WorkoutSession
} from "./types";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    let message = `请求失败：${response.status}`;
    try {
      const body = await response.json();
      message = body.error ?? message;
    } catch {
      message = await response.text();
    }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}

export function importFiles(files: File[]) {
  const form = new FormData();
  for (const file of files) form.append("files", file);
  return request<ImportResponse>("/api/import", {
    method: "POST",
    body: form
  });
}

export async function listVideos() {
  const body = await request<{ videos: VideoItem[] }>("/api/videos");
  return body.videos;
}

export async function getVideo(id: string | number) {
  const body = await request<{ video: VideoItem }>(`/api/videos/${id}`);
  return body.video;
}

export async function reanalyzeVideo(id: string | number) {
  const body = await request<{ video: VideoItem }>(`/api/videos/${id}/analyze`, {
    method: "POST"
  });
  return body.video;
}

export function createPlan(goal: TrainingGoal, level: TrainingLevel) {
  return request<SavedPlan>("/api/plans", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ goal, level })
  });
}

export function getPlan(id: string | number) {
  return request<SavedPlan>(`/api/plans/${id}`);
}

export function createSetAudio(videoId: string | number, reps = 12, setIndex = 1) {
  return request<SetAudioResponse>("/api/tts/set-audio", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ videoId, reps, setIndex })
  });
}

export function startWorkout(planId?: string | number, dayIndex?: string | number) {
  return request<{ session: WorkoutSession }>("/api/workouts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      planId: planId == null ? null : Number(planId),
      dayIndex: dayIndex == null ? null : Number(dayIndex)
    })
  });
}

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function completeWorkout(sessionId: string | number) {
  return request<{ session: WorkoutSession; stats: ProfileStats }>(`/api/workouts/${sessionId}/complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ completedDate: localDateKey() })
  });
}

export function getProfileStats() {
  return request<ProfileStats>("/api/profile/stats");
}
