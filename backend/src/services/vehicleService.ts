import { createHash } from "node:crypto";
import mongoose, { type Types } from "mongoose";
import { connectToDatabase } from "../lib/db.js";
import { logger } from "../lib/logger.js";
import { User, type UserDocument } from "../models/User.js";
import { Vehicle, type VehicleDocument } from "../models/Vehicle.js";
import { validateCatalogueVariantForVehicle } from "./vehicleCatalogService.js";
import { vehicleCreationIndexReady } from "./vehicleCreationIndex.js";
import type {
  CreateVehicleProfileRequest,
  UpdateVehicleProfileRequest,
} from "../schemas/vehicles.js";

export class VehicleProfileError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "VehicleProfileError";
  }
}

export interface VehicleProfileResponse {
  id: string;
  make: string;
  model: string;
  year: number;
  catalogueVariantId?: string;
  trim?: string;
  vin?: string;
  batteryCapacityKWh?: number;
  batteryCapacityUsableKWh?: number;
  batteryCapacityGrossKWh?: number;
  supportedConnectorTypes?: string[];
  maxAcChargingPowerKw?: number;
  maxDcChargingPowerKw?: number;
  confirmationStatus: "user-confirmed";
  confirmedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export function toVehicleProfileResponse(
  vehicle: VehicleDocument
): VehicleProfileResponse {
  return {
    id: vehicle.id,
    make: vehicle.make,
    model: vehicle.vehicleModel,
    year: vehicle.year,
    catalogueVariantId: vehicle.catalogueVariantId?.toString(),
    trim: vehicle.trim,
    vin: vehicle.vin,
    batteryCapacityKWh: vehicle.batteryCapacityKWh,
    batteryCapacityUsableKWh: vehicle.batteryCapacityUsableKWh,
    batteryCapacityGrossKWh: vehicle.batteryCapacityGrossKWh,
    supportedConnectorTypes: vehicle.supportedConnectorTypes,
    maxAcChargingPowerKw: vehicle.maxAcChargingPowerKw,
    maxDcChargingPowerKw: vehicle.maxDcChargingPowerKw,
    confirmationStatus: vehicle.confirmationStatus,
    confirmedAt: vehicle.confirmedAt,
    createdAt: vehicle.createdAt,
    updatedAt: vehicle.updatedAt,
  };
}

function isValidUserId(userId: string): boolean {
  return mongoose.isValidObjectId(userId);
}

const PRIMARY_REFERENCE_RETRIES = 3;
const VEHICLE_CREATION_STATUSES = [
  "in-progress",
  "completed",
  "unresolved",
] as const;
type VehicleCreationStatus = (typeof VEHICLE_CREATION_STATUSES)[number];

function safeErrorDetails(error: unknown): Record<string, string | number> {
  if (!(error instanceof Error)) {
    return {};
  }

  const details: Record<string, string | number> = {};
  if (/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(error.name)) {
    details.errorName = error.name;
  }

  const code = (error as Error & { code?: unknown }).code;
  if (
    typeof code === "number" ||
    (typeof code === "string" && /^[A-Za-z0-9_.-]{1,64}$/.test(code))
  ) {
    details.errorCode = code;
  }
  return details;
}

function logVehicleOutcome(
  stage: string,
  outcome: string,
  error?: unknown
): void {
  logger.warn("Vehicle profile operation", {
    stage,
    outcome,
    ...safeErrorDetails(error),
  });
}

export function getProfileDetails(
  data: CreateVehicleProfileRequest
): Record<string, unknown> {
  const { confirmed: _confirmed, ...details } = data;
  return Object.fromEntries(
    Object.entries(details).filter(
      ([, value]) => value !== undefined && value !== null
    )
  );
}

export function hashProfileDetails(details: Record<string, unknown>): string {
  const canonicalDetails = Object.fromEntries(
    Object.entries(details)
      .map(([key, value]): [string, unknown] => [
        key,
        key === "supportedConnectorTypes" && Array.isArray(value)
          ? [...value].sort()
          : value,
      ])
      .sort(([left], [right]) => left.localeCompare(right))
  );
  return createHash("sha256")
    .update(JSON.stringify(canonicalDetails))
    .digest("hex");
}

function creationOperationFilter(
  userId: Types.ObjectId,
  vehicleId: Types.ObjectId,
  idempotencyKey: string,
  payloadHash: string
) {
  return {
    _id: vehicleId,
    userId,
    creationIdempotencyKey: idempotencyKey,
    creationPayloadHash: payloadHash,
  };
}

async function findUsablePrimaryVehicle(
  user: Pick<UserDocument, "_id" | "primaryVehicleId">
): Promise<VehicleDocument | null> {
  if (!user.primaryVehicleId) {
    return null;
  }

  const vehicle = await Vehicle.findOne({
    _id: user.primaryVehicleId,
    userId: user._id,
    confirmationStatus: "user-confirmed",
  });
  if (!vehicle) {
    return null;
  }

  try {
    await vehicle.validate();
    return vehicle;
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      return null;
    }
    throw error;
  }
}

async function clearStalePrimaryReference(
  user: Pick<UserDocument, "_id" | "primaryVehicleId">
): Promise<boolean> {
  if (!user.primaryVehicleId) {
    return true;
  }

  try {
    const result = await User.updateOne(
      { _id: user._id, primaryVehicleId: user.primaryVehicleId },
      { $unset: { primaryVehicleId: 1 } }
    );
    return result.matchedCount === 1;
  } catch (error) {
    logVehicleOutcome("stale-primary-reference-clear", "ambiguous", error);
    throw new VehicleProfileError(
      "Could not resolve the primary vehicle profile; retry the request",
      503
    );
  }
}

async function setVehicleCreationStatus(
  userId: Types.ObjectId,
  vehicleId: Types.ObjectId,
  idempotencyKey: string,
  payloadHash: string,
  status: VehicleCreationStatus
): Promise<VehicleDocument> {
  const filter = creationOperationFilter(
    userId,
    vehicleId,
    idempotencyKey,
    payloadHash
  );

  try {
    const updated = await Vehicle.findOneAndUpdate(
      filter,
      { $set: { creationStatus: status } },
      { new: true, runValidators: true }
    );
    if (updated) {
      return updated;
    }
  } catch (error) {
    logVehicleOutcome(`creation-state-${status}`, "ambiguous", error);
  }

  try {
    const persisted = await Vehicle.findOne(filter);
    if (persisted?.creationStatus === status) {
      return persisted;
    }
  } catch (error) {
    logVehicleOutcome(`creation-state-${status}-readback`, "ambiguous", error);
  }

  throw new VehicleProfileError(
    "Vehicle creation state is uncertain; retry with the same Idempotency-Key",
    503
  );
}

async function findUserWithAvailablePrimarySlot(
  userId: Types.ObjectId
): Promise<UserDocument> {
  for (let attempt = 0; attempt < PRIMARY_REFERENCE_RETRIES; attempt += 1) {
    const user = await User.findById(userId).select("primaryVehicleId");
    if (!user) {
      throw new VehicleProfileError("User not found", 404);
    }
    if (!user.primaryVehicleId) {
      return user;
    }

    const existingPrimary = await findUsablePrimaryVehicle(user);
    if (existingPrimary) {
      throw new VehicleProfileError(
        "A primary vehicle profile already exists",
        409
      );
    }

    await clearStalePrimaryReference(user);
  }

  throw new VehicleProfileError(
    "Could not resolve the primary vehicle profile; retry the request",
    503
  );
}

async function resolveVehicleCreationOperation(
  userId: Types.ObjectId,
  vehicle: VehicleDocument,
  idempotencyKey: string,
  payloadHash: string
): Promise<VehicleProfileResponse> {
  if (vehicle.creationPayloadHash !== payloadHash) {
    throw new VehicleProfileError(
      "Idempotency-Key was already used with a different vehicle payload",
      409
    );
  }

  const vehicleId = new mongoose.Types.ObjectId(vehicle.id);
  if (vehicle.creationStatus === "completed") {
    const primary = await getPrimaryVehicle(userId.toString());
    if (primary) return toVehicleProfileResponse(vehicle);
    // A stored completion flag does not establish that the current primary reference exists.
    vehicle = await setVehicleCreationStatus(userId,vehicleId,idempotencyKey,payloadHash,"unresolved");
  }
  if (
    vehicle.creationStatus !== "in-progress" &&
    vehicle.creationStatus !== "unresolved"
  ) {
    logVehicleOutcome("creation-state-read", "unresolved");
    throw new VehicleProfileError(
      "Vehicle creation state is uncertain; retry with the same Idempotency-Key",
      503
    );
  }

  if (vehicle.creationStatus === "unresolved") {
    await setVehicleCreationStatus(
      userId,
      vehicleId,
      idempotencyKey,
      payloadHash,
      "in-progress"
    );
  }

  for (let attempt = 0; attempt < PRIMARY_REFERENCE_RETRIES; attempt += 1) {
    const user = await User.findById(userId).select("primaryVehicleId");
    if (!user) {
      throw new VehicleProfileError("User not found", 404);
    }

    if (user.primaryVehicleId?.equals(vehicleId)) {
      const completed = await setVehicleCreationStatus(
        userId,
        vehicleId,
        idempotencyKey,
        payloadHash,
        "completed"
      );
      return toVehicleProfileResponse(completed);
    }

    if (user.primaryVehicleId) {
      const existingPrimary = await findUsablePrimaryVehicle(user);
      if (existingPrimary) {
        await setVehicleCreationStatus(
          userId,
          vehicleId,
          idempotencyKey,
          payloadHash,
          "unresolved"
        );
        throw new VehicleProfileError(
          "A primary vehicle profile already exists",
          409
        );
      }

      await clearStalePrimaryReference(user);
      continue;
    }

    try {
      const updatedUser = await User.findOneAndUpdate(
        {
          _id: userId,
          $or: [
            { primaryVehicleId: { $exists: false } },
            { primaryVehicleId: null },
          ],
        },
        { $set: { primaryVehicleId: vehicleId } },
        { new: true }
      );

      if (updatedUser) {
        const completed = await setVehicleCreationStatus(
          userId,
          vehicleId,
          idempotencyKey,
          payloadHash,
          "completed"
        );
        return toVehicleProfileResponse(completed);
      }
    } catch (error) {
      try {
        const currentUser = await User.findById(userId).select(
          "primaryVehicleId"
        );
        if (currentUser?.primaryVehicleId?.equals(vehicleId)) {
          const completed = await setVehicleCreationStatus(
            userId,
            vehicleId,
            idempotencyKey,
            payloadHash,
            "completed"
          );
          logVehicleOutcome(
            "primary-reference-claim",
            "confirmed-by-readback",
            error
          );
          return toVehicleProfileResponse(completed);
        }
      } catch (readbackError) {
        logVehicleOutcome(
          "primary-reference-claim-readback",
          "ambiguous",
          readbackError
        );
      }

      logVehicleOutcome("primary-reference-claim", "ambiguous", error);
      await setVehicleCreationStatus(
        userId,
        vehicleId,
        idempotencyKey,
        payloadHash,
        "unresolved"
      );
      throw new VehicleProfileError(
        "Vehicle creation outcome is uncertain; retry with the same Idempotency-Key",
        503
      );
    }
  }

  await setVehicleCreationStatus(
    userId,
    vehicleId,
    idempotencyKey,
    payloadHash,
    "unresolved"
  );
  throw new VehicleProfileError(
    "Vehicle creation outcome is uncertain; retry with the same Idempotency-Key",
    503
  );
}

export async function getPrimaryVehicle(
  userId: string
): Promise<VehicleProfileResponse | null> {
  await connectToDatabase();
  if (!isValidUserId(userId)) {
    throw new VehicleProfileError("User not found", 404);
  }

  const user = await User.findById(userId).select("primaryVehicleId");
  if (!user) {
    throw new VehicleProfileError("User not found", 404);
  }
  if (!user.primaryVehicleId) {
    return null;
  }

  const vehicle = await findUsablePrimaryVehicle(user);
  return vehicle ? toVehicleProfileResponse(vehicle) : null;
}

export async function getVehicleCreationState(userId: string) {
  const vehicle = await getPrimaryVehicle(userId);
  if (vehicle) return { vehicle, creationState: "completed" as const };
  const operation = await Vehicle.findOne({
    userId,
    creationPurpose: { $ne: "additional" },
    creationIdempotencyKey: { $exists: true },
  }).sort({ createdAt: -1 }).select("creationStatus").lean();
  const creationState = !operation ? "none" : operation.creationStatus === "in-progress" ? "in-progress" : "unresolved";
  return { vehicle: null, creationState };
}

// Explicit owner action after a reload: continue the existing reservation, never insert a new profile.
export async function resumePrimaryVehicleCreation(userId:string) {
  const primary=await getPrimaryVehicle(userId);
  if(primary)return primary;
  if(!isValidUserId(userId))throw new VehicleProfileError("User not found",404);
  const ownerId=new mongoose.Types.ObjectId(userId);
  const operation=await Vehicle.findOne({userId:ownerId,confirmationStatus:"user-confirmed",creationPurpose:{$ne:"additional"},creationIdempotencyKey:{$exists:true}}).sort({createdAt:-1});
  if(!operation?.creationIdempotencyKey || !operation.creationPayloadHash)throw new VehicleProfileError("No previous vehicle save is available",404);
  await operation.validate();
  return resolveVehicleCreationOperation(ownerId,operation,operation.creationIdempotencyKey,operation.creationPayloadHash);
}

export async function createPrimaryVehicle(
  userId: string,
  data: CreateVehicleProfileRequest,
  idempotencyKey: string
): Promise<VehicleProfileResponse> {
  await connectToDatabase();
  if (!isValidUserId(userId)) {
    throw new VehicleProfileError("User not found", 404);
  }

  const ownerId = new mongoose.Types.ObjectId(userId);
  if (
    data.catalogueVariantId &&
    !(await validateCatalogueVariantForVehicle(data.catalogueVariantId, {
      make: data.make,
      model: data.model,
      year: data.year,
      trim: data.trim ?? undefined,
    }))
  ) {
    throw new VehicleProfileError(
      "The selected vehicle variant does not match the reviewed vehicle identity",
      400
    );
  }
  const currentUser = await User.findById(ownerId).select("primaryVehicleId");
  if (!currentUser) {
    throw new VehicleProfileError("User not found", 404);
  }

  const profileDetails = getProfileDetails(data);
  const payloadHash = hashProfileDetails(profileDetails);
  let existingOperation: VehicleDocument | null;
  try {
    existingOperation = await Vehicle.findOne({
      userId: ownerId,
      creationIdempotencyKey: idempotencyKey,
    });
  } catch (error) {
    logVehicleOutcome("creation-key-lookup", "ambiguous", error);
    throw new VehicleProfileError(
      "Vehicle creation state is uncertain; retry with the same Idempotency-Key",
      503
    );
  }

  if (existingOperation) {
    return resolveVehicleCreationOperation(
      ownerId,
      existingOperation,
      idempotencyKey,
      payloadHash
    );
  }

  if(!await vehicleCreationIndexReady())throw new VehicleProfileError("Vehicle saving is temporarily unavailable. Please try again later.",503);
  await findUserWithAvailablePrimarySlot(ownerId);
  const vehicleId = new mongoose.Types.ObjectId();
  const vehicle = new Vehicle({
    _id: vehicleId,
    ...profileDetails,
    vehicleModel: data.model,
    userId: ownerId,
    confirmationStatus: "user-confirmed",
    confirmedAt: new Date(),
    creationIdempotencyKey: idempotencyKey,
    creationPayloadHash: payloadHash,
    creationStatus: "in-progress",
    creationPurpose: "primary",
  });

  try {
    await vehicle.save();
  } catch (error) {
    if (
      error instanceof mongoose.Error.ValidationError ||
      error instanceof mongoose.Error.CastError
    ) {
      logVehicleOutcome("vehicle-save", "confirmed-failure", error);
      throw error;
    }

    logVehicleOutcome("vehicle-save", "ambiguous", error);
    try {
      existingOperation = await Vehicle.findOne({
        userId: ownerId,
        creationIdempotencyKey: idempotencyKey,
      });
    } catch (readbackError) {
      logVehicleOutcome("vehicle-save-readback", "ambiguous", readbackError);
      throw new VehicleProfileError(
        "Vehicle creation state is uncertain; retry with the same Idempotency-Key",
        503
      );
    }

    if (existingOperation) {
      return resolveVehicleCreationOperation(
        ownerId,
        existingOperation,
        idempotencyKey,
        payloadHash
      );
    }

    throw new VehicleProfileError(
      "Vehicle creation state is uncertain; retry with the same Idempotency-Key",
      503
    );
  }

  return resolveVehicleCreationOperation(
    ownerId,
    vehicle,
    idempotencyKey,
    payloadHash
  );
}

function vehicleIdFromParam(vehicleId: string): Types.ObjectId | null {
  return mongoose.isValidObjectId(vehicleId)
    ? new mongoose.Types.ObjectId(vehicleId)
    : null;
}

export async function updateVehicle(
  userId: string,
  vehicleId: string,
  data: UpdateVehicleProfileRequest
): Promise<VehicleProfileResponse | null> {
  await connectToDatabase();
  if (!isValidUserId(userId)) {
    throw new VehicleProfileError("User not found", 404);
  }

  const id = vehicleIdFromParam(vehicleId);
  if (!id) {
    throw new VehicleProfileError("Invalid vehicle ID", 400);
  }

  const { confirmed: _confirmed, ...details } = data;
  const ownerId = new mongoose.Types.ObjectId(userId);
  const existingVehicle = await Vehicle.findOne({ _id: id, userId: ownerId });
  if (!existingVehicle) {
    return null;
  }

  if (details.catalogueVariantId) {
    const identityMatches = await validateCatalogueVariantForVehicle(
      details.catalogueVariantId,
      {
        make: details.make ?? existingVehicle.make,
        model: details.model ?? existingVehicle.vehicleModel,
        year: details.year ?? existingVehicle.year,
        trim: details.trim ?? existingVehicle.trim,
      }
    );
    if (!identityMatches) {
      throw new VehicleProfileError(
        "The selected vehicle variant does not match the updated vehicle identity",
        400
      );
    }
  }

  if (
    Object.keys(details).length === 1 &&
    details.catalogueVariantId &&
    existingVehicle.catalogueVariantId?.equals(
      new mongoose.Types.ObjectId(details.catalogueVariantId)
    )
  ) {
    return toVehicleProfileResponse(existingVehicle);
  }

  const nextUsableCapacity =
    details.batteryCapacityUsableKWh === undefined
      ? existingVehicle.batteryCapacityUsableKWh
      : details.batteryCapacityUsableKWh ?? undefined;
  const nextGrossCapacity =
    details.batteryCapacityGrossKWh === undefined
      ? existingVehicle.batteryCapacityGrossKWh
      : details.batteryCapacityGrossKWh ?? undefined;

  const updatesBatteryCapacity =
    details.batteryCapacityUsableKWh !== undefined ||
    details.batteryCapacityGrossKWh !== undefined;

  if (
    updatesBatteryCapacity &&
    nextUsableCapacity != null &&
    nextGrossCapacity != null &&
    nextUsableCapacity > nextGrossCapacity
  ) {
    throw new VehicleProfileError(
      "Usable battery capacity cannot exceed gross capacity",
      400
    );
  }

  const set: Record<string, unknown> = {
    confirmationStatus: "user-confirmed",
    confirmedAt: new Date(),
  };
  const unset: Record<string, ""> = {};

  const identityChanged = (details.make !== undefined && details.make !== existingVehicle.make) ||
    (details.model !== undefined && details.model !== existingVehicle.vehicleModel) ||
    (details.year !== undefined && details.year !== existingVehicle.year);
  if (identityChanged && !details.catalogueVariantId) unset.catalogueVariantId = "";

  for (const [key, value] of Object.entries(details)) {
    if (value === null) {
      unset[key === "model" ? "vehicleModel" : key] = "";
    } else if (value !== undefined) {
      set[key === "model" ? "vehicleModel" : key] = value;
    }
  }

  const update: Record<string, unknown> = { $set: set };
  if (Object.keys(unset).length > 0) {
    update.$unset = unset;
  }

  const filter = {
    _id: id,
    userId: ownerId,
    ...(details.catalogueVariantId !== undefined || identityChanged
      ? { catalogueVariantId: existingVehicle.catalogueVariantId ?? null }
      : {}),
    ...(updatesBatteryCapacity
      ? {
          batteryCapacityUsableKWh:
            existingVehicle.batteryCapacityUsableKWh ?? null,
          batteryCapacityGrossKWh:
            existingVehicle.batteryCapacityGrossKWh ?? null,
        }
      : {}),
  };
  const vehicle = await Vehicle.findOneAndUpdate(
    filter,
    update,
    { new: true, runValidators: true }
  );

  if (vehicle) {
    return toVehicleProfileResponse(vehicle);
  }

  const stillOwned = await Vehicle.exists({ _id: id, userId: ownerId });
  if (stillOwned) {
    throw new VehicleProfileError(
      "Vehicle profile changed; retry the update",
      409
    );
  }
  return null;
}
