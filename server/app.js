import cors from "cors";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { analyzeTranscriptWithLLM } from "./llm/analyze.js";
import {
  completeWorkoutSession,
  createDatabase,
  createWorkoutSession,
  getAudioClipByCacheKey,
  getPlan,
  getProfileStats,
  getVideo,
  insertAudioClip,
  insertPlan,
  insertVideo,
  listVideos,
  updateVideoAnalysis
} from "./db.js";
import { generateWeeklyPlanWithLLM } from "./plans/generator.js";
import { buildAudioCacheKey, buildSetTrainingScript, createSetAudioFile, normalizeReps } from "./tts/generate.js";
import { pairUploadedFiles, safeStoredFilename } from "./utils/pairing.js";

async function safeUnlink(filePath) {
  try {
    await fs.promises.unlink(filePath);
  } catch {
    // Temporary upload cleanup should never break the API response.
  }
}

function uniqueSlug(base) {
  return `${base.toLowerCase().replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") || "video"}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function createApp(options = {}) {
  const cwd = options.cwd ?? process.cwd();
  const uploadRoot = options.uploadRoot ?? path.join(cwd, "uploads");
  const incomingDir = path.join(uploadRoot, "incoming");
  const videoDir = path.join(uploadRoot, "videos");
  const audioDir = path.join(uploadRoot, "audio");
  const dbPath = options.dbPath ?? path.join(cwd, "data", "fit.sqlite");
  const env = options.env ?? process.env;

  fs.mkdirSync(incomingDir, { recursive: true });
  fs.mkdirSync(videoDir, { recursive: true });
  fs.mkdirSync(audioDir, { recursive: true });

  const db = createDatabase(dbPath);
  const app = express();
  app.locals.db = db;

  const upload = multer({
    storage: multer.diskStorage({
      destination: incomingDir,
      filename: (_req, file, cb) => cb(null, safeStoredFilename(file.originalname))
    }),
    limits: {
      files: 80,
      fileSize: 700 * 1024 * 1024
    }
  });

  app.use(cors());
  app.use(express.json({ limit: "2mb" }));
  app.use("/uploads", express.static(uploadRoot));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/import", upload.array("files"), async (req, res, next) => {
    try {
      const files = req.files ?? [];
      const pairing = pairUploadedFiles(files);
      const imported = [];

      for (const pair of pairing.pairs) {
        const transcript = await fs.promises.readFile(pair.doc.path, "utf8");
        const storedVideoName = safeStoredFilename(pair.video.originalname);
        await fs.promises.rename(pair.video.path, path.join(videoDir, storedVideoName));
        await safeUnlink(pair.doc.path);

        const title = path.parse(pair.video.originalname).name;
        const video = insertVideo(db, {
          slug: uniqueSlug(title),
          title,
          videoFilename: storedVideoName,
          originalVideoName: pair.video.originalname,
          transcriptFilename: pair.doc.originalname,
          transcript
        });

        const analysis = await analyzeTranscriptWithLLM(transcript, env);
        imported.push(updateVideoAnalysis(db, video.id, analysis));
      }

      await Promise.all(
        [
          ...pairing.unmatchedVideos,
          ...pairing.unmatchedDocs,
          ...pairing.rejectedFiles
        ].map((file) => safeUnlink(file.path))
      );

      res.json({
        imported,
        unmatchedVideos: pairing.unmatchedVideos.map((file) => file.originalname),
        unmatchedDocs: pairing.unmatchedDocs.map((file) => file.originalname),
        rejectedFiles: pairing.rejectedFiles.map((file) => file.originalname)
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/videos", (_req, res) => {
    res.json({ videos: listVideos(db) });
  });

  app.get("/api/videos/:id", (req, res) => {
    const video = getVideo(db, Number(req.params.id));
    if (!video) return res.status(404).json({ error: "未找到视频" });
    return res.json({ video });
  });

  app.post("/api/videos/:id/analyze", async (req, res, next) => {
    try {
      const video = getVideo(db, Number(req.params.id));
      if (!video) return res.status(404).json({ error: "未找到视频" });
      const analysis = await analyzeTranscriptWithLLM(video.transcript, env);
      return res.json({ video: updateVideoAnalysis(db, video.id, analysis) });
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/plans", async (req, res, next) => {
    try {
      const goal = req.body?.goal ?? "shape";
      const level = req.body?.level ?? "beginner";
      const plan = await generateWeeklyPlanWithLLM(listVideos(db), { goal, level }, env);
      const saved = insertPlan(db, plan.goal, plan.level, plan);
      res.status(201).json(saved);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/plans/:id", (req, res) => {
    const plan = getPlan(db, Number(req.params.id));
    if (!plan) return res.status(404).json({ error: "未找到训练计划" });
    return res.json(plan);
  });

  app.post("/api/tts/set-audio", async (req, res, next) => {
    try {
      const video = getVideo(db, Number(req.body?.videoId));
      if (!video) return res.status(404).json({ error: "未找到视频" });
      if (video.analysisStatus !== "ready" || !video.analysis) {
        return res.status(409).json({ error: "视频动作分析未完成，不能生成语音跟练" });
      }

      const reps = normalizeReps(req.body?.reps);
      const setIndex = Math.max(1, Math.round(Number(req.body?.setIndex) || 1));
      const model = env.TTS_MODEL || "MiMo-V2.5-TTS";
      const voice = env.TTS_VOICE || "alloy";
      const format = env.TTS_FORMAT || "mp3";
      const script = buildSetTrainingScript(video, reps, setIndex);
      const cacheKey = buildAudioCacheKey({ videoId: video.id, reps, setIndex, model, voice, format, script });
      const cached = getAudioClipByCacheKey(db, cacheKey);
      if (cached && fs.existsSync(path.join(audioDir, cached.audioFilename))) {
        return res.json({ audioUrl: cached.audioUrl, script: cached.script, cached: true });
      }

      const generated = await createSetAudioFile({ video, reps, setIndex, env, uploadRoot });
      const clip = insertAudioClip(db, {
        videoId: video.id,
        reps: generated.reps,
        setIndex: generated.setIndex,
        script: generated.script,
        model: generated.model,
        voice: generated.voice,
        format: generated.format,
        cacheKey: generated.cacheKey,
        audioFilename: generated.audioFilename
      });

      return res.status(201).json({ audioUrl: clip.audioUrl, script: clip.script, cached: false });
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/workouts", (req, res) => {
    const session = createWorkoutSession(db, {
      planId: req.body?.planId ? Number(req.body.planId) : null,
      dayIndex: Number.isFinite(Number(req.body?.dayIndex)) ? Number(req.body.dayIndex) : null
    });
    return res.status(201).json({ session });
  });

  app.post("/api/workouts/:id/complete", (req, res) => {
    const session = completeWorkoutSession(db, Number(req.params.id), req.body?.completedDate);
    if (!session) return res.status(404).json({ error: "未找到训练记录" });
    return res.json({ session, stats: getProfileStats(db) });
  });

  app.get("/api/profile/stats", (_req, res) => {
    return res.json(getProfileStats(db));
  });

  app.use((error, _req, res, _next) => {
    console.error(error);
    res.status(500).json({ error: error instanceof Error ? error.message : "服务器错误" });
  });

  return app;
}
