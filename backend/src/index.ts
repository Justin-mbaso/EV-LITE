import "./lib/loadEnvironment.js";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { router as aiRouter } from "./routes/ai.js";
import { authRouter } from "./routes/auth/index.js";
import { chargingRouter } from "./routes/charging/index.js";
import { vehiclesRouter } from "./routes/vehicles/index.js";
import { vehicleSpecificationsRouter } from "./routes/vehicleSpecifications.js";
import { vehicleImagesRouter } from "./routes/vehicleImages.js";
import { backfillSavedVehicleImages, vehicleImageCredits, VEHICLE_IMAGE_DIRECTORY } from "./services/vehicleImages/resolver.js";
import { connectToDatabase } from "./lib/db.js";
import {
  GENERATED_VEHICLE_IMAGES_DIRECTORY,
  GENERATED_VEHICLE_IMAGES_ROUTE,
} from "./lib/generatedVehicleImages.js";
import { colors, logger, symbols } from "./lib/logger.js";
import { allowedOrigins, isServerlessRuntime, productionConfigurationError } from "./lib/runtime.js";
import { isDatabaseUnavailableError } from "./lib/httpErrors.js";
import { readVehicleImageAsset } from "./services/vehicleImages/storage.js";

const app = express();

app.use(cors({ origin: (origin, callback) => callback(null, !origin || allowedOrigins().includes(origin)) }));
app.use(express.json());

// Request logging middleware
app.use((req, res, next) => {
  const start = performance.now();
  const method = req.method;
  const path = req.path;
  res.on("finish", () => {
    const ms = performance.now() - start;
    logger.http(method, path, res.statusCode, ms);
  });
  console.log(
    `${symbols.inbox} ${colors.gray("Incoming")}: ${colors.cyan(
      method
    )} ${colors.bold(path)}`
  );
  next();
});

const port = process.env.PORT ? Number(process.env.PORT) : 3000;
const databaseStartupTimeoutMs = 60_000;

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/ready", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const configurationError = productionConfigurationError();
  if (configurationError) { res.status(503).json({ status: "not-ready", configuration: configurationError, database: "unavailable" }); return; }
  try {
    const connection = await connectToDatabase();
    await connection.db!.command({ ping: 1 }, { timeoutMS: 2000 });
    res.json({ status: "ready", database: "ready", ...(process.env.NODE_ENV === "development" ? { databaseName: connection.db?.databaseName, readyState: connection.readyState } : {}) });
  } catch { res.status(503).json({ status: "not-ready", database: "unavailable" }); }
});

app.use((req, res, next) => {
  if (req.path.startsWith("/api/")) res.setHeader("Cache-Control", "no-store");
  const configurationError = productionConfigurationError();
  if (configurationError) { res.status(503).json({ error: "Backend configuration is incomplete", code: configurationError }); return; }
  next();
});

app.use("/api/ai", aiRouter);
app.use("/api/auth", authRouter);
app.use("/api/charging", chargingRouter);
app.use("/api/vehicles", vehiclesRouter);
app.use("/api/vehicle-specifications", vehicleSpecificationsRouter);
app.use("/api/vehicle-images", vehicleImagesRouter);
app.get("/vehicle-image-credits", async (_req, res) => {
  try {
    const escape = (text: string) => text.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]!));
    const credits = await vehicleImageCredits();
    res.setHeader("Content-Security-Policy", "default-src 'none'; base-uri 'none'");
    res.type("html").send(`<!doctype html><meta charset="utf-8"><title>EV-LITE vehicle image credits</title><h1>Vehicle image credits</h1><p>Photographs are representative where exact trim or model year is not established.</p><ul>${credits.map(item => `<li><strong>${escape(item.title)}</strong> · ${escape(item.credit)} · <a href="${escape(item.licenseUrl)}" rel="noreferrer">${escape(item.license)}</a> · <a href="${escape(item.sourceUrl)}" rel="noreferrer">Source</a><p>${escape(item.changes)}</p></li>`).join("")}</ul>`);
  } catch { res.status(503).type("text").send("Image credits are temporarily unavailable"); }
});
if (!isServerlessRuntime()) app.use("/vehicle-images", express.static(VEHICLE_IMAGE_DIRECTORY, { immutable: true, maxAge: "1y", dotfiles: "deny" }));
app.get("/vehicle-images/:filename", async (req, res, next) => {
  try {
    const asset = await readVehicleImageAsset(req.params.filename);
    if (!asset) { next(); return; }
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("ETag", `"${asset.id}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.get("If-None-Match") === `"${asset.id}"`) { res.status(304).end(); return; }
    res.type(asset.contentType).send(asset.bytes);
  } catch { res.status(503).json({ error: "Image is temporarily unavailable" }); }
});
if (!isServerlessRuntime()) app.use(
  GENERATED_VEHICLE_IMAGES_ROUTE,
  express.static(GENERATED_VEHICLE_IMAGES_DIRECTORY)
);

app.use((error: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) { next(error); return; }
  const name = error instanceof Error && /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(error.name) ? error.name : "UnknownError";
  const status = error && typeof error === "object" && "status" in error ? error.status : undefined;
  if (typeof status === "number" && Number.isInteger(status) && status >= 400 && status < 500) { res.status(status).json({ error: "Invalid request", code: "INVALID_REQUEST" }); return; }
  logger.error("[request] unhandled error", { errorName: name });
  if (isDatabaseUnavailableError(error)) { res.status(503).json({ error: "The database is temporarily unavailable", code: "DATABASE_UNAVAILABLE" }); return; }
  res.status(500).json({ error: "The request could not be completed", code: "INTERNAL_ERROR" });
});

// Connect to MongoDB and start server
async function startServer() {
  try {
    logger.start("Connecting to MongoDB...");
    const startedAt = Date.now();
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    const startupDeadline = new Promise<never>((_resolve, reject) => {
      timeoutHandle = setTimeout(() => {
        const error = new Error("Database startup connection deadline exceeded");
        error.name = "DatabaseStartupTimeoutError";
        Object.assign(error, { code: "EVLITE_DB_STARTUP_TIMEOUT" });
        reject(error);
      }, databaseStartupTimeoutMs);
    });

    try {
      await Promise.race([connectToDatabase(), startupDeadline]);
    } catch (error) {
      const details =
        error && typeof error === "object"
          ? (error as { name?: unknown; code?: unknown })
          : {};
      const errorName =
        typeof details.name === "string" && /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(details.name)
          ? details.name
          : "UnknownError";
      const errorCode =
        typeof details.code === "number"
          ? details.code
          : typeof details.code === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(details.code)
          ? details.code
          : undefined;
      logger.error("[startup.database] connection did not complete", {
        stage:
          errorName === "DatabaseStartupTimeoutError"
            ? "startup_deadline"
            : "mongoose.connect",
        elapsedMs: Date.now() - startedAt,
        readyState: mongoose.connection.readyState,
        errorName,
        errorCode,
      });
      throw error;
    } finally {
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
      }
    }

    app.listen(port, () => {
      if (!isServerlessRuntime()) void backfillSavedVehicleImages().catch(() => logger.warn("[vehicle.images] Saved-vehicle image enrichment is deferred; profiles are unchanged."));
      if (process.env.NODE_ENV === "development") {
        console.log("[development.ready] " + JSON.stringify({
          database: mongoose.connection.db?.databaseName,
          readyState: mongoose.connection.readyState,
          port,
        }));
      }
      logger.start(
        `Server listening on ${colors.bold(
          colors.magenta(`http://localhost:${port}`)
        )}`
      );
      console.log(`${symbols.api} ${colors.gray("API endpoints:")}`);
      console.log(`   - ${colors.cyan(`http://localhost:${port}/api/ai`)}`);
      console.log(`   - ${colors.cyan(`http://localhost:${port}/api/auth`)}`);
      console.log(
        `   - ${colors.cyan(`http://localhost:${port}/api/charging`)}`
      );
      console.log(`   - ${colors.cyan(`http://localhost:${port}/health`)}`);
    });
  } catch {
    logger.error(
      `${symbols.error} ${colors.red("Failed to start server:")}`,
      "Startup stopped after the sanitized database connection diagnostic."
    );
    process.exit(1);
  }
}

// Vercel detects the existing Express entrypoint. Local launchers keep the same
// listener and actual-database readiness marker; importing the app never binds a
// server socket in the serverless runtime.
export default app;
if (!isServerlessRuntime()) startServer();
