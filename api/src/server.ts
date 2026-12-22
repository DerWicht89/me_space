import express from "express";
import cors from "cors";
import { openDb } from "./db/db.js";
import { authRouter } from "./routes/auth.js";
import { catalogRouter } from "./routes/catalog.js";
import { bookingsRouter } from "./routes/bookings.js";
import { socialRouter } from "./routes/social.js";
import { membershipsRouter } from "./routes/memberships.js";
import { partnerRouter } from "./routes/partner.js";

export function createApp() {
  const db = openDb();
  const app = express();
  // CORS: Web-Client (z. B. Expo Web auf :8081) darf die API aufrufen.
  const corsOrigin = process.env.CONSCIOUS_CORS_ORIGIN;
  app.use(cors(corsOrigin ? { origin: corsOrigin.split(",") } : {}));
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", app: "conscious-api", time: new Date().toISOString() });
  });

  app.use("/api/auth", authRouter(db));
  app.use("/api", catalogRouter(db));
  app.use("/api", bookingsRouter(db));
  app.use("/api", socialRouter(db));
  app.use("/api/memberships", membershipsRouter(db));
  app.use("/api/partner", partnerRouter(db));

  app.use((_req, res) => {
    res.status(404).json({ error: "Endpunkt nicht gefunden." });
  });

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: "Interner Serverfehler." });
  });

  return { app, db };
}

const isMain = process.argv[1]?.replace(/\\/g, "/").endsWith("server.ts") ||
  process.argv[1]?.replace(/\\/g, "/").endsWith("server.js");

if (isMain) {
  const port = Number(process.env.PORT ?? 4000);
  const { app } = createApp();
  app.listen(port, () => {
    console.log(`Conscious API laeuft auf http://localhost:${port}`);
  });
}
