import React, { useEffect } from "react";
import { useStore } from "../store";

const statusStyles: Record<string, string> = {
  connected: "#22c55e",
  connecting: "#facc15",
  disconnected: "#ef4444",
};

export function StatusOverview(): React.ReactElement {
  const { status, refreshAll, lastError } = useStore((state) => ({
    status: state.status,
    refreshAll: state.refreshAll,
    lastError: state.lastError,
  }));

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  return (
    <section style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
      <StatusCard label="Pipeline" state={status.pipeline} />
      <StatusCard label="Coach Service" state={status.service} />
      <div style={{ padding: "1rem", borderRadius: "0.75rem", border: "1px solid #e5e7eb", background: "#f9fafb" }}>
        <h3
          style={{
            margin: 0,
            fontSize: "0.9rem",
            color: "#6b7280",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
          }}
        >
          Last Updated
        </h3>
        <p style={{ margin: "0.4rem 0 0", fontWeight: 600 }}>
          {status.lastUpdated ? new Date(status.lastUpdated).toLocaleTimeString() : "Never"}
        </p>
        {lastError ? <p style={{ color: "#ef4444", marginTop: "0.5rem" }}>⚠ {lastError}</p> : null}
      </div>
    </section>
  );
}

interface StatusCardProps {
  label: string;
  state: "connected" | "connecting" | "disconnected";
}

function StatusCard({ label, state }: StatusCardProps): React.ReactElement {
  return (
    <div style={{ padding: "1rem", borderRadius: "0.75rem", border: "1px solid #e5e7eb", background: "#ffffff" }}>
      <h3
        style={{
          margin: 0,
          fontSize: "0.9rem",
          color: "#6b7280",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
        }}
      >
        {label}
      </h3>
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginTop: "0.6rem" }}>
        <span
          style={{
            display: "inline-block",
            width: "0.75rem",
            height: "0.75rem",
            borderRadius: "9999px",
            backgroundColor: statusStyles[state],
          }}
        />
        <span style={{ fontWeight: 600, fontSize: "1.1rem" }}>{state}</span>
      </div>
    </div>
  );
}
