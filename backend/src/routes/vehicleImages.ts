import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { imageIdentitySchema } from "../services/vehicleImages/identity.js";
import { resolveVehicleImage } from "../services/vehicleImages/resolver.js";

export const vehicleImagesRouter = Router();
vehicleImagesRouter.use(requireAuth);
vehicleImagesRouter.get("/resolve", async (req, res) => {
  const parsed = imageIdentitySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: "Use make, model, year and optional trim only" });
  try {
    const result = await resolveVehicleImage(parsed.data);
    res.setHeader("Cache-Control", "private, no-store");
    return res.status(result.status === "pending" ? 202 : 200).json(result);
  } catch { return res.status(503).json({ error: "Vehicle images are temporarily unavailable" }); }
});
