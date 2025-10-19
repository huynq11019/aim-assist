import express from "express";
import pino from "pino";

import { profilesRouter } from "./routes/profiles.js";
import { telemetryRouter } from "./routes/telemetry.js";
import { reportsRouter } from "./routes/reports.js";

const logger = pino({
  name: "aim-coach-svc",
  level: process.env.LOG_LEVEL ?? "info",
});

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/profiles", profilesRouter);
app.use("/telemetry", telemetryRouter);
app.use("/reports", reportsRouter);

const port = Number(process.env.PORT ?? 4000);

export function startServer(): void {
  app.listen(port, () => {
    logger.info({ port }, "coach service listening");
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startServer();
}
