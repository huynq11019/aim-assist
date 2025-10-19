import React from "react";
import { useStore } from "../store";

export function CalibrationWizard(): React.ReactElement {
  const { calibration, advanceCalibration, resetCalibration } = useStore((state) => ({
    calibration: state.calibration,
    advanceCalibration: state.advanceCalibration,
    resetCalibration: state.resetCalibration,
  }));

  return (
    <section style={{ border: "1px solid #e5e7eb", borderRadius: "0.75rem", padding: "1rem", display: "grid", gap: "0.75rem" }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <h2 style={{ margin: 0 }}>Calibration</h2>
        <span style={{ fontSize: "0.9rem", color: "#6b7280" }}>
          Step {calibration.step} of {calibration.total}
        </span>
      </header>

      <p style={{ margin: 0, lineHeight: 1.5 }}>{calibration.instruction}</p>

      <div style={{ height: "8px", borderRadius: "9999px", background: "#e5e7eb" }}>
        <div
          style={{
            height: "100%",
            width: `${(calibration.step / calibration.total) * 100}%`,
            background: calibration.completed ? "#22c55e" : "#2563eb",
            borderRadius: "9999px",
            transition: "width 0.3s ease",
          }}
        />
      </div>

      <div style={{ display: "flex", gap: "0.75rem" }}>
        <button
          type="button"
          onClick={() => void advanceCalibration()}
          disabled={calibration.completed}
          style={buttonStyle(calibration.completed ? "#9ca3af" : "#2563eb")}
        >
          {calibration.completed ? "Completed" : "Next Step"}
        </button>
        <button type="button" onClick={() => resetCalibration()} style={buttonStyle("#6b7280")}>
          Reset
        </button>
      </div>
    </section>
  );
}

function buttonStyle(color: string): React.CSSProperties {
  return {
    padding: "0.5rem 1rem",
    borderRadius: "9999px",
    border: "none",
    background: color,
    color: "white",
    fontWeight: 600,
    cursor: "pointer",
    opacity: color === "#9ca3af" ? 0.6 : 1,
  };
}
