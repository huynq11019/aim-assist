import React, { useState } from "react";
import { useStore } from "../store";

export function DrillConfigurator(): React.ReactElement {
  const { drillPresets } = useStore((state) => ({ drillPresets: state.drillPresets }));
  const [selectedId, setSelectedId] = useState(drillPresets[0]?.drillId ?? "");
  const [customDuration, setCustomDuration] = useState<number | "">("");

  const selectedPreset = drillPresets.find((preset) => preset.drillId === selectedId);

  const handleStart = () => {
    const duration = customDuration === "" ? selectedPreset?.durationSeconds ?? 60 : Number(customDuration);
    console.log(`Launching drill ${selectedId} for ${duration} seconds`);
    alert(`Simulated drill launch: ${selectedId} (${duration}s)`);
  };

  return (
    <section
      style={{ border: "1px solid #e5e7eb", borderRadius: "0.75rem", padding: "1rem", display: "grid", gap: "0.75rem" }}
    >
      <h2 style={{ margin: 0 }}>Drill Configurator</h2>
      <p style={{ margin: 0, color: "#6b7280" }}>Pick a preset to practice off-game aim scenarios.</p>
      <select
        value={selectedId}
        onChange={(event) => setSelectedId(event.target.value)}
        style={{ padding: "0.4rem 0.6rem", borderRadius: "0.5rem", border: "1px solid #d1d5db", maxWidth: "240px" }}
      >
        {drillPresets.map((preset) => (
          <option key={preset.drillId} value={preset.drillId}>
            {preset.name} · {preset.targetSpeed}
          </option>
        ))}
      </select>
      <label style={{ display: "flex", flexDirection: "column", gap: "0.35rem", maxWidth: "200px" }}>
        <span style={{ color: "#374151" }}>Custom Duration (seconds)</span>
        <input
          type="number"
          min={15}
          value={customDuration}
          onChange={(event) => setCustomDuration(event.target.value === "" ? "" : Number(event.target.value))}
          style={{ padding: "0.4rem 0.6rem", borderRadius: "0.5rem", border: "1px solid #d1d5db" }}
        />
      </label>
      {selectedPreset ? (
        <ul style={{ margin: 0, paddingLeft: "1.2rem", color: "#374151", lineHeight: 1.6 }}>
          <li>Target Speed: {selectedPreset.targetSpeed}</li>
          <li>Default Duration: {selectedPreset.durationSeconds}s</li>
          <li>Drill ID: {selectedPreset.drillId}</li>
        </ul>
      ) : null}
      <button
        type="button"
        onClick={handleStart}
        style={{
          justifySelf: "flex-start",
          padding: "0.5rem 1rem",
          borderRadius: "9999px",
          border: "none",
          background: "#22c55e",
          color: "white",
          fontWeight: 600,
          cursor: "pointer",
        }}
      >
        Launch Drill (Simulated)
      </button>
    </section>
  );
}
