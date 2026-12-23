import mongoose from "mongoose";
import { colors, logger, symbols } from "./logger.js";
import { isServerlessRuntime, isProductionRuntime } from "./runtime.js";

let isConnected = false;
let listenersRegistered = false;
let connectionPromise: Promise<typeof mongoose.connection> | null = null;

export async function connectToDatabase(uri?: string) {
  const mongoUri = uri || process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error("MONGODB_URI not set");
  }
  if (isProductionRuntime() && !process.env.MONGODB_DB?.trim()) throw new Error("An explicit production database is required");

  if (isConnected && mongoose.connection.readyState === 1) {
    if (process.env.MONGODB_DB && mongoose.connection.db?.databaseName !== process.env.MONGODB_DB) throw new Error("Database identity does not match the configured database");
    return mongoose.connection;
  }
  if (connectionPromise) return connectionPromise;

  mongoose.set("strictQuery", true);

  const serverless = isServerlessRuntime();
  const connectionOptions = {
    dbName: process.env.MONGODB_DB || undefined,
    serverSelectionTimeoutMS: serverless ? 10000 : 30000,
    socketTimeoutMS: serverless ? 10000 : 45000,
    connectTimeoutMS: serverless ? 10000 : 30000,
    retryWrites: true,
    retryReads: true,
    maxPoolSize: serverless ? 5 : 10,
    minPoolSize: serverless ? 0 : 2,
    ...(serverless ? { maxIdleTimeMS: 60000, autoIndex: false } : {}),
    heartbeatFrequencyMS: 10000, // Check server status every 10 seconds
  };

  const startedAt = Date.now();
  logger.db(
    `[db.connect] started; stage=mongoose.connect; readyState=${mongoose.connection.readyState}`
  );

  try {
    connectionPromise = mongoose.connect(mongoUri, connectionOptions).then(() => mongoose.connection);
    await connectionPromise;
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
    logger.error(
      `${symbols.error} ${colors.red("MongoDB connection failed:")}`,
      {
        stage: "mongoose.connect",
        elapsedMs: Date.now() - startedAt,
        readyState: mongoose.connection.readyState,
        errorName,
        errorCode,
      }
    );
    throw error;
  } finally {
    connectionPromise = null;
  }
  isConnected = true;

  // Log connection success
  const db = mongoose.connection;
  logger.db(
    `${symbols.success} ${colors.green("MongoDB connected successfully")}`
  );
  logger.db(
    `   ${colors.gray("Database:")} ${colors.cyan(
      db.db?.databaseName || process.env.MONGODB_DB || "default"
    )}`
  );

  // Listen for connection events
  if (!listenersRegistered) {
  listenersRegistered = true;
  db.on("error", (err) => {
    logger.error(
      `${symbols.error} ${colors.red("MongoDB connection error:")}`,
      { errorName: err?.name, errorCode: typeof err?.code === "number" ? err.code : undefined, readyState: db.readyState }
    );
  });

  db.on("disconnected", () => {
    logger.warn(`${symbols.warn} ${colors.yellow("MongoDB disconnected")}`);
    isConnected = false;
  });

  db.on("reconnected", () => {
    logger.success(`${symbols.success} ${colors.green("MongoDB reconnected")}`);
    isConnected = true;
  });
  }

  return mongoose.connection;
}

export function getDbConnection() {
  if (!isConnected || mongoose.connection.readyState !== 1) {
    throw new Error("Database not connected. Call connectToDatabase() first.");
  }
  return mongoose.connection;
}
