// Dedicated finite worker. No environment file is loaded and no HTTP request
// relies on background work surviving after its response.
import { parseArgs } from "node:util";
const {values}=parseArgs({options:{limit:{type:"string",default:"25"},check:{type:"boolean"}}});
const limit=Number(values.limit);
if(!Number.isInteger(limit)||limit<1||limit>25)throw Error("Worker limit must be 1–25.");
if(process.env.IMAGE_WORKER_ENABLED!=="true"||!process.env.MONGODB_URI||!process.env.MONGODB_DB||process.env.IMAGE_WORKER_DATABASE!==process.env.MONGODB_DB)throw Error("Worker requires explicit enabled/database configuration.");
if(!["development","production"].includes(process.env.NODE_ENV??"")||process.env.NODE_ENV==="development"&&process.env.MONGODB_DB!=="evliter_dev")throw Error("Worker environment is not approved.");
if(process.env.NODE_TLS_REJECT_UNAUTHORIZED==="0")throw Error("TLS verification must remain enabled.");
const maximum=Number(process.env.VEHICLE_IMAGE_STORAGE_MAX_BYTES);if(!Number.isSafeInteger(maximum)||maximum<3*1024*1024)throw Error("Confirm an image storage budget before enabling uploads.");
const storage=process.env.VEHICLE_IMAGE_STORAGE??"mongo";
if(!["mongo","blob"].includes(storage)||storage==="blob"&&!process.env.BLOB_STORE_ID)throw Error("Worker requires configured durable image storage.");
if(values.check){console.log("Worker configuration checked. No database/provider request made.");process.exit(0);}
process.env.VEHICLE_IMAGE_STORAGE=storage;
const {connectToDatabase}=await import("../dist/lib/db.js");
const {processPendingVehicleImages}=await import("../dist/services/vehicleImages/resolver.js");
const mongoose=(await import("mongoose")).default;
try{
  const connection=await connectToDatabase();if(connection.db?.databaseName!==process.env.IMAGE_WORKER_DATABASE)throw Error("Actual worker database identity rejected.");
  await connection.db.command({ping:1},{timeoutMS:2000});
  const results=await processPendingVehicleImages(limit);
  console.log(JSON.stringify({processed:results.length,ready:results.filter(result=>result.status==="ready").length,unresolved:results.filter(result=>result.status!=="ready").length}));
}catch(error){console.error(JSON.stringify({stage:"image-worker",errorName:error instanceof Error?error.name:"UnknownError"}));process.exitCode=1;}
finally{await mongoose.disconnect();}
