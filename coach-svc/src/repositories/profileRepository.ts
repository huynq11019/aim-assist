import { db } from "../db.js";
import { Profile } from "../types.js";

const insertProfileStmt = db.prepare(`
INSERT INTO profiles (id, name, game, dpi, hipfire, ads, dead_zone_px, on_target_epsilon_px, hold_millis, detection_score_threshold, detection_iou_threshold, created_at, updated_at)
VALUES (@id, @name, @game, @dpi, @hipfire, @ads, @deadZonePx, @onTargetEpsilonPx, @holdMillis, @detectionScoreThreshold, @detectionIouThreshold, @createdAt, @updatedAt)
ON CONFLICT(id) DO UPDATE SET
  name=excluded.name,
  game=excluded.game,
  dpi=excluded.dpi,
  hipfire=excluded.hipfire,
  ads=excluded.ads,
  dead_zone_px=excluded.dead_zone_px,
  on_target_epsilon_px=excluded.on_target_epsilon_px,
  hold_millis=excluded.hold_millis,
  detection_score_threshold=excluded.detection_score_threshold,
  detection_iou_threshold=excluded.detection_iou_threshold,
  created_at=excluded.created_at,
  updated_at=excluded.updated_at
`);

const selectProfileStmt = db.prepare("SELECT * FROM profiles WHERE id = ?");
const listProfilesStmt = db.prepare("SELECT * FROM profiles ORDER BY updated_at DESC");
const deleteProfileStmt = db.prepare("DELETE FROM profiles WHERE id = ?");

interface ProfileRow {
  id: string;
  name: string;
  game: string;
  dpi: number;
  hipfire: number;
  ads: number | null;
  dead_zone_px: number;
  on_target_epsilon_px: number;
  hold_millis: number;
  detection_score_threshold: number;
  detection_iou_threshold: number;
  created_at: string;
  updated_at: string;
}

function mapRowToProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    name: row.name,
    game: row.game,
    sensitivity: {
      dpi: row.dpi,
      hipfire: row.hipfire,
      ads: row.ads ?? undefined,
    },
    deadZonePx: row.dead_zone_px,
    onTargetEpsilonPx: row.on_target_epsilon_px,
    holdMillis: row.hold_millis,
    detectionScoreThreshold: row.detection_score_threshold,
    detectionIouThreshold: row.detection_iou_threshold,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function upsertProfile(profile: Profile): void {
  insertProfileStmt.run({
    id: profile.id,
    name: profile.name,
    game: profile.game,
    dpi: profile.sensitivity.dpi,
    hipfire: profile.sensitivity.hipfire,
    ads: profile.sensitivity.ads ?? null,
    deadZonePx: profile.deadZonePx,
    onTargetEpsilonPx: profile.onTargetEpsilonPx,
    holdMillis: profile.holdMillis,
    detectionScoreThreshold: profile.detectionScoreThreshold,
    detectionIouThreshold: profile.detectionIouThreshold,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  });
}

export function findProfile(id: string): Profile | undefined {
  const row = selectProfileStmt.get(id) as ProfileRow | undefined;
  return row ? mapRowToProfile(row) : undefined;
}

export function listProfiles(): Profile[] {
  const rows = listProfilesStmt.all() as ProfileRow[];
  return rows.map(mapRowToProfile);
}

export function removeProfile(id: string): boolean {
  const result = deleteProfileStmt.run(id);
  return result.changes > 0;
}
