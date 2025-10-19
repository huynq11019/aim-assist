import React from "react";
import { fetchSessionReport } from "../api";
import { useStore } from "../store";

export function TelemetryDashboard(): React.ReactElement {
  const { telemetry, sessions, loadTelemetry, loadSessions } = useStore((state) => ({
    telemetry: state.telemetry,
    sessions: state.sessions,
    loadTelemetry: state.loadTelemetry,
    loadSessions: state.loadSessions,
  }));

  const refresh = () => {
    void loadTelemetry();
    void loadSessions();
  };

  const downloadSession = async (sessionId: string) => {
    const blob = await fetchSessionReport(sessionId);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `aim-session-${sessionId}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section style={{ border: "1px solid #e5e7eb", borderRadius: "0.75rem", padding: "1rem", display: "grid", gap: "0.75rem" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 style={{ margin: 0 }}>Telemetry</h2>
        <button type="button" onClick={refresh} style={refreshButtonStyle}>
          Refresh
        </button>
      </header>

      <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        {sessions.map((session) => (
          <div key={session.sessionId} style={cardStyle}>
            <h3 style={cardTitleStyle}>Session {session.sessionId}</h3>
            {session.aggregate ? (
              <dl style={metricListStyle}>
                <div>
                  <dt>Frames</dt>
                  <dd>{session.aggregate.frames}</dd>
                </div>
                <div>
                  <dt>Avg FPS</dt>
                  <dd>{session.aggregate.avgFps.toFixed(1)}</dd>
                </div>
                <div>
                  <dt>On-target</dt>
                  <dd>{Math.round(session.aggregate.meanOnTargetRate * 100)}%</dd>
                </div>
                <div>
                  <dt>Hints</dt>
                  <dd>{session.aggregate.totalHintsSpoken}</dd>
                </div>
              </dl>
            ) : (
              <p style={{ color: "#6b7280" }}>No aggregate data yet.</p>
            )}
            <button type="button" onClick={() => void downloadSession(session.sessionId)} style={downloadButtonStyle}>
              Export CSV
            </button>
          </div>
        ))}
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={tableStyle}>
          <thead>
            <tr>
              <th>Time</th>
              <th>FPS</th>
              <th>Capture</th>
              <th>Inference</th>
              <th>Tracking</th>
              <th>Overlay</th>
              <th>On-target</th>
              <th>Hints</th>
            </tr>
          </thead>
          <tbody>
            {telemetry.map((event) => (
              <tr key={`${event.sessionId}-${event.timestamp}`}>
                <td>{new Date(event.timestamp).toLocaleTimeString()}</td>
                <td>{event.metrics.fps.toFixed(0)}</td>
                <td>{event.metrics.latencyCaptureMs.toFixed(2)} ms</td>
                <td>{event.metrics.latencyInferenceMs.toFixed(2)} ms</td>
                <td>{event.metrics.latencyTrackingMs.toFixed(2)} ms</td>
                <td>{event.metrics.latencyOverlayMs.toFixed(2)} ms</td>
                <td>{Math.round(event.metrics.onTargetRate * 100)}%</td>
                <td>{event.metrics.hintsSpoken}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const cardStyle: React.CSSProperties = {
  border: "1px solid #e5e7eb",
  borderRadius: "0.75rem",
  padding: "0.75rem",
  display: "grid",
  gap: "0.5rem",
  background: "#ffffff",
};

const cardTitleStyle: React.CSSProperties = {
  margin: 0,
  fontSize: "1rem",
  color: "#111827",
};

const metricListStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "0.5rem",
  margin: 0,
};

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  fontSize: "0.9rem",
};

const refreshButtonStyle: React.CSSProperties = {
  padding: "0.45rem 0.9rem",
  borderRadius: "9999px",
  border: "1px solid #d1d5db",
  background: "#f9fafb",
  cursor: "pointer",
  fontWeight: 600,
};

const downloadButtonStyle: React.CSSProperties = {
  justifySelf: "flex-start",
  padding: "0.4rem 0.8rem",
  borderRadius: "9999px",
  border: "none",
  background: "#1d4ed8",
  color: "white",
  fontWeight: 600,
  cursor: "pointer",
};
