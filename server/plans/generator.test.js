// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { generateWeeklyPlan, generateWeeklyPlanWithLLM } from "./generator.js";

function video(id, name, primaryMuscles, intensity = "medium", level = "beginner", secondaryMuscles = []) {
  return {
    id,
    title: name,
    analysisStatus: "ready",
    analysis: {
      name,
      primaryMuscles,
      secondaryMuscles,
      intensity,
      steps: ["准备", "训练", "还原"],
      notes: [],
      equipment: ["自重"],
      level
    }
  };
}

describe("generateWeeklyPlan", () => {
  it("creates seven days with recovery days included", () => {
    const plan = generateWeeklyPlan([video(1, "深蹲", ["quads"], "medium")], {
      goal: "shape",
      level: "beginner"
    });

    expect(plan.days).toHaveLength(7);
    expect(plan.days.some((day) => day.type === "recovery")).toBe(true);
    expect(plan.days.every((day) => day.missingSlots === 0)).toBe(true);
    expect(plan.days.filter((day) => day.type === "training").every((day) => day.videos.length > 0)).toBe(true);
  });

  it("does not invent videos or muscles when the library has no ready analysis", () => {
    const plan = generateWeeklyPlan(
      [{ id: 1, title: "待分析", analysisStatus: "failed", analysis: null }],
      { goal: "hypertrophy", level: "advanced" }
    );

    expect(plan.days.flatMap((day) => day.videos)).toHaveLength(0);
    expect(plan.days.every((day) => day.targetMuscles.length === 0)).toBe(true);
    expect(plan.days.every((day) => day.type === "recovery")).toBe(true);
  });

  it("can repeat a real library video across multiple training days", () => {
    const plan = generateWeeklyPlan([video(1, "卧推", ["chest"], "high")], {
      goal: "hypertrophy",
      level: "beginner"
    });

    const scheduledIds = plan.days.flatMap((day) => day.videos.map((item) => item.id));
    expect(scheduledIds.filter((id) => id === 1).length).toBeGreaterThan(1);
    expect(plan.days.filter((day) => day.videos.length > 0).every((day) => day.targetMuscles.includes("chest"))).toBe(true);
  });
});

describe("generateWeeklyPlanWithLLM", () => {
  it("uses LLM-selected video ids but derives muscles from the selected actions", async () => {
    const originalFetch = global.fetch;
    global.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                days: [
                  { dayIndex: 0, type: "training", theme: "胸背组合", videoIds: [1, 2] },
                  { dayIndex: 1, type: "training", theme: "胸部复训", videoIds: [1] },
                  { dayIndex: 2, type: "recovery", theme: "主动恢复", videoIds: [] },
                  { dayIndex: 3, type: "recovery", theme: "主动恢复", videoIds: [] },
                  { dayIndex: 4, type: "recovery", theme: "主动恢复", videoIds: [] },
                  { dayIndex: 5, type: "recovery", theme: "主动恢复", videoIds: [] },
                  { dayIndex: 6, type: "recovery", theme: "主动恢复", videoIds: [] }
                ]
              })
            }
          }
        ]
      })
    }));

    try {
      const plan = await generateWeeklyPlanWithLLM(
        [
          video(1, "卧推", ["chest"], "high", "beginner", ["triceps"]),
          video(2, "划船", ["lats"], "medium", "beginner", ["biceps"])
        ],
        { goal: "hypertrophy", level: "beginner" },
        { OPENAI_API_KEY: "test", OPENAI_MODEL: "model", OPENAI_BASE_URL: "https://example.test/v1" }
      );

      expect(plan.planSource).toBe("llm");
      expect(plan.days[0].videos.map((item) => item.id)).toEqual([1, 2]);
      expect(plan.days[0].targetMuscles).toEqual(["chest", "triceps", "lats", "biceps"]);
      expect(plan.days[1].videos.map((item) => item.id)).toEqual([1]);
      expect(plan.days[1].targetMuscles).toEqual(["chest", "triceps"]);
      expect(plan.days[2].targetMuscles).toEqual([]);
      expect(plan.days.every((day) => day.missingSlots === 0)).toBe(true);
      expect(plan.days.filter((day) => day.type === "training").every((day) => day.videos.length > 0)).toBe(true);
    } finally {
      global.fetch = originalFetch;
    }
  });
});
