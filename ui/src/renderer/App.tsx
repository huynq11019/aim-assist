import React, { useEffect } from "react";
import { MemoryRouter as Router, NavLink, Route, Routes } from "react-router-dom";
import { StatusOverview } from "./components/StatusOverview";
import { ProfilesPanel } from "./components/ProfilesPanel";
import { CalibrationWizard } from "./components/CalibrationWizard";
import { DrillConfigurator } from "./components/DrillConfigurator";
import { TelemetryDashboard } from "./components/TelemetryDashboard";
import { useStore } from "./store";

export function App(): React.ReactElement {
  const refreshAll = useStore((state) => state.refreshAll);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  return (
    <Router>
      <div style={{ fontFamily: "system-ui, sans-serif", color: "#111827", height: "100vh", display: "flex", flexDirection: "column" }}>
        <header
          style={{
            padding: "1.5rem 2rem 1rem",
            borderBottom: "1px solid #e5e7eb",
            background: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: "1.5rem" }}>Aim Assist Coach</h1>
            <p style={{ margin: "0.2rem 0 0", color: "#6b7280" }}>Realtime overlay, coaching, and analytics companion</p>
          </div>
          <nav style={{ display: "flex", gap: "1rem" }}>
            <NavLink to="/" style={navLinkStyle}>
              Dashboard
            </NavLink>
            <NavLink to="/calibration" style={navLinkStyle}>
              Calibration
            </NavLink>
            <NavLink to="/telemetry" style={navLinkStyle}>
              Telemetry
            </NavLink>
          </nav>
        </header>

        <main style={{ flex: 1, overflowY: "auto", padding: "2rem", background: "#f3f4f6" }}>
          <Routes>
            <Route
              path="/"
              element={
                <div style={{ display: "grid", gap: "1.5rem" }}>
                  <StatusOverview />
                  <ProfilesPanel />
                  <DrillConfigurator />
                </div>
              }
            />
            <Route
              path="/calibration"
              element={
                <div style={{ display: "grid", gap: "1.5rem" }}>
                  <StatusOverview />
                  <CalibrationWizard />
                </div>
              }
            />
            <Route
              path="/telemetry"
              element={
                <div style={{ display: "grid", gap: "1.5rem" }}>
                  <StatusOverview />
                  <TelemetryDashboard />
                </div>
              }
            />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

const navLinkStyle = ({ isActive }: { isActive: boolean }): React.CSSProperties => ({
  padding: "0.5rem 1rem",
  borderRadius: "9999px",
  textDecoration: "none",
  color: isActive ? "#ffffff" : "#1f2937",
  background: isActive ? "#2563eb" : "transparent",
  fontWeight: 600,
});
