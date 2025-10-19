import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const dataDir = process.env.AIM_DATA_DIR ?? path.resolve(process.cwd(), "data");
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, "coach.db");
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("synchronous = NORMAL");

db.exec(`
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  game TEXT NOT NULL,
  dpi REAL NOT NULL,
  hipfire REAL NOT NULL,
  ads REAL,
  dead_zone_px REAL NOT NULL,
  on_target_epsilon_px REAL NOT NULL,
  hold_millis INTEGER NOT NULL,
  detection_score_threshold REAL NOT NULL,
  detection_iou_threshold REAL NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS telemetry_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  fps REAL NOT NULL,
  latency_capture_ms REAL NOT NULL,
  latency_inference_ms REAL NOT NULL,
  latency_tracking_ms REAL NOT NULL,
  latency_overlay_ms REAL NOT NULL,
  on_target_rate REAL NOT NULL,
  arrow_active_time REAL NOT NULL,
  hints_spoken INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS drill_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  drill_id TEXT NOT NULL,
  duration_seconds REAL NOT NULL,
  flick_error REAL NOT NULL,
  tracking_error REAL NOT NULL
);
`);

const profileColumns = db.prepare("PRAGMA table_info(profiles)").all() as { name: string }[];
const profileColumnNames = new Set(profileColumns.map((column) => column.name));
if (!profileColumnNames.has("detection_score_threshold")) {
  db.exec("ALTER TABLE profiles ADD COLUMN detection_score_threshold REAL DEFAULT 0.35");
}
if (!profileColumnNames.has("detection_iou_threshold")) {
  db.exec("ALTER TABLE profiles ADD COLUMN detection_iou_threshold REAL DEFAULT 0.45");
}

export { db };
