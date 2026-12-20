import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { router as aiRouter } from "./routes/ai.js";
import { authRouter } from "./routes/auth/index.js";
import { chargingRouter } from "./routes/charging/index.js";
import { vehiclesRouter } from "./routes/vehicles/index.js";
import { vehicleSpecificationsRouter } from "./routes/vehicleSpecifications.js";
import { connectToDatabase } from "./lib/db.js";
import {
  GENERATED_VEHICLE_IMAGES_DIRECTORY,
  GENERATED_VEHICLE_IMAGES_ROUTE,
} from "./lib/generatedVehicleImages.js";
import { colors, logger, symbols } from "./lib/logger.js";

const app = express();

app.use(cors());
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

app.use("/api/ai", aiRouter);
app.use("/api/auth", authRouter);
app.use("/api/charging", chargingRouter);
app.use("/api/vehicles", vehiclesRouter);
app.use("/api/vehicle-specifications", vehicleSpecificationsRouter);
app.use(
  GENERATED_VEHICLE_IMAGES_ROUTE,
  express.static(GENERATED_VEHICLE_IMAGES_DIRECTORY)
);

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

startServer();
