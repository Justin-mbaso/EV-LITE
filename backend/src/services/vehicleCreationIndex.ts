import { Vehicle } from "../models/Vehicle.js";

export const vehicleCreationIndex = {
  key: { userId: 1 as const, creationIdempotencyKey: 1 as const },
  options: { name: "userId_1_creationIdempotencyKey_1", unique: true, partialFilterExpression: { creationIdempotencyKey: { $type: "string" } } },
};

export async function vehicleCreationIndexReady() {
  const indexes=await Vehicle.collection.listIndexes().toArray().catch(error=>{if(error?.code===26)return [];throw error});
  return indexes.some(index=>index.unique===true && JSON.stringify(index.key)===JSON.stringify(vehicleCreationIndex.key) && JSON.stringify(index.partialFilterExpression)===JSON.stringify(vehicleCreationIndex.options.partialFilterExpression));
}

export async function inspectVehicleCreationIndex() {
  const duplicates=await Vehicle.aggregate([
    {$match:{creationIdempotencyKey:{$type:"string"}}},
    {$group:{_id:{userId:"$userId",key:"$creationIdempotencyKey"},count:{$sum:1}}},
    {$match:{count:{$gt:1}}},{$count:"count"},
  ]);
  return {ready:await vehicleCreationIndexReady(),duplicateOperationKeys:duplicates[0]?.count??0};
}
