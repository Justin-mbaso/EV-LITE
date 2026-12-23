import { VehicleSpecification } from "../models/VehicleSpecification.js";
import { getPrimaryVehicle } from "./vehicleService.js";
import { ChargingSessionError, connectorCompatibility, resolveStationConnector, sessionPayloadHash, recordedDuration, lagosMonthStart, lagosMonthEnd } from "./chargingIntegrity.js";
import { requireSessionIndexes } from "./chargingSessionIndexes.js";
import { aggregateSessionStats } from "./chargingStatistics.js";
import type { ReportedSessionValues } from "../schemas/chargingSession.js";
import { VEHICLE_CONNECTOR_TYPES } from "../models/Vehicle.js";
import { normalizeVehicleMake, normalizeVehicleModel } from "./vehicleCatalog/identityOptions.js";
import mongoose from "mongoose";
import { connectToDatabase } from "../lib/db.js";
import { ChargingSession } from "../models/ChargingSession.js";
import {
  type ChargingSession as ChargingSessionType,
  type UserStats,
  type StartChargingSessionRequest,
  type EndChargingSessionRequest,
  type GetSessionsRequest,
  type UpdateActiveSessionRequest,
} from "../schemas/chargingSession.js";
import { getCompanyStations, getStationById, getDemonstrationStationName, getDemonstrationStationIds } from "./chargingStationService.js";

/**
 * Convert MongoDB document to API response format
 */
export function sessionToResponse(doc: any): ChargingSessionType {
  const demonstrationName = getDemonstrationStationName(doc.stationId);
  const metricProvenance =
    doc.metricProvenance === "charger-telemetry"
      ? "charger-telemetry"
      : "unverified";
  const batteryLevelSource =
    doc.batteryLevelSource === "user-reported" ||
    doc.batteryLevelSource === "charger-telemetry"
      ? doc.batteryLevelSource
      : "unknown";
  const batteryLevelStartSource =
    doc.batteryLevelStartSource === "user-reported"
      ? "user-reported"
      : "unknown";
  const verifiedMetric = (value: unknown) =>
    metricProvenance === "charger-telemetry" &&
    typeof value === "number" &&
    Number.isFinite(value)
      ? value
      : null;

  return {
    id: doc._id.toString(),
    userId: doc.userId,
    stationId: doc.stationId,
    stationName: demonstrationName && /^EvLiter\b/i.test(doc.stationName)
      ? demonstrationName
      : doc.stationName,
    connectorId: doc.connectorId,
    startTime: doc.startTime.toISOString(),
    endTime: doc.endTime?.toISOString(),
    duration: recordedDuration(doc),
    vehicleId: doc.vehicleId,
    vehicle: doc.vehicle?.make && doc.vehicle?.model && Number.isInteger(doc.vehicle?.year) ? doc.vehicle : undefined,
    connectorType: doc.connectorType,
    stationProvenance: demonstrationName ? "demonstration" : doc.stationProvenance ?? "unknown",
    currency: doc.currency,
    connectorEvidence: doc.connectorEvidence,
    reportedEnergyKWh: typeof doc.reportedEnergyKWh === "number" && Number.isFinite(doc.reportedEnergyKWh) && doc.reportedEnergyKWh >= 0 ? doc.reportedEnergyKWh : null,
    reportedCost: typeof doc.reportedCost === "number" && Number.isFinite(doc.reportedCost) && doc.reportedCost >= 0 ? doc.reportedCost : null,
    reportedCurrency: doc.reportedCurrency ?? null,
    reportedAt: doc.reportedAt?.toISOString(),
    energyDelivered: verifiedMetric(doc.energyDelivered),
    totalCost: verifiedMetric(doc.totalCost),
    averagePower: verifiedMetric(doc.averagePower),
    batteryLevel:
      batteryLevelSource !== "unknown" ? doc.batteryLevel ?? null : null,
    batteryLevelStart:
      batteryLevelStartSource === "user-reported"
        ? doc.batteryLevelStart ?? null
        : null,
    batteryLevelStartSource,
    sessionMode:
      doc.sessionMode === "charger-integrated"
        ? "charger-integrated"
        : "app-managed",
    metricProvenance,
    batteryLevelSource,
    status: doc.status,
    stationRating: doc.stationRating,
    stationAddress: doc.stationAddress,
    stationLocation: typeof doc.stationLocation?.lat === "number" && Number.isFinite(doc.stationLocation.lat) &&
      typeof doc.stationLocation?.lng === "number" && Number.isFinite(doc.stationLocation.lng)
      ? { lat: doc.stationLocation.lat, lng: doc.stationLocation.lng }
      : undefined,
    stationPricePerKWh: doc.stationPricePerKWh,
    stationPowerOutput: doc.stationPowerOutput,
    stationConnectorTypes: doc.stationConnectorTypes,
    stationAmenities: doc.stationAmenities,
    stationOperatingHours: doc.stationOperatingHours,
    stationIsCompanyStation: demonstrationName ? false : doc.stationIsCompanyStation,
    stationRealtimeAvailability: doc.stationRealtimeAvailability,
  };
}

/**
 * Get station name from stationId
 */
async function getStationName(stationId: string): Promise<string> {
  try {
    const companyStations = await getCompanyStations();
    const station = companyStations.find((s) => s.id === stationId);
    if (station) {
      return station.name;
    }
    // If no configured listing matches, return a generic name.
    return `Charging Station ${stationId}`;
  } catch (error) {
    return `Charging Station ${stationId}`;
  }
}

/**
 * Calculate estimated charging time based on power output and energy needed
 * @param powerOutputKw - Station power output in kW
 * @param energyNeededKWh - Energy needed in kWh
 * @param efficiency - Charging efficiency (default 0.9 or 90%)
 * @returns Estimated time in minutes
 */
export function calculateEstimatedChargingTime(
  powerOutputKw: number,
  energyNeededKWh: number,
  efficiency: number = 0.9
): number {
  if (powerOutputKw <= 0 || energyNeededKWh <= 0) {
    return 0;
  }
  // Account for charging efficiency
  const actualEnergyNeeded = energyNeededKWh / efficiency;
  // Calculate time in hours then convert to minutes
  const timeHours = actualEnergyNeeded / powerOutputKw;
  return Math.ceil(timeHours * 60); // Round up to nearest minute
}

/**
 * Create a new app-managed session record
 */
export async function validateSessionStart(userId: string, request: { stationId: string; vehicleId?: string }) {
  await connectToDatabase();
  const station = await getStationById(request.stationId);
  if (!station) throw new ChargingSessionError("This station is no longer listed",404);
  if (station.verification?.access === "restricted" || station.manualSessionEligible !== true && station.verification && station.verification.access !== "reported-public") throw new ChargingSessionError("This installation is not eligible for a consumer session record");
  const vehicle = await getPrimaryVehicle(userId);
  if (!vehicle) throw new ChargingSessionError("Confirm your vehicle before starting a session",409);
  if (request.vehicleId && request.vehicleId!==vehicle.id) throw new ChargingSessionError("Your selected vehicle has changed. Review the session again.",409);
  let vehicleConnectors: string[] = vehicle.supportedConnectorTypes ?? [];
  if (!vehicleConnectors.length && vehicle.catalogueVariantId) {
    const entry=await VehicleSpecification.findOne({_id:vehicle.catalogueVariantId,"identity.makeNormalized":normalizeVehicleMake(vehicle.make),"identity.modelNormalized":normalizeVehicleModel(vehicle.make,vehicle.model),"identity.year":vehicle.year}).lean();
    vehicleConnectors=(entry?.connectors??[]).map(c=>c.standard);
  }
  await requireSessionIndexes();
  const listed = station.connectorTypes.length > 0;
  const choices = listed ? station.connectorTypes : [...VEHICLE_CONNECTOR_TYPES];
  const connectors = choices.map((type,index) => {
    const compatibility = connectorCompatibility(vehicleConnectors,type);
    return { id: station.manualSessionEligible ? `${station.id}::${type}` : `${station.id}-c${index+1}`, type, source: listed ? "station-listed" : "user-reported", compatibility: listed || compatibility === "incompatible" ? compatibility : "unknown" as const, recordOnly: false };
  });
  if (station.manualSessionEligible) connectors.push({ id: `${station.id}-unknown`, type: "Not recorded", source: "user-reported", compatibility: "unknown", recordOnly: true });
  return { station, vehicle, connectors, connectorOptional: station.manualSessionEligible === true };
}

export async function getSessionById(userId: string, sessionId: string) {
  await connectToDatabase();
  if (!mongoose.isValidObjectId(sessionId)) throw new ChargingSessionError("Session not found",404);
  const session=await ChargingSession.findOne({_id:sessionId,userId}).lean();
  if (!session) throw new ChargingSessionError("Session not found",404);
  return sessionToResponse(session);
}

export async function getSessionOperation(userId:string,key:string) {
  await connectToDatabase();
  const session=await ChargingSession.findOne({userId,creationIdempotencyKey:key}).lean();
  return session ? sessionToResponse(session) : null;
}

export async function startChargingSession(userId: string, request: StartChargingSessionRequest, idempotencyKey: string): Promise<{success:boolean;data:ChargingSessionType}> {
  await connectToDatabase();
  const hash=sessionPayloadHash(request);
  const replay=await ChargingSession.findOne({userId,creationIdempotencyKey:idempotencyKey});
  if (replay) {
    if(replay.creationPayloadHash!==hash)throw new ChargingSessionError("This request was already used with different details",409);
    return {success:true,data:sessionToResponse(replay)};
  }
  const {station,vehicle,connectors}=await validateSessionStart(userId,request);
  const recordOnly = station.manualSessionEligible === true && request.connectorId === `${station.id}-unknown`;
  if (recordOnly && request.connectorType) throw new ChargingSessionError("An unrecorded connector cannot claim a connector type");
  const connectorType=recordOnly ? undefined : resolveStationConnector({...station, connectorTypes: connectors.filter(connector=>!connector.recordOnly).map(connector => connector.type)},request);
  const compatibility=recordOnly ? "unknown" : connectors.find(c=>c.type===connectorType)!.compatibility;
  if (compatibility==="incompatible")throw new ChargingSessionError("This connector does not match your vehicle");
  if (!recordOnly && compatibility==="unknown"&&!request.compatibilityAcknowledged)throw new ChargingSessionError("Confirm the connector on your vehicle before continuing");
  const session=new ChargingSession({userId,stationId:station.id,stationName:station.name,connectorId:request.connectorId,connectorType,
    vehicleId:vehicle.id,vehicle:{make:vehicle.make,model:vehicle.model,year:vehicle.year,trim:vehicle.trim},
    batteryLevelStart:request.batteryLevelStart??null,batteryLevelStartSource:request.batteryLevelStart===undefined?"unknown":"user-reported",batteryLevel:null,batteryLevelSource:"unknown",
    sessionMode:"app-managed",metricProvenance:"unverified",status:"active",duration:0,energyDelivered:null,totalCost:null,averagePower:null,
    connectorEvidence: recordOnly ? undefined : station.connectorTypes.length ? "station-listed" : "user-reported",
    stationAddress:station.address,stationLocation:station.location ?? undefined,stationPricePerKWh:station.pricePerKWh,stationPowerOutput:station.powerOutput,
    stationConnectorTypes:station.connectorTypes,stationAmenities:station.amenities,stationOperatingHours:station.operatingHours,stationIsCompanyStation:station.isCompanyStation,
    stationProvenance:station.listingStatus??"unverified",currency:station.pricePerKWh===undefined?undefined:"NGN",creationIdempotencyKey:idempotencyKey,creationPayloadHash:hash});
  try {await session.save();return {success:true,data:sessionToResponse(session)}}
  catch(error) {
    // A lost acknowledgement is not a confirmed failed insert. Read back the same user/key.
    try {
      const existing=await ChargingSession.findOne({userId,creationIdempotencyKey:idempotencyKey});
      if(existing){if(existing.creationPayloadHash!==hash)throw new ChargingSessionError("This request was already used with different details",409);return {success:true,data:sessionToResponse(existing)}}
      if((error as {code?:number})?.code===11000)throw new ChargingSessionError("You already have an active session",409);
    } catch(readError) {if(readError instanceof ChargingSessionError)throw readError;}
    throw new ChargingSessionError("The start outcome is uncertain. Check your session before retrying.",503);
  }
}

export async function endChargingSession(userId: string, request: EndChargingSessionRequest): Promise<{success:boolean;data:ChargingSessionType}> {
  await connectToDatabase();
  if (!mongoose.isValidObjectId(request.sessionId))throw new ChargingSessionError("Session not found",404);
  const filter={_id:request.sessionId,userId};
  const current=await ChargingSession.findOne(filter);
  if(!current)throw new ChargingSessionError("Session not found",404);
  if(current.status==="completed")return {success:true,data:sessionToResponse(current)};
  if(current.status!=="active")throw new ChargingSessionError("This session cannot be ended",409);
  const endTime=new Date();
  const changes:Record<string,unknown>={endTime,status:"completed",duration:Math.max(0,(endTime.getTime()-current.startTime.getTime())/60000)};
  if(request.batteryLevelEnd!==undefined){changes.batteryLevel=request.batteryLevelEnd;changes.batteryLevelSource="user-reported";}
  if(request.stationRating!==undefined)changes.stationRating=request.stationRating;
  try {
    const ended=await ChargingSession.findOneAndUpdate({...filter,status:"active"},{$set:changes},{new:true});
    if(ended)return {success:true,data:sessionToResponse(ended)};
  } catch { /* Resolve a possible committed update below. */ }
  try {const readback=await ChargingSession.findOne(filter);if(readback?.status==="completed")return {success:true,data:sessionToResponse(readback)}}catch{}
  throw new ChargingSessionError("The end outcome is uncertain. Check this session again.",503);
}

export async function updateActiveSession(userId:string,request:UpdateActiveSessionRequest):Promise<{success:boolean;data:ChargingSessionType}> {
  await connectToDatabase();
  const session=await ChargingSession.findOneAndUpdate({userId,status:"active"},{$set:{batteryLevel:request.batteryLevel,batteryLevelSource:"user-reported"}},{new:true});
  if(!session)throw new ChargingSessionError("No active session found",404);
  return {success:true,data:sessionToResponse(session)};
}

/**
 * Get user's charging sessions with filters
 */
export async function getUserSessions(userId:string,request?:GetSessionsRequest):Promise<ChargingSessionType[]> {
  await connectToDatabase();
  const query:any={userId,...sessionScopeFilter(request?.scope??"real")};
  if(request?.filter==="this-month")query.startTime={$gte:lagosMonthStart(),$lt:lagosMonthEnd()};
  const limit=Math.min(100,request?.limit??(request?.filter==="recent"?5:20));
  const sessions=await ChargingSession.find(query).sort({startTime:-1,_id:-1}).skip(request?.offset??0).limit(limit).lean();
  return sessions.map(sessionToResponse);
}

export function sessionScopeFilter(scope:"real"|"demo") {
  const demoIds = getDemonstrationStationIds();
  // Also recognize legacy Demo IDs from the same stable authoritative source.
  return scope==="demo" ? {$or:[{stationProvenance:"demonstration"},{stationId:{$in:demoIds}}]} : {$and:[{stationProvenance:{$ne:"demonstration"}},{stationId:{$nin:demoIds}}]};
}

export async function getActiveSession(userId:string):Promise<ChargingSessionType|null> {
  await connectToDatabase();const session=await ChargingSession.findOne({userId,status:"active"}).lean();return session?sessionToResponse(session):null;
}

export async function getUserStats(userId:string,request?:{filter?:"all-time"|"this-month";scope?:"real"|"demo"}):Promise<UserStats> {
  await connectToDatabase();
  const period=request?.filter??"all-time",scope=request?.scope??"real";
  const query:any={userId,status:"completed",...sessionScopeFilter(scope)};
  if(period==="this-month")query.startTime={$gte:lagosMonthStart(),$lt:lagosMonthEnd()};
  const records=await ChargingSession.find(query).select("stationId startTime endTime duration energyDelivered totalCost metricProvenance currency status reportedEnergyKWh reportedCost reportedCurrency").lean();
  return {...aggregateSessionStats(records),period,scope};
}

export async function saveReportedSessionValues(userId: string, sessionId: string, values: ReportedSessionValues) {
  await connectToDatabase();
  if (!mongoose.isValidObjectId(sessionId)) throw new ChargingSessionError("Session not found", 404);
  const changes: Record<string, unknown> = { reportedAt: new Date() };
  if (values.reportedEnergyKWh !== undefined) changes.reportedEnergyKWh = values.reportedEnergyKWh;
  if (values.reportedCost !== undefined) { changes.reportedCost = values.reportedCost; changes.reportedCurrency = values.reportedCost === null ? null : values.reportedCurrency; }
  const record = await ChargingSession.findOneAndUpdate({ _id: sessionId, userId, status: { $in: ["active", "completed"] } }, { $set: changes }, { new: true, runValidators: true });
  if (!record) throw new ChargingSessionError("Session not found or cannot be updated", 404);
  return { success: true, data: sessionToResponse(record) };
}
