import { createOpenAIClient } from "../lib/openaiClient.js";
import { z } from "zod";
import { connectToDatabase } from "../lib/db.js";
import { CarRecognition } from "../models/CarRecognition.js";
import { fetchOpenEvRecords, findOpenEvCandidates } from "./vehicleCatalog/openEvDataProvider.js";
import { catalogueRecognition, decodeVpicVIN } from "./vehicleCatalog/recognition.js";
import { afdcTesla2023Provider } from "./vehicleCatalog/afdcTesla2023Provider.js";
import {
  carRecognitionResultSchema,
  vinSchema,
  carSpecSchema,
  type CarSpec,
  type CarRecognitionResult,
} from "../schemas/carRecognition.js";

const DEFAULT_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

function buildSystemPrompt() {
  return "You are an automotive data assistant. Given a VIN or make/model/year, infer detailed vehicle info. Reply ONLY with JSON matching the provided JSON schema. If uncertain, set confidence lower and leave optional fields empty.";
}

function buildJsonSchemaInstruction() {
  return `Return JSON with ALL of these fields present. If unknown, use null (or [] for arrays): {
    "vin?": string,
    "make": string,
    "model": string,
    "year": number,
    "trim": string | null,
    "bodyStyle": string | null,
    "drivetrain": string | null,
    "engine": string | null,
    "battery": string | null,
    "connectorTypes": string[],
    "charging": {
      "capacityKWh": number | null,
      "acMaxKw": number | null,
      "dcMaxKw": number | null,
      "onboardChargerKw": number | null,
      "chargePortLocation": string | null
    },
    "confidence": number (0..1),
    "sources": string[]
  }`;
}

function normalizeResult(data: any) {
  return {
    identificationSource: "ai",
    vin: data.vin ?? undefined,
    make: data.make,
    model: data.model,
    year: data.year,
    trim: data.trim ?? null,
    bodyStyle: data.bodyStyle ?? null,
    drivetrain: data.drivetrain ?? null,
    engine: data.engine ?? null,
    battery: data.battery ?? null,
    connectorTypes: Array.isArray(data.connectorTypes)
      ? data.connectorTypes
      : [],
    charging: data.charging
      ? {
          capacityKWh: data.charging.capacityKWh ?? null,
          acMaxKw: data.charging.acMaxKw ?? null,
          dcMaxKw: data.charging.dcMaxKw ?? null,
          onboardChargerKw: data.charging.onboardChargerKw ?? null,
          chargePortLocation: data.charging.chargePortLocation ?? null,
        }
      : undefined,
    confidence: data.confidence,
    sources: Array.isArray(data.sources) ? data.sources : [],
  };
}

async function parseJsonResponse(text: string): Promise<CarRecognitionResult> {
  // Extract the first JSON block if any extra text slipped in
  const match = text.match(/\{[\s\S]*\}/);
  const jsonText = match ? match[0] : text;
  const data = JSON.parse(jsonText);
  const parsed = carRecognitionResultSchema.parse(normalizeResult(data));
  return parsed;
}

export async function recognizeCarByVIN(
  vinInput: string,
  userId?: string
): Promise<CarRecognitionResult> {
  const vin = vinSchema.parse(vinInput);
  let decoded: CarRecognitionResult | null = null;
  try { decoded = await decodeVpicVIN(vin); } catch { /* Regional coverage or registry availability can require the existing recognition provider. */ }
  if (decoded) {
    await saveRecognitionToDatabase(decoded, "vin", userId);
    return decoded;
  }
  const client = createOpenAIClient();
  const messages = [
    { role: "system" as const, content: buildSystemPrompt() },
    {
      role: "user" as const,
      content: `${buildJsonSchemaInstruction()}\nVIN: ${vin}`,
    },
  ];

  const completion = await client.chat.completions.create({
    model: DEFAULT_MODEL,
    messages,
    temperature: 0,
  });

  const content = completion.choices?.[0]?.message?.content ?? "";
  try {
    const result = await parseJsonResponse(content);

    // Licensed image resolution is independent of identification. Do not synthesize a vehicle photograph.
    const imagePath = null;

    const recognitionResult = { ...result, vin, imagePath };

    // Save to database
    await saveRecognitionToDatabase(recognitionResult, "vin", userId);

    return recognitionResult;
  } catch (error) {
    // Parsing and persistence failures must not become fabricated recognition records.
    throw error;
  }
}

export async function recognizeCarBySpec(
  specInput: CarSpec,
  userId?: string
): Promise<CarRecognitionResult> {
  const spec = carSpecSchema.parse(specInput);
  let structured: CarRecognitionResult | null = null;
  try {
    const results = await Promise.allSettled([
      fetchOpenEvRecords().then(dataset => findOpenEvCandidates(dataset.records, spec)),
      afdcTesla2023Provider.search(spec),
    ]);
    structured = catalogueRecognition(results.flatMap(result => result.status === "fulfilled" ? result.value : []), spec);
  } catch { /* Preserve the existing provider for vehicles outside catalogue coverage. */ }
  if (structured) {
    await saveRecognitionToDatabase(structured, "spec", userId);
    return structured;
  }
  const client = createOpenAIClient();
  const messages = [
    { role: "system" as const, content: buildSystemPrompt() },
    {
      role: "user" as const,
      content: `${buildJsonSchemaInstruction()}\nMake: ${spec.make}\nModel: ${
        spec.model
      }\nYear: ${spec.year}`,
    },
  ];

  const completion = await client.chat.completions.create({
    model: DEFAULT_MODEL,
    messages,
    temperature: 0.2,
  });

  const content = completion.choices?.[0]?.message?.content ?? "";
  try {
    const result = await parseJsonResponse(content);

    const imagePath = null;

    const recognitionResult = { ...result, imagePath };

    // Save to database
    await saveRecognitionToDatabase(recognitionResult, "spec", userId);

    return recognitionResult;
  } catch (error) {
    // Parsing and persistence failures must not become fabricated recognition records.
    throw error;
  }
}

/**
 * Save car recognition result to database
 */
async function saveRecognitionToDatabase(
  result: CarRecognitionResult,
  method: "vin" | "spec",
  userId?: string
): Promise<void> {
  try {
    await connectToDatabase();

    const recognitionData = {
      userId: userId || undefined,
      vin: result.vin || undefined,
      make: result.make,
      carModel: result.model, // Map 'model' to 'carModel' in database
      year: result.year,
      trim: result.trim || undefined,
      bodyStyle: result.bodyStyle || undefined,
      drivetrain: result.drivetrain || undefined,
      engine: result.engine || undefined,
      battery: result.battery || undefined,
      imagePath: result.imagePath || undefined,
      connectorTypes: result.connectorTypes || [],
      charging: result.charging
        ? {
            capacityKWh: result.charging.capacityKWh || undefined,
            acMaxKw: result.charging.acMaxKw || undefined,
            dcMaxKw: result.charging.dcMaxKw || undefined,
            onboardChargerKw: result.charging.onboardChargerKw || undefined,
            chargePortLocation: result.charging.chargePortLocation || undefined,
          }
        : undefined,
      confidence: result.confidence,
      identificationSource: result.identificationSource,
      sources: result.sources || [],
      recognitionMethod: method,
    };

    const saved = await CarRecognition.create(recognitionData);
    // Await the cheap durable reservation on serverless; provider work runs in the worker.
    await import("./vehicleImages/prepare.js").then(({ prepareVehicleImage }) => prepareVehicleImage(result));
    console.log(
      `Successfully saved car recognition: ${saved._id} for user: ${
        userId || "anonymous"
      }`
    );
  } catch (error: any) {
    // Log error but don't fail the recognition request
    console.error("Failed to save car recognition to database:", {
      error: error?.message || error,
      stack: error?.stack,
      userId,
      make: result.make,
      model: result.model,
      year: result.year,
    });
  }
}

/**
 * Convert database document to API response format
 */
function recognitionToResponse(
  doc: any
): CarRecognitionResult & { id: string; createdAt: string; updatedAt: string } {
  return {
    id: doc._id.toString(),
    vin: doc.vin,
    make: doc.make,
    model: doc.carModel, // Map 'carModel' back to 'model' in API response
    year: doc.year,
    trim: doc.trim || null,
    bodyStyle: doc.bodyStyle || null,
    drivetrain: doc.drivetrain || null,
    engine: doc.engine || null,
    battery: doc.battery || null,
    imagePath: doc.imagePath || null,
    connectorTypes: doc.connectorTypes || [],
    charging: doc.charging
      ? {
          capacityKWh: doc.charging.capacityKWh || null,
          acMaxKw: doc.charging.acMaxKw || null,
          dcMaxKw: doc.charging.dcMaxKw || null,
          onboardChargerKw: doc.charging.onboardChargerKw || null,
          chargePortLocation: doc.charging.chargePortLocation || null,
        }
      : undefined,
    confidence: doc.confidence,
    identificationSource: doc.identificationSource,
    sources: doc.sources || [],
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/**
 * Get user's car recognition history
 */
export async function getUserRecognitions(
  userId: string,
  limit: number = 50,
  offset: number = 0
): Promise<
  (CarRecognitionResult & {
    id: string;
    createdAt: string;
    updatedAt: string;
  })[]
> {
  if (!userId) return [];
  await connectToDatabase();

  const recognitions = await CarRecognition.find({ userId })
    .sort({ createdAt: -1 })
    .skip(offset)
    .limit(limit)
    .lean();

  return recognitions.map(recognitionToResponse);
}

/**
 * Get car recognition by ID
 */
export async function getRecognitionById(
  recognitionId: string,
  userId?: string
): Promise<
  | (CarRecognitionResult & {
      id: string;
      createdAt: string;
      updatedAt: string;
    })
  | null
> {
  if (!userId) return null;
  await connectToDatabase();

  const query: any = { _id: recognitionId };
  // History is always owner-scoped, including direct service calls.
  if (userId) {
    query.userId = userId;
  }

  const recognition = await CarRecognition.findOne(query).lean();

  if (!recognition) {
    return null;
  }

  return recognitionToResponse(recognition);
}

/**
 * Get car recognition by VIN
 */
export async function getRecognitionByVIN(
  vin: string,
  userId?: string
): Promise<
  | (CarRecognitionResult & {
      id: string;
      createdAt: string;
      updatedAt: string;
    })
  | null
> {
  if (!userId) return null;
  await connectToDatabase();

  const query: any = { vin };
  // Never retrieve a different owner's recognition of the same VIN.
  if (userId) {
    query.userId = userId;
  }

  const recognition = await CarRecognition.findOne(query)
    .sort({ createdAt: -1 })
    .lean();

  if (!recognition) {
    return null;
  }

  return recognitionToResponse(recognition);
}

/**
 * Search car recognitions by make, model, and/or year
 */
export async function searchRecognitions(
  filters: {
    make?: string;
    model?: string;
    year?: number;
    userId?: string;
  },
  limit: number = 50,
  offset: number = 0
): Promise<
  (CarRecognitionResult & {
    id: string;
    createdAt: string;
    updatedAt: string;
  })[]
> {
  if (!filters.userId) return [];
  await connectToDatabase();

  const query: any = {};

  if (filters.make) {
    query.make = { $regex: new RegExp(filters.make, "i") }; // Case-insensitive search
  }

  if (filters.model) {
    query.carModel = { $regex: new RegExp(filters.model, "i") }; // Case-insensitive search
  }

  if (filters.year) {
    query.year = filters.year;
  }

  if (filters.userId) {
    query.userId = filters.userId;
  }

  const recognitions = await CarRecognition.find(query)
    .sort({ createdAt: -1 })
    .skip(offset)
    .limit(limit)
    .lean();

  return recognitions.map(recognitionToResponse);
}
