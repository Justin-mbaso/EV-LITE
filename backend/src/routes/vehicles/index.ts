import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import {
  createVehicleProfileRequestSchema,
  updateVehicleProfileRequestSchema,
  vehicleCreationIdempotencyKeySchema,
  selectVehicleRequestSchema,
} from "../../schemas/vehicles.js";
import {
  createPrimaryVehicle,
  getPrimaryVehicle,
  getVehicleCreationState,
  resumePrimaryVehicleCreation,
  updateVehicle,
  VehicleProfileError,
} from "../../services/vehicleService.js";
import { listSavedVehicles, createAdditionalVehicle, selectSavedVehicle } from "../../services/vehicleGarageService.js";
import { prepareVehicleImage } from "../../services/vehicleImages/prepare.js";

export const vehiclesRouter = Router();

vehiclesRouter.use(requireAuth);

vehiclesRouter.get("/",async(req:any,res)=>{
  try{return res.json(await listSavedVehicles(req.user.id))}
  catch(error){return res.status(error instanceof VehicleProfileError?error.statusCode:503).json({error:error instanceof VehicleProfileError?error.message:"Could not load your saved vehicles"})}
});

vehiclesRouter.post("/additional",async(req:any,res)=>{
  const body=createVehicleProfileRequestSchema.safeParse(req.body),key=vehicleCreationIdempotencyKeySchema.safeParse(req.get("Idempotency-Key"));
  if(!body.success||!key.success)return res.status(400).json({error:"Reviewed vehicle details and a valid Idempotency-Key are required"});
  try{return res.status(201).json({vehicle:await prepareVehicleImage(await createAdditionalVehicle(req.user.id,body.data,key.data))})}
  catch(error){return res.status(error instanceof VehicleProfileError?error.statusCode:503).json({error:error instanceof VehicleProfileError?error.message:"Could not confirm the vehicle save. Check before retrying."})}
});

vehiclesRouter.post("/:vehicleId/select",async(req:any,res)=>{
  const body=selectVehicleRequestSchema.safeParse(req.body);
  if(!body.success)return res.status(400).json({error:"Review your current vehicle selection before continuing"});
  try{return res.json({vehicle:await prepareVehicleImage(await selectSavedVehicle(req.user.id,req.params.vehicleId,body.data.expectedSelectedVehicleId))})}
  catch(error){return res.status(error instanceof VehicleProfileError?error.statusCode:503).json({error:error instanceof VehicleProfileError?error.message:"Could not confirm the selection. Check your vehicles and try again."})}
});

vehiclesRouter.get("/creation-state", async (req: any, res) => {
  try { return res.json(await getVehicleCreationState(req.user.id)); }
  catch { return res.status(503).json({ error: "Could not check your previous vehicle save" }); }
});

vehiclesRouter.post("/creation-resume",async(req:any,res)=>{
  if(Object.keys(req.body??{}).length)return res.status(400).json({error:"No vehicle details are accepted by this recovery action"});
  try{return res.json({vehicle:await prepareVehicleImage(await resumePrimaryVehicleCreation(req.user.id))})}
  catch(error){return res.status(error instanceof VehicleProfileError?error.statusCode:503).json({error:error instanceof VehicleProfileError?error.message:"Your previous save is still unresolved. Check again before creating another profile."})}
});

vehiclesRouter.get("/primary", async (req: any, res) => {
  try {
    const vehicle = await getPrimaryVehicle(req.user.id);
    return res.json({ vehicle: await prepareVehicleImage(vehicle) });
  } catch (error) {
    if (error instanceof VehicleProfileError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return res.status(500).json({ error: "Failed to get primary vehicle" });
  }
});

vehiclesRouter.post("/", async (req: any, res) => {
  const parse = createVehicleProfileRequestSchema.safeParse(req.body);
  if (!parse.success) {
    return res
      .status(400)
      .json({ error: "Invalid request", details: parse.error.flatten() });
  }

  const idempotencyKey = vehicleCreationIdempotencyKeySchema.safeParse(
    req.get("Idempotency-Key")
  );
  if (!idempotencyKey.success) {
    return res.status(400).json({
      error:
        "Idempotency-Key header is required and must be 16-128 URL-safe characters",
    });
  }

  try {
    const vehicle = await createPrimaryVehicle(
      req.user.id,
      parse.data,
      idempotencyKey.data
    );
    return res.status(201).json({ vehicle: await prepareVehicleImage(vehicle) });
  } catch (error) {
    if (error instanceof VehicleProfileError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return res.status(500).json({ error: "Failed to create vehicle profile" });
  }
});

vehiclesRouter.patch("/:vehicleId", async (req: any, res) => {
  const parse = updateVehicleProfileRequestSchema.safeParse(req.body);
  if (!parse.success) {
    return res
      .status(400)
      .json({ error: "Invalid request", details: parse.error.flatten() });
  }

  try {
    const vehicle = await updateVehicle(
      req.user.id,
      req.params.vehicleId,
      parse.data
    );
    if (!vehicle) {
      return res.status(404).json({ error: "Vehicle profile not found" });
    }
    return res.json({ vehicle: await prepareVehicleImage(vehicle) });
  } catch (error) {
    if (error instanceof VehicleProfileError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return res.status(500).json({ error: "Failed to update vehicle profile" });
  }
});
