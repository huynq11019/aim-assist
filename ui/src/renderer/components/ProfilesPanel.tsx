import React, { useEffect, useMemo, useState } from "react";
import { useStore } from "../store";
import type { ServiceProfile } from "../api";

export function ProfilesPanel(): React.ReactElement {
  const { profiles, selectedProfileId, selectProfile, saveProfile } = useStore((state) => ({
    profiles: state.profiles,
    selectedProfileId: state.selectedProfileId,
    selectProfile: state.selectProfile,
    saveProfile: state.saveProfile,
  }));

  const selected = useMemo(
    () => profiles.find((profile) => profile.id === selectedProfileId) ?? profiles[0],
    [profiles, selectedProfileId],
  );

  const [form, setForm] = useState<ServiceProfile | undefined>(selected);

  useEffect(() => {
    setForm(selected);
    if (selected) {
      selectProfile(selected.id);
    }
  }, [selected, selectProfile]);

  if (!selected || !form) {
    return (
      <section style={{ border: "1px solid #e5e7eb", borderRadius: "0.75rem", padding: "1rem" }}>
        <h2 style={{ marginTop: 0 }}>Profiles</h2>
        <p style={{ color: "#6b7280" }}>No profiles available yet. Create one in the coach service.</p>
      </section>
    );
  }

  const updateField = (path: string, value: string) => {
    setForm((prev) => {
      if (!prev) return prev;
      const updated: ServiceProfile = JSON.parse(JSON.stringify(prev));
      switch (path) {
        case "name":
          updated.name = value;
          break;
        case "game":
          updated.game = value;
          break;
        case "sensitivity.dpi":
          updated.sensitivity.dpi = Number(value);
          break;
        case "sensitivity.hipfire":
          updated.sensitivity.hipfire = Number(value);
          break;
        case "sensitivity.ads":
          updated.sensitivity.ads = value === "" ? undefined : Number(value);
          break;
        case "deadZonePx":
          updated.deadZonePx = Number(value);
          break;
        case "onTargetEpsilonPx":
          updated.onTargetEpsilonPx = Number(value);
          break;
        case "holdMillis":
          updated.holdMillis = Number(value);
          break;
        case "detectionScoreThreshold":
          updated.detectionScoreThreshold = Math.min(Math.max(Number(value), 0), 1);
          break;
        case "detectionIouThreshold":
          updated.detectionIouThreshold = Math.min(Math.max(Number(value), 0), 1);
          break;
        default:
          break;
      }
      updated.updatedAt = new Date().toISOString();
      return updated;
    });
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (form) {
      void saveProfile(form);
    }
  };

  return (
    <section style={{ border: "1px solid #e5e7eb", borderRadius: "0.75rem", padding: "1rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 style={{ margin: 0 }}>Profiles</h2>
        <select
          value={selected.id}
          onChange={(event) => selectProfile(event.target.value)}
          style={{ padding: "0.3rem 0.6rem", borderRadius: "0.5rem", border: "1px solid #d1d5db" }}
        >
          {profiles.map((profile) => (
            <option key={profile.id} value={profile.id}>
              {profile.name}
            </option>
          ))}
        </select>
      </div>

      <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.75rem", marginTop: "1rem" }}>
        <label style={fieldStyle}>
          <span>Name</span>
          <input value={form.name} onChange={(event) => updateField("name", event.target.value)} style={inputStyle} />
        </label>
        <label style={fieldStyle}>
          <span>Game</span>
          <input value={form.game} onChange={(event) => updateField("game", event.target.value)} style={inputStyle} />
        </label>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: "0.75rem" }}>
          <label style={fieldStyle}>
            <span>DPI</span>
            <input
              type="number"
              value={form.sensitivity.dpi}
              onChange={(event) => updateField("sensitivity.dpi", event.target.value)}
              style={inputStyle}
            />
          </label>
          <label style={fieldStyle}>
            <span>Hipfire</span>
            <input
              type="number"
              step="0.01"
              value={form.sensitivity.hipfire}
              onChange={(event) => updateField("sensitivity.hipfire", event.target.value)}
              style={inputStyle}
            />
          </label>
          <label style={fieldStyle}>
            <span>ADS</span>
            <input
              type="number"
              step="0.01"
              value={form.sensitivity.ads ?? ""}
              onChange={(event) => updateField("sensitivity.ads", event.target.value)}
              style={inputStyle}
            />
          </label>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "0.75rem" }}>
          <label style={fieldStyle}>
            <span>Dead Zone (px)</span>
            <input
              type="number"
              value={form.deadZonePx}
              onChange={(event) => updateField("deadZonePx", event.target.value)}
              style={inputStyle}
            />
          </label>
          <label style={fieldStyle}>
            <span>On Target epsilon (px)</span>
            <input
              type="number"
              value={form.onTargetEpsilonPx}
              onChange={(event) => updateField("onTargetEpsilonPx", event.target.value)}
              style={inputStyle}
            />
          </label>
          <label style={fieldStyle}>
            <span>Hold (ms)</span>
            <input
              type="number"
              value={form.holdMillis}
              onChange={(event) => updateField("holdMillis", event.target.value)}
              style={inputStyle}
            />
          </label>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "0.75rem" }}>
          <label style={fieldStyle}>
            <span>Detection score threshold</span>
            <input
              type="number"
              step="0.01"
              min={0}
              max={1}
              value={form.detectionScoreThreshold}
              onChange={(event) => updateField("detectionScoreThreshold", event.target.value)}
              style={inputStyle}
            />
          </label>
          <label style={fieldStyle}>
            <span>Detection IoU threshold</span>
            <input
              type="number"
              step="0.01"
              min={0}
              max={1}
              value={form.detectionIouThreshold}
              onChange={(event) => updateField("detectionIouThreshold", event.target.value)}
              style={inputStyle}
            />
          </label>
        </div>

        <button
          type="submit"
          style={{
            marginTop: "0.5rem",
            justifySelf: "flex-start",
            padding: "0.5rem 1.2rem",
            borderRadius: "9999px",
            border: "none",
            background: "#2563eb",
            color: "white",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Save Profile
        </button>
      </form>
    </section>
  );
}

const fieldStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "0.3rem",
  fontSize: "0.95rem",
  color: "#374151",
};

const inputStyle: React.CSSProperties = {
  padding: "0.4rem 0.6rem",
  borderRadius: "0.5rem",
  border: "1px solid #d1d5db",
  fontSize: "1rem",
};
