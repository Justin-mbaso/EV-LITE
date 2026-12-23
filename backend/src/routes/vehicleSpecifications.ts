import { Router } from "express";
import { z } from "zod";
import { fetchOpenEvRecords } from "../services/vehicleCatalog/openEvDataProvider.js";
import { vehicleIdentityOptions } from "../services/vehicleCatalog/identityOptions.js";
import { afdcTesla2023Provider } from "../services/vehicleCatalog/afdcTesla2023Provider.js";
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

vehicleSpecificationsRouter.get("/options", async (req, res) => {
  const parsed = z.object({
    make: z.string().trim().min(1).max(100).optional(),
    model: z.string().trim().min(1).max(100).optional(),
    year: z.coerce.number().int().min(1900).max(2100).optional(),
  }).strict().safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: "Invalid vehicle suggestion query" });
  try {
    const dataset = await fetchOpenEvRecords();
    const supplementary = await afdcTesla2023Provider.search({ make: "Tesla", model: "Model 3", year: 2023 });
    return res.json({ ...vehicleIdentityOptions([...dataset.records, ...supplementary], parsed.data), provider: "open-ev-data", version: dataset.version });
  } catch {
    return res.status(503).json({ error: "Vehicle suggestions are unavailable. You can still enter your vehicle manually." });
  }
});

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
