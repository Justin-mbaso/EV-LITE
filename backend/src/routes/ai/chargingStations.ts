import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { connectToDatabase } from "../../lib/db.js";
import { StationCorrection } from "../../models/StationCorrection.js";
import {
  searchChargingStations,
  getCompanyStations,
  getStationById,
} from "../../services/chargingStationService.js";
import { searchChargingStationsRequestSchema } from "../../schemas/chargingStations.js";

export const chargingStationsRouter = Router();

const stationCorrectionSchema = z.object({
  message: z.string().trim().min(10).max(1200),
  sourceUrl: z.string().trim().url().max(1000).refine(value => {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password;
  }).optional(),
}).strict();
chargingStationsRouter.post("/:stationId/corrections", requireAuth, async (req: any, res) => {
  const parsed = stationCorrectionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter a correction and an optional public source link" });
  const station = await getStationById(req.params.stationId);
  if (!station || station.listingStatus === "demonstration") return res.status(404).json({ error: "Station not found" });
  try {
    await connectToDatabase();
    const correction = await StationCorrection.create({ userId: req.user.id, stationId: station.id, ...parsed.data });
    return res.status(201).json({ id: correction.id, status: "pending" });
  } catch { return res.status(503).json({ error: "Your correction could not be submitted. Try again later." }); }
});

/**
 * GET /api/ai/charging-stations
 * Search for charging stations with filters
 * Query parameters:
 *   - location: string (required)
 *   - connectorType: string (optional, default: "All Types")
 *   - minPower: number (optional)
 *   - maxDistance: number (optional, in km)
 *   - lat: number (optional, for more accurate location)
 *   - lng: number (optional, for more accurate location)
 */
chargingStationsRouter.get("/", async (req, res) => {
  try {
    const { location, connectorType, minPower, maxDistance, lat, lng, scope } =
      req.query;

    // Build request object
    const request: any = {
      location: location as string,
      ...(scope ? { scope } : {}),
    };

    if (connectorType) {
      request.connectorType = connectorType;
    }

    if (minPower) {
      request.minPower = parseFloat(minPower as string);
    }

    if (maxDistance) {
      request.maxDistance = parseFloat(maxDistance as string);
    }

    if (lat && lng) {
      request.coordinates = {
        lat: parseFloat(lat as string),
        lng: parseFloat(lng as string),
      };
    }

    // Validate request
    const parse = searchChargingStationsRequestSchema.safeParse(request);
    if (!parse.success) {
      return res.status(400).json({
        error: "Invalid request",
        details: parse.error.flatten(),
      });
    }

    const result = await searchChargingStations(parse.data);
    return res.json(result);
  } catch (err: any) {
    const message = err?.message || "Failed to search charging stations";
    return res.status(500).json({ error: "Search failed", message });
  }
});

/**
 * POST /api/ai/charging-stations/search
 * Search for charging stations with filters (POST version for complex queries)
 */
chargingStationsRouter.post("/search", async (req, res) => {
  const parse = searchChargingStationsRequestSchema.safeParse(req.body);

  if (!parse.success) {
    return res.status(400).json({
      error: "Invalid request",
      details: parse.error.flatten(),
    });
  }

  try {
    const result = await searchChargingStations(parse.data);
    return res.json(result);
  } catch (err: any) {
    const message = err?.message || "Failed to search charging stations";
    return res.status(500).json({ error: "Search failed", message });
  }
});

/**
 * GET /api/ai/charging-stations/company
 * Get all company (EvLiter) charging stations
 */
chargingStationsRouter.get("/company", async (req, res) => {
  try {
    const scope = req.query.scope ?? "real";
    if (!["real", "demo", "all"].includes(scope as string)) return res.status(400).json({ error: "Invalid station scope" });
    const stations = await getCompanyStations(scope as "real" | "demo" | "all");
    return res.json({
      stations,
      count: stations.length,
    });
  } catch (err: any) {
    const message = err?.message || "Failed to get station listings";
    return res.status(500).json({ error: "Request failed", message });
  }
});
