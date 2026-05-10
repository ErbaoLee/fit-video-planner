import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

function now() {
  return new Date().toISOString();
}

function parseJson(value, fallback) {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function rowToVideo(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    originalVideoName: row.original_video_name,
    videoFilename: row.video_filename,
    videoUrl: `/uploads/videos/${row.video_filename}`,
    transcriptFilename: row.transcript_filename,
    transcript: row.transcript,
    analysisStatus: row.analysis_status,
    analysis: parseJson(row.analysis_json, null),
    analysisError: row.analysis_error,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function rowToPlan(row) {
  if (!row) return null;
  return {
    id: row.id,
    goal: row.goal,
    level: row.level,
    plan: parseJson(row.plan_json, null),
    createdAt: row.created_at
  };
}

function rowToAudioClip(row) {
  if (!row) return null;
  return {
    id: row.id,
    videoId: row.video_id,
    reps: row.reps,
    setIndex: row.set_index,
    script: row.script,
    model: row.model,
    voice: row.voice,
    format: row.format,
    cacheKey: row.cache_key,
    audioFilename: row.audio_filename,
    audioUrl: `/uploads/audio/${row.audio_filename}`,
    createdAt: row.created_at
  };
}

function rowToWorkoutSession(row) {
  if (!row) return null;
  return {
    id: row.id,
    planId: row.plan_id,
    dayIndex: row.day_index,
    status: row.status,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    completedDate: row.completed_date
  };
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date, offset) {
  const next = new Date(date);
  next.setDate(next.getDate() + offset);
  return next;
}

export function createDatabase(dbPath) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      video_filename TEXT NOT NULL,
      original_video_name TEXT NOT NULL,
      transcript_filename TEXT NOT NULL,
      transcript TEXT NOT NULL,
      analysis_status TEXT NOT NULL DEFAULT 'pending',
      analysis_json TEXT,
      analysis_error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      goal TEXT NOT NULL,
      level TEXT NOT NULL,
      plan_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tts_audio_clips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      video_id INTEGER NOT NULL,
      reps INTEGER NOT NULL,
      set_index INTEGER NOT NULL DEFAULT 1,
      script TEXT NOT NULL,
      model TEXT NOT NULL,
      voice TEXT NOT NULL,
      format TEXT NOT NULL,
      cache_key TEXT UNIQUE NOT NULL,
      audio_filename TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (video_id) REFERENCES videos(id)
    );

    CREATE TABLE IF NOT EXISTS workout_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plan_id INTEGER,
      day_index INTEGER,
      status TEXT NOT NULL,
      started_at TEXT NOT NULL,
      completed_at TEXT,
      completed_date TEXT,
      FOREIGN KEY (plan_id) REFERENCES plans(id)
    );
  `);
  return db;
}

export function insertVideo(db, input) {
  const timestamp = now();
  const result = db
    .prepare(
      `INSERT INTO videos (
        slug, title, video_filename, original_video_name, transcript_filename,
        transcript, analysis_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
    )
    .run(
      input.slug,
      input.title,
      input.videoFilename,
      input.originalVideoName,
      input.transcriptFilename,
      input.transcript,
      timestamp,
      timestamp
    );
  return getVideo(db, Number(result.lastInsertRowid));
}

export function updateVideoAnalysis(db, id, result) {
  db.prepare(
    `UPDATE videos
     SET analysis_status = ?, analysis_json = ?, analysis_error = ?, title = COALESCE(?, title), updated_at = ?
     WHERE id = ?`
  ).run(
    result.status,
    result.analysis ? JSON.stringify(result.analysis) : null,
    result.error,
    result.analysis?.name || null,
    now(),
    id
  );
  return getVideo(db, id);
}

export function listVideos(db) {
  return db.prepare("SELECT * FROM videos ORDER BY created_at DESC, id DESC").all().map(rowToVideo);
}

export function getVideo(db, id) {
  return rowToVideo(db.prepare("SELECT * FROM videos WHERE id = ?").get(id));
}

export function insertPlan(db, goal, level, plan) {
  const result = db
    .prepare("INSERT INTO plans (goal, level, plan_json, created_at) VALUES (?, ?, ?, ?)")
    .run(goal, level, JSON.stringify(plan), now());
  return getPlan(db, Number(result.lastInsertRowid));
}

export function getPlan(db, id) {
  return rowToPlan(db.prepare("SELECT * FROM plans WHERE id = ?").get(id));
}

export function getAudioClipByCacheKey(db, cacheKey) {
  return rowToAudioClip(db.prepare("SELECT * FROM tts_audio_clips WHERE cache_key = ?").get(cacheKey));
}

export function insertAudioClip(db, input) {
  const timestamp = now();
  const result = db
    .prepare(
      `INSERT OR IGNORE INTO tts_audio_clips (
        video_id, reps, set_index, script, model, voice, format, cache_key, audio_filename, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.videoId,
      input.reps,
      input.setIndex,
      input.script,
      input.model,
      input.voice,
      input.format,
      input.cacheKey,
      input.audioFilename,
      timestamp
    );

  if (Number(result.changes) === 0) return getAudioClipByCacheKey(db, input.cacheKey);
  return rowToAudioClip(db.prepare("SELECT * FROM tts_audio_clips WHERE id = ?").get(Number(result.lastInsertRowid)));
}

export function createWorkoutSession(db, input = {}) {
  const timestamp = now();
  const result = db
    .prepare(
      `INSERT INTO workout_sessions (plan_id, day_index, status, started_at)
       VALUES (?, ?, 'in_progress', ?)`
    )
    .run(input.planId ?? null, input.dayIndex ?? null, timestamp);
  return getWorkoutSession(db, Number(result.lastInsertRowid));
}

export function getWorkoutSession(db, id) {
  return rowToWorkoutSession(db.prepare("SELECT * FROM workout_sessions WHERE id = ?").get(id));
}

export function completeWorkoutSession(db, id, completedDate = dateKey(new Date())) {
  const timestamp = now();
  db.prepare(
    `UPDATE workout_sessions
     SET status = 'completed', completed_at = COALESCE(completed_at, ?), completed_date = COALESCE(completed_date, ?)
     WHERE id = ?`
  ).run(timestamp, completedDate, id);
  return getWorkoutSession(db, id);
}

export function getProfileStats(db, spanDays = 180) {
  const completed = db
    .prepare(
      `SELECT completed_date AS date, COUNT(*) AS count
       FROM workout_sessions
       WHERE status = 'completed' AND completed_date IS NOT NULL
       GROUP BY completed_date
       ORDER BY completed_date ASC`
    )
    .all();

  const countByDate = new Map(completed.map((row) => [row.date, Number(row.count)]));
  const today = new Date();
  const start = addDays(today, -Math.max(0, spanDays - 1));
  const heatmap = Array.from({ length: spanDays }, (_, index) => {
    const date = dateKey(addDays(start, index));
    const count = countByDate.get(date) ?? 0;
    return {
      date,
      count,
      level: count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : 3
    };
  });

  const totals = db
    .prepare(
      `SELECT
        COUNT(*) AS total_sessions,
        COUNT(DISTINCT completed_date) AS trained_days,
        MAX(completed_date) AS last_training_date
       FROM workout_sessions
       WHERE status = 'completed' AND completed_date IS NOT NULL`
    )
    .get();

  return {
    trainedDays: Number(totals?.trained_days ?? 0),
    totalSessions: Number(totals?.total_sessions ?? 0),
    lastTrainingDate: totals?.last_training_date ?? null,
    heatmap
  };
}
