// Explicit isolated-only review/provisioning. No record updates or index replacement.
import { readFileSync } from "node:fs";
import dotenv from "dotenv";
import mongoose from "mongoose";

let stage="isolated-configuration";
const startedAt=Date.now();
async function run() {
  const values = dotenv.parse(readFileSync(process.env.EVLITE_DEV_ENV_FILE || new URL("../.env.development.local", import.meta.url)));
  if (values.MONGODB_DB !== "evliter_dev" || values.NODE_ENV !== "development" || !/^mongodb(?:\+srv)?:\/\//.test(values.MONGODB_URI ?? "")) throw new Error("Isolation configuration rejected");
  stage="mongoose.connect";
  if(process.argv.includes("--dns-fallback")){
    const dns=await import("node:dns");dns.setServers(["1.1.1.1","8.8.8.8"]);
  }
  await mongoose.connect(values.MONGODB_URI!, { dbName: "evliter_dev", serverSelectionTimeoutMS: 15000, connectTimeoutMS: 10000, autoIndex: false });
  if (mongoose.connection.db?.databaseName !== "evliter_dev" || mongoose.connection.readyState !== 1) throw new Error("Database identity rejected");
  stage="database-ping";
  await mongoose.connection.db.command({ ping: 1 });
  console.log("PASS: actual MongoDB connection, ping and database identity evliter_dev");
  const { inspectSessionIndexes, sessionIntegrityIndexes } = await import("../src/services/chargingSessionIndexes.js");
  const { ChargingSession } = await import("../src/models/ChargingSession.js");
  const {inspectVehicleCreationIndex,vehicleCreationIndex}=await import("../src/services/vehicleCreationIndex.js");
  const {Vehicle}=await import("../src/models/Vehicle.js");
  stage="index-review";
  const review = await inspectSessionIndexes();
  const vehicleReview=await inspectVehicleCreationIndex();
  console.log(JSON.stringify({ stage: "read-only-review", sessions:review,vehicles:vehicleReview }));
  if (process.argv.includes("--apply")) {
    if (review.duplicateActiveUsers || review.duplicateOperationKeys || vehicleReview.duplicateOperationKeys) throw new Error("Existing conflicts require owner review; no records changed");
    stage="index-provisioning";
    for (const index of sessionIntegrityIndexes) await ChargingSession.collection.createIndex(index.key, index.options);
    if(!vehicleReview.ready)await Vehicle.collection.createIndex(vehicleCreationIndex.key,vehicleCreationIndex.options);
    console.log(JSON.stringify({ stage: "verified-indexes", sessions:await inspectSessionIndexes(),vehicles:await inspectVehicleCreationIndex() }));
  }
}
run().catch(error => { console.error(JSON.stringify({ stage, elapsedMs:Date.now()-startedAt,readyState:mongoose.connection.readyState,errorName: error?.name ?? "Error", code: typeof error?.code === "number" ? error.code : undefined })); process.exitCode=1; }).finally(()=>mongoose.disconnect());
