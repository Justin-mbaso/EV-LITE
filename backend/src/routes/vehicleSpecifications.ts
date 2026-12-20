import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  vehicleSpecificationLookupSchema,
  vehicleSpecificationVariantIdSchema,
} from "../schemas/vehicleSpecifications.js";
import {
  getVehicleSpecificationById,
  searchVehicleSpecifications,
  VehicleCatalogueError,
} from "../services/vehicleCatalogService.js";

export const vehicleSpecificationsRouter = Router();
vehicleSpecificationsRouter.use(requireAuth);

vehicleSpecificationsRouter.get("/lookup", async (req, res) => {
  const parsed = vehicleSpecificationLookupSchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid vehicle specification lookup" });
  }

  try {
    const result = await searchVehicleSpecifications(parsed.data);
    return res.json(result);
  } catch (error) {
    if (error instanceof VehicleCatalogueError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    return res.status(500).json({ error: "Vehicle specifications could not be loaded" });
  }
});

vehicleSpecificationsRouter.get("/:variantId", async (req, res) => {
  const parsedId = vehicleSpecificationVariantIdSchema.safeParse(req.params.variantId);
  if (!parsedId.success) {
    return res.status(400).json({ error: "Invalid vehicle variant ID" });
  }

  try {
    const variant = await getVehicleSpecificationById(parsedId.data);
    if (!variant) return res.status(404).json({ error: "Vehicle variant not found" });
    return res.json({ variant });
  } catch {
    return res.status(500).json({ error: "Vehicle variant could not be loaded" });
  }
});
