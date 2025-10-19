import { create } from "zustand";
import type { ServiceProfile, SessionAggregate, TelemetryEvent } from "./api";
import { fetchProfiles, fetchSessions, fetchTelemetry, saveProfile } from "./api";

type ConnectionState = "disconnected" | "connecting" | "connected";

interface RuntimeStatus {
  pipeline: ConnectionState;
  service: ConnectionState;
  lastUpdated?: string;
}

interface CalibrationStep {
  step: number;
  total: number;
  instruction: string;
  completed: boolean;
}

interface DrillPreset {
  name: string;
  drillId: string;
  durationSeconds: number;
  targetSpeed: string;
}

interface CoachStore {
  status: RuntimeStatus;
  profiles: ServiceProfile[];
  sessions: SessionAggregate[];
  telemetry: TelemetryEvent[];
  drillPresets: DrillPreset[];
  calibration: CalibrationStep;
  selectedProfileId?: string;
  lastError?: string;
  setConnectionStatus: (partial: Partial<RuntimeStatus>) => void;
  refreshAll: () => Promise<void>;
  loadProfiles: () => Promise<void>;
  loadTelemetry: () => Promise<void>;
  loadSessions: () => Promise<void>;
  selectProfile: (id: string) => void;
  advanceCalibration: () => void;
  resetCalibration: () => void;
  saveProfile: (profile: ServiceProfile) => Promise<void>;
}

const defaultCalibration: CalibrationStep = {
  step: 1,
  total: 3,
  instruction: "Measure your physical DPI and confirm in the settings panel.",
  completed: false,
};

const drillPresets: DrillPreset[] = [
  { name: "Dot Grid", drillId: "dot-grid", durationSeconds: 45, targetSpeed: "static" },
  { name: "Tracking Rail", drillId: "tracking-rail", durationSeconds: 60, targetSpeed: "slow" },
  { name: "Peek Pop", drillId: "peek-pop", durationSeconds: 75, targetSpeed: "burst" },
];

export const useStore = create<CoachStore>((set, get) => ({
  status: {
    pipeline: "disconnected",
    service: "connecting",
  },
  profiles: [],
  sessions: [],
  telemetry: [],
  drillPresets,
  calibration: defaultCalibration,
  selectedProfileId: undefined,
  lastError: undefined,
  setConnectionStatus: (partial) =>
    set((state) => ({
      status: { ...state.status, ...partial, lastUpdated: new Date().toISOString() },
      lastError: undefined,
    })),
  refreshAll: async () => {
    await Promise.all([get().loadProfiles(), get().loadTelemetry(), get().loadSessions()]);
  },
  loadProfiles: async () => {
    try {
      const profiles = await fetchProfiles();
      set({ profiles, status: { ...get().status, service: "connected" } });
      if (!get().selectedProfileId && profiles.length > 0) {
        set({ selectedProfileId: profiles[0].id });
      }
    } catch (error: any) {
      set({
        lastError: error?.message ?? "Failed to load profiles",
        status: { ...get().status, service: "disconnected" },
      });
    }
  },
  loadTelemetry: async () => {
    try {
      const telemetry = await fetchTelemetry();
      set({ telemetry });
    } catch (error: any) {
      set({ lastError: error?.message ?? "Failed to load telemetry" });
    }
  },
  loadSessions: async () => {
    try {
      const sessions = await fetchSessions();
      set({ sessions });
    } catch (error: any) {
      set({ lastError: error?.message ?? "Failed to load sessions" });
    }
  },
  selectProfile: (id) => set({ selectedProfileId: id }),
  advanceCalibration: () =>
    set((state) => {
      const nextStep = state.calibration.step + 1;
      if (nextStep > state.calibration.total) {
        return {
          calibration: {
            ...state.calibration,
            step: state.calibration.total,
            instruction: "Calibration complete. Save your profile to persist settings.",
            completed: true,
          },
        };
      }

      const instructions = [
        "Measure your physical DPI and confirm in the settings panel.",
        "Perform the dot grid drill to capture baseline jitter.",
        "Run the flick drill to calibrate dead-zone and epsilon values.",
      ];

      return {
        calibration: {
          step: nextStep,
          total: state.calibration.total,
          instruction: instructions[nextStep - 1] ?? instructions[instructions.length - 1],
          completed: false,
        },
      };
    }),
  resetCalibration: () => set({ calibration: defaultCalibration }),
  saveProfile: async (profile) => {
    try {
      await saveProfile(profile);
      await get().loadProfiles();
    } catch (error: any) {
      set({ lastError: error?.message ?? "Failed to save profile" });
    }
  },
}));
