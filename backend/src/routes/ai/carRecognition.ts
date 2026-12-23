import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { getGeneratedVehicleImageUrl } from "../../lib/generatedVehicleImages.js";
import {
  carSpecSchema,
  vinSchema,
  getRecognitionsQuerySchema,
  searchRecognitionsQuerySchema,
} from "../../schemas/carRecognition.js";
import {
  recognizeCarBySpec,
  recognizeCarByVIN,
  getUserRecognitions,
  getRecognitionById,
  getRecognitionByVIN,
  searchRecognitions,
} from "../../services/carRecognitionService.js";

export const carRecognitionRouter = Router();

const vinBodySchema = z.object({ vin: vinSchema });
const modelBodySchema = carSpecSchema;

// Never return raw SDK/database exceptions: they may contain request URLs or credentials.
export function safeRecognitionError(error: unknown) {
  if (error instanceof Error && error.message === "OPENAI_API_KEY not set") return "Vehicle recognition is not configured on the backend. Manual vehicle entry remains available.";
  return "Vehicle recognition is temporarily unavailable. Try again or enter the vehicle manually.";
}

function withImageUrl<T extends { imagePath?: string | null }>(
  recognition: T,
  req: any
) {
  const backendOrigin = `${req.protocol}://${req.get("host")}`;

  return {
    ...recognition,
    imageUrl: getGeneratedVehicleImageUrl(recognition.imagePath, backendOrigin),
  };
}

// Active onboarding already authenticates; provider-backed identification must not
// expose anonymous billable operations or unowned saved recognition records.
carRecognitionRouter.post("/vin", requireAuth, async (req: any, res) => {
  const parse = vinBodySchema.safeParse(req.body);
  if (!parse.success) {
    return res
      .status(400)
      .json({ error: "Invalid request", details: parse.error.flatten() });
  }

  try {
    // Ownership comes from authentication, never the request body.
    const userId = req.user.id;
    const result = await recognizeCarByVIN(parse.data.vin, userId);
    return res.json(withImageUrl(result, req));
  } catch (err: any) {
    const message = safeRecognitionError(err);
    return res.status(500).json({ error: "Recognition failed", message });
  }
});

carRecognitionRouter.post("/model", requireAuth, async (req: any, res) => {
  const parse = modelBodySchema.safeParse(req.body);
  if (!parse.success) {
    return res
      .status(400)
      .json({ error: "Invalid request", details: parse.error.flatten() });
  }

  try {
    // Ownership comes from authentication, never the request body.
    const userId = req.user.id;
    const result = await recognizeCarBySpec(parse.data, userId);
    return res.json(withImageUrl(result, req));
  } catch (err: any) {
    const message = safeRecognitionError(err);
    return res.status(500).json({ error: "Recognition failed", message });
  }
});

// Saved recognition history can contain VINs and owner-specific information.
// Identification POSTs above also authenticate before validating/provider work.
carRecognitionRouter.use(requireAuth);

/**
 * GET /api/ai/car-recognition
 * Get user's car recognition history (requires authentication)
 */
carRecognitionRouter.get("/", requireAuth, async (req: any, res) => {
  try {
    const userId = req.user.id; // Middleware ensures user is authenticated

    const parse = getRecognitionsQuerySchema.safeParse(req.query);
    if (!parse.success) {
      return res.status(400).json({
        error: "Invalid query parameters",
        details: parse.error.flatten(),
      });
    }

    const recognitions = await getUserRecognitions(
      userId,
      parse.data.limit,
      parse.data.offset
    );

    return res.json({
      recognitions: recognitions.map((recognition) =>
        withImageUrl(recognition, req)
      ),
      count: recognitions.length,
    });
  } catch (err: any) {
    const message = "Could not retrieve your recognition history";
    return res
      .status(500)
      .json({ error: "Failed to get recognitions", message });
  }
});

/**
 * GET /api/ai/car-recognition/:id
 * Get a specific car recognition by ID
 */
carRecognitionRouter.get("/:id", async (req: any, res, next) => {
  if (req.params.id === "search") return next();
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const recognition = await getRecognitionById(id, userId);

    if (!recognition) {
      return res.status(404).json({ error: "Recognition not found" });
    }

    return res.json(recognition);
  } catch (err: any) {
    const message = "Could not retrieve your recognition";
    return res
      .status(500)
      .json({ error: "Failed to get recognition", message });
  }
});

/**
 * GET /api/ai/car-recognition/vin/:vin
 * Get car recognition by VIN
 */
carRecognitionRouter.get("/vin/:vin", async (req: any, res) => {
  try {
    const { vin } = req.params;
    const userId = req.user.id;

    const recognition = await getRecognitionByVIN(vin, userId);

    if (!recognition) {
      return res
        .status(404)
        .json({ error: "Recognition not found for this VIN" });
    }

    return res.json(recognition);
  } catch (err: any) {
    const message = "Could not retrieve your recognition";
    return res
      .status(500)
      .json({ error: "Failed to get recognition", message });
  }
});

/**
 * GET /api/ai/car-recognition/search
 * Search car recognitions by make, model, and/or year
 */
carRecognitionRouter.get("/search", async (req: any, res) => {
  try {
    const parse = searchRecognitionsQuerySchema.safeParse(req.query);
    if (!parse.success) {
      return res.status(400).json({
        error: "Invalid query parameters",
        details: parse.error.flatten(),
      });
    }

    const filters: any = {};
    if (parse.data.make) filters.make = parse.data.make;
    if (parse.data.model) filters.model = parse.data.model;
    if (parse.data.year) filters.year = parse.data.year;

    // If authenticated, include userId in filters
    if (req.user?.id) {
      filters.userId = req.user.id;
    }

    const recognitions = await searchRecognitions(
      filters,
      parse.data.limit,
      parse.data.offset
    );

    return res.json({ recognitions, count: recognitions.length });
  } catch (err: any) {
    const message = "Could not search your recognition history";
    return res.status(500).json({ error: "Search failed", message });
  }
});
