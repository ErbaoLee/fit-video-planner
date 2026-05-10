// @vitest-environment node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { insertVideo, updateVideoAnalysis } from "./db.js";

let apps = [];

function makeApp(env = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fit-api-"));
  const app = createApp({
    dbPath: path.join(root, "data", "test.sqlite"),
    uploadRoot: path.join(root, "uploads"),
    env
  });
  apps.push({ app, root });
  return app;
}

afterEach(() => {
  for (const item of apps) {
    item.app.locals.db.close();
    fs.rmSync(item.root, { recursive: true, force: true });
  }
  apps = [];
});

describe("API", () => {
  it("imports paired files and records failed analysis when LLM config is missing", async () => {
    const app = makeApp();
    const response = await request(app)
      .post("/api/import")
      .attach("files", Buffer.from("not a real video"), "pushup.mp4")
      .attach("files", Buffer.from("# 俯卧撑\n收紧核心，屈肘下降，推起。"), "pushup.md")
      .expect(200);

    expect(response.body.imported).toHaveLength(1);
    expect(response.body.imported[0].analysisStatus).toBe("failed");

    const videos = await request(app).get("/api/videos").expect(200);
    expect(videos.body.videos).toHaveLength(1);
  });

  it("creates a seven-day plan", async () => {
    const app = makeApp();
    const response = await request(app)
      .post("/api/plans")
      .send({ goal: "shape", level: "beginner" })
      .expect(201);

    expect(response.body.plan.days).toHaveLength(7);
  });

  it("generates and caches set audio for ready videos", async () => {
    const originalFetch = global.fetch;
    global.fetch = vi.fn(async () => new Response(Buffer.from("audio"), { status: 200, headers: { "content-type": "audio/mpeg" } }));
    const app = makeApp({
      TTS_API_KEY: "test-key",
      TTS_MODEL: "MiMo-V2.5-TTS",
      TTS_BASE_URL: "https://example.test/v1"
    });
    const db = app.locals.db;
    const video = insertVideo(db, {
      slug: "pulldown-test",
      title: "高位下拉",
      videoFilename: "pulldown.mp4",
      originalVideoName: "pulldown.mp4",
      transcriptFilename: "pulldown.md",
      transcript: "高位下拉动作说明"
    });
    updateVideoAnalysis(db, video.id, {
      status: "ready",
      error: null,
      analysis: {
        name: "高位下拉",
        primaryMuscles: ["lats"],
        secondaryMuscles: ["biceps"],
        intensity: "medium",
        steps: ["挺胸坐稳", "肩胛下沉后向下拉"],
        notes: ["不要耸肩"],
        equipment: ["绳索器械"],
        level: "beginner"
      }
    });

    try {
      const first = await request(app).post("/api/tts/set-audio").send({ videoId: video.id, reps: 4 }).expect(201);
      expect(first.body.audioUrl).toContain("/uploads/audio/");
      expect(first.body.script).toContain("1，2，3，4");
      expect(first.body.cached).toBe(false);

      const second = await request(app).post("/api/tts/set-audio").send({ videoId: video.id, reps: 4 }).expect(200);
      expect(second.body.cached).toBe(true);
      expect(global.fetch).toHaveBeenCalledTimes(1);
    } finally {
      global.fetch = originalFetch;
    }
  });

  it("rejects set audio when video analysis is not ready", async () => {
    const app = makeApp({ TTS_API_KEY: "test-key", TTS_MODEL: "MiMo-V2.5-TTS" });
    const db = app.locals.db;
    const video = insertVideo(db, {
      slug: "pending-test",
      title: "待分析",
      videoFilename: "pending.mp4",
      originalVideoName: "pending.mp4",
      transcriptFilename: "pending.md",
      transcript: "动作说明"
    });

    await request(app).post("/api/tts/set-audio").send({ videoId: video.id, reps: 8 }).expect(409);
  });

  it("counts trained days by distinct completion dates", async () => {
    const app = makeApp();
    const first = await request(app).post("/api/workouts").send({ dayIndex: 0 }).expect(201);
    const second = await request(app).post("/api/workouts").send({ dayIndex: 0 }).expect(201);

    await request(app).post(`/api/workouts/${first.body.session.id}/complete`).send({ completedDate: "2026-05-10" }).expect(200);
    await request(app).post(`/api/workouts/${second.body.session.id}/complete`).send({ completedDate: "2026-05-10" }).expect(200);

    const stats = await request(app).get("/api/profile/stats").expect(200);
    expect(stats.body.trainedDays).toBe(1);
    expect(stats.body.totalSessions).toBe(2);
  });
});
