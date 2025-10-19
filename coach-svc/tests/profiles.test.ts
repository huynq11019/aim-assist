import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { profileSchema } from "../src/types.js";

let profileRepository: typeof import("../src/repositories/profileRepository.js");

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aim-coach-profile-"));
  process.env.AIM_DATA_DIR = dir;
  profileRepository = await import("../src/repositories/profileRepository.js");
});

describe("profileRepository", () => {
  it("stores and retrieves profiles", () => {
    const profile = profileSchema.parse({
      id: "test",
      name: "Test Profile",
      game: "AimLab",
      sensitivity: { dpi: 800, hipfire: 1.0, ads: 0.8 },
      deadZonePx: 10,
      onTargetEpsilonPx: 5,
      holdMillis: 120,
      detectionScoreThreshold: 0.33,
      detectionIouThreshold: 0.47,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    profileRepository.upsertProfile(profile);
    const retrieved = profileRepository.findProfile("test");
    expect(retrieved).toBeDefined();
    expect(retrieved?.sensitivity.dpi).toBe(800);
    expect(retrieved?.detectionScoreThreshold).toBeCloseTo(0.33);
    expect(retrieved?.detectionIouThreshold).toBeCloseTo(0.47);

    const profiles = profileRepository.listProfiles();
    expect(profiles).toHaveLength(1);
    expect(profiles[0].id).toBe("test");

    expect(profileRepository.removeProfile("test")).toBe(true);
    expect(profileRepository.findProfile("test")).toBeUndefined();
  });
});


