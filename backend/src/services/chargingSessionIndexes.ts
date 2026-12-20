import { ChargingSession } from "../models/ChargingSession.js";
import { ChargingSessionError } from "./chargingIntegrity.js";

export const sessionIntegrityIndexes = [
  { key: { userId: 1 as const, status: 1 as const }, options: { name: "one_active_session_per_user", unique: true, partialFilterExpression: { status: "active" } } },
  { key: { userId: 1 as const, creationIdempotencyKey: 1 as const }, options: { name: "session_creation_key", unique: true, partialFilterExpression: { creationIdempotencyKey: { $type: "string" } } } },
];

export async function inspectSessionIndexes() {
  const conflicts = await ChargingSession.aggregate([
    { $match: { status: "active" } }, { $group: { _id: "$userId", count: { $sum: 1 } } }, { $match: { count: { $gt: 1 } } }, { $count: "count" },
  ]);
  const keyConflicts = await ChargingSession.aggregate([
    { $match: { creationIdempotencyKey: { $type: "string" } } }, { $group: { _id: { userId: "$userId", key: "$creationIdempotencyKey" }, count: { $sum: 1 } } }, { $match: { count: { $gt: 1 } } }, { $count: "count" },
  ]);
  const indexes = await ChargingSession.collection.listIndexes().toArray().catch(error=>{if(error?.code===26)return [];throw error});
  const ready=sessionIntegrityIndexes.every(expected=>indexes.some(index=>index.name===expected.options.name && index.unique===true && JSON.stringify(index.key)===JSON.stringify(expected.key) && JSON.stringify(index.partialFilterExpression)===JSON.stringify(expected.options.partialFilterExpression)));
  return { ready, duplicateActiveUsers: conflicts[0]?.count ?? 0, duplicateOperationKeys: keyConflicts[0]?.count ?? 0 };
}

export async function requireSessionIndexes() {
  const indexes = await ChargingSession.collection.listIndexes().toArray().catch(()=>[]);
  if (!sessionIntegrityIndexes.every(expected=>indexes.some(index=>index.name===expected.options.name && index.unique===true && JSON.stringify(index.key)===JSON.stringify(expected.key) && JSON.stringify(index.partialFilterExpression)===JSON.stringify(expected.options.partialFilterExpression)))) {
    throw new ChargingSessionError("Session tracking is unavailable while its database safeguards are being checked",503);
  }
}
