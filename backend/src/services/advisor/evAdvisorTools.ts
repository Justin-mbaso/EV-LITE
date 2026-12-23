import { z } from "zod";
import type { ChargingStation } from "../../schemas/chargingStations.js";
import { getCompanyStations } from "../chargingStationService.js";
import { calculateChargingTime } from "../carAdvisorService.js";
import type { AdvisorVehicleContext } from "./trustedContextService.js";

const stationQuerySchema = z.object({
  query: z.string().trim().min(1).max(120),
}).strict();

const costArgumentsSchema = z.object({
  station: z.string().trim().min(1).max(120),
  energyKWh: z.number().finite().min(0).max(500),
}).strict();

const chargeTimeArgumentsSchema = z.object({
  station: z.string().trim().min(1).max(120),
  chargerType: z.enum(["AC", "DC"]),
  currentChargePercent: z.number().finite().min(0).max(100),
  targetChargePercent: z.number().finite().min(0).max(100),
}).strict().superRefine((value, context) => {
  if (value.targetChargePercent <= value.currentChargePercent) {
    context.addIssue({
      code: "custom",
      path: ["targetChargePercent"],
      message: "Target charge must be above current charge",
    });
  }
});

const compatibilityArgumentsSchema = z.object({
  station: z.string().trim().min(1).max(120),
}).strict();

export interface AdvisorToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

const objectParameters = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

export const ADVISOR_TOOLS: AdvisorToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "get_registered_vehicle",
      description: "Read the authenticated user's saved primary vehicle context. Use this for vehicle-specific questions. It has no arguments and never changes data.",
      parameters: objectParameters({}),
    },
  },
  {
    type: "function",
    function: {
      name: "search_company_stations",
      description: "Read configured demonstration station listings by name or city. Names, locations and attributes are unverified examples, not live operational data. Do not claim a station exists or is open.",
      parameters: objectParameters({ query: { type: "string", minLength: 1, maxLength: 120 } }),
    },
  },
  {
    type: "function",
    function: {
      name: "calculate_station_cost",
      description: "Calculate energy charge from an explicitly user-stated kWh amount and an actual listed station tariff. Do not infer energy from battery capacity or charging-session records. Extra fees are unknown unless recorded.",
      parameters: objectParameters({
        station: { type: "string", minLength: 1, maxLength: 120 },
        energyKWh: { type: "number", minimum: 0, maximum: 500 },
      }),
    },
  },
  {
    type: "function",
    function: {
      name: "estimate_charging_time",
      description: "Make a rough, explicitly labeled charging-time estimate using a known usable battery capacity, vehicle AC/DC limit, station listed rated output, and stated current/target percentages. Never substitute generic capacity for usable capacity. The calculation uses the existing 90% efficiency assumption and does not represent live charger telemetry.",
      parameters: objectParameters({
        station: { type: "string", minLength: 1, maxLength: 120 },
        chargerType: { type: "string", enum: ["AC", "DC"] },
        currentChargePercent: { type: "number", minimum: 0, maximum: 100 },
        targetChargePercent: { type: "number", minimum: 0, maximum: 100 },
      }),
    },
  },
  {
    type: "function",
    function: {
      name: "check_vehicle_station_compatibility",
      description: "Compare the saved primary vehicle's known connector types with a demonstration station listing. A match is illustrative only; do not claim real-world compatibility or availability.",
      parameters: objectParameters({ station: { type: "string", minLength: 1, maxLength: 120 } }),
    },
  },
];

type StationReader = () => Promise<ChargingStation[]>;

function normalizeConnector(value: string): string {
  const normalized = value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "");
  const aliases: Record<string, string> = {
    iec621962: "type2",
    type2: "type2",
    iec621961: "type1",
    type1: "type1",
    chademo: "chademo",
    ccs: "ccs",
    ccs1: "ccs1",
    ccs2: "ccs2",
    gbt: "gbt",
    nacs: "nacs",
  };
  return aliases[normalized] ?? normalized;
}

function resolveStations(query: string, stations: ChargingStation[]) {
  const normalizedQuery = query.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (!normalizedQuery) return [];
  const exact = stations.filter((station) =>
    station.id === query ||
    station.name.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "") === normalizedQuery
  );
  const matches = exact.length > 0
    ? exact
    : stations.filter((station) => {
        const name = station.name.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "");
        const address = station.address.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, "");
        return name.includes(normalizedQuery) || address.includes(normalizedQuery);
      });
  return matches;
}

/** Read-only adapter over the same demonstration listings used by the stations API. */
export class AdvisorStationContextService {
  // This legacy tool's response contract explicitly describes demonstration listings.
  // Genuine installations use the provenance-aware station discovery API.
  constructor(private readonly readStations: StationReader = () => getCompanyStations("demo")) {}

  async find(query: string): Promise<ChargingStation[]> {
    return resolveStations(query, await this.readStations());
  }
}

const defaultStationContextService = new AdvisorStationContextService();

function publicStation(station: ChargingStation) {
  return {
    name: station.name,
    listingStatus: station.listingStatus ?? "unverified",
    address: station.address,
    connectorTypes: station.connectorTypes,
    ...(typeof station.powerOutput === "number" ? { ratedOutputKw: station.powerOutput } : {}),
    ...(typeof station.pricePerKWh === "number" ? { listedTariffNairaPerKWh: station.pricePerKWh } : {}),
    ...(station.operatingHours ? { listedOperatingHours: station.operatingHours } : {}),
    ...(station.amenities?.length ? { listedAmenities: station.amenities } : {}),
    availability: "not reported by the configured station listing",
    source: "EV-LITE demonstration listing; station details and operation are unverified",
  };
}

function getVehicleValue(
  context: AdvisorVehicleContext,
  key: "batteryCapacityUsableKWh" | "maxAcChargingPowerKw" | "maxDcChargingPowerKw"
) {
  const profileValue = context.vehicle?.profileSpecifications[key];
  if (profileValue && typeof profileValue.value === "number") return profileValue;
  const catalogueValue = context.vehicle?.catalogueVariant?.specifications[key];
  return typeof catalogueValue === "number" && Number.isFinite(catalogueValue) && catalogueValue > 0
    ? { value: catalogueValue, source: "vehicle-catalogue" as const }
    : undefined;
}

function getVehicleConnectors(context: AdvisorVehicleContext): { values: string[]; source: string } | undefined {
  const profileConnectors = context.vehicle?.profileSpecifications.connectorTypes;
  if (profileConnectors && Array.isArray(profileConnectors.value) && profileConnectors.value.length > 0) {
    return { values: profileConnectors.value, source: profileConnectors.source };
  }
  const catalogueConnectors = context.vehicle?.catalogueVariant?.connectors
    .map((connector) => connector.originalLabel || connector.standard)
    .filter(Boolean);
  return catalogueConnectors?.length
    ? { values: catalogueConnectors, source: "vehicle-catalogue" }
    : undefined;
}

function connectorCompatibility(context: AdvisorVehicleContext, station: ChargingStation) {
  const vehicle = getVehicleConnectors(context);
  const stationConnectors = station.connectorTypes.filter((value) => value.trim());
  if (!vehicle || stationConnectors.length === 0) {
    return { status: "unknown" as const, explanation: "Connector information is incomplete." };
  }
  const matches = vehicle.values.filter((connector) =>
    stationConnectors.some((stationConnector) => normalizeConnector(connector) === normalizeConnector(stationConnector))
  );
  return matches.length > 0
    ? {
        status: "listed-connector-match" as const,
        matchingConnectors: matches,
        vehicleConnectorSource: vehicle.source,
        explanation: "The saved vehicle and station listing share a connector label. This does not confirm live charger operation or availability.",
      }
    : {
        status: "no-listed-connector-match" as const,
        vehicleConnectorSource: vehicle.source,
        explanation: "No exact connector label is shared by the saved vehicle and this station listing. This may reflect incomplete or differently specified connector data.",
      };
}

function serialize(value: unknown): string {
  return JSON.stringify(value);
}

function explicitQuantities(message: string, unit: "kwh" | "%"): number[] {
  if (!message) return [];
  const pattern = unit === "%" ? /(\d+(?:\.\d+)?)\s*%/g : /(\d+(?:\.\d+)?)\s*k\s*wh\b/gi;
  return [...message.matchAll(pattern)].map((match) => Number(match[1])).filter(Number.isFinite);
}

function chargerTypeMentioned(message: string, chargerType: "AC" | "DC"): boolean {
  const mentions = [...message.matchAll(/\b(AC|DC)\b/gi)].map((match) => match[1]?.toUpperCase());
  return mentions.length === 1 && mentions[0] === chargerType;
}

function connectorChargerType(connector: string): "AC" | "DC" | undefined {
  const normalized = normalizeConnector(connector);
  if (normalized === "type1" || normalized === "type2") return "AC";
  if (["ccs", "ccs1", "ccs2", "chademo"].includes(normalized)) return "DC";
  return undefined;
}

export async function executeAdvisorTool(
  name: string,
  rawArguments: string,
  context: AdvisorVehicleContext,
  stationContext: AdvisorStationContextService = defaultStationContextService,
  currentUserMessage = ""
): Promise<string> {
  if (rawArguments.length > 4000) {
    return serialize({ ok: false, code: "INVALID_TOOL_ARGUMENTS", message: "Tool arguments exceeded the safe size limit." });
  }
  let parsedArguments: unknown;
  try {
    parsedArguments = rawArguments ? JSON.parse(rawArguments) : {};
  } catch {
    return serialize({ ok: false, code: "INVALID_TOOL_ARGUMENTS", message: "Tool arguments were not valid JSON. Ask the user for clarification." });
  }
  if (parsedArguments === null || typeof parsedArguments !== "object" || Array.isArray(parsedArguments)) {
    return serialize({ ok: false, code: "INVALID_TOOL_ARGUMENTS", message: "Tool arguments must be an object." });
  }

  if (name === "get_registered_vehicle") {
    if (Object.keys(parsedArguments).length > 0) {
      return serialize({ ok: false, code: "INVALID_TOOL_ARGUMENTS", message: "This read-only tool accepts no arguments." });
    }
    return context.status === "available"
      ? serialize({ ok: true, vehicle: context.vehicle })
      : serialize({ ok: false, code: context.status === "none" ? "NO_REGISTERED_VEHICLE" : "VEHICLE_CONTEXT_UNAVAILABLE", message: context.status === "none" ? "No registered primary vehicle is available; general EV questions remain supported." : context.note ?? "Vehicle context is temporarily unavailable; do not infer profile details." });
  }

  if (name === "search_company_stations") {
    const input = stationQuerySchema.safeParse(parsedArguments);
    if (!input.success) return serialize({ ok: false, code: "INVALID_TOOL_ARGUMENTS", message: "Provide a station name or location query." });
    const matches = await stationContext.find(input.data.query);
    return serialize({
      ok: true,
      listingType: "demonstration-listing; unverified station details",
      stations: matches.slice(0, 8).map(publicStation),
      totalMatches: matches.length,
      ...(matches.length === 0 ? { message: "No configured listing matched that query." } : {}),
    });
  }

  if (name === "calculate_station_cost") {
    const input = costArgumentsSchema.safeParse(parsedArguments);
    if (!input.success) return serialize({ ok: false, code: "INVALID_TOOL_ARGUMENTS", message: "Provide one station and an explicitly stated energy amount from 0 to 500 kWh." });
    const statedEnergy = explicitQuantities(currentUserMessage, "kwh");
    if (statedEnergy.length !== 1 || statedEnergy[0] !== input.data.energyKWh) {
      return serialize({ ok: false, code: "ENERGY_AMOUNT_REQUIRED", message: "Ask the user to state the requested energy amount in kWh; do not infer it." });
    }
    const matches = await stationContext.find(input.data.station);
    if (matches.length !== 1) {
      return serialize({ ok: false, code: matches.length ? "AMBIGUOUS_STATION" : "STATION_NOT_FOUND", matches: matches.slice(0, 5).map(publicStation) });
    }
    const station = matches[0]!;
    if (typeof station.pricePerKWh !== "number" || !Number.isFinite(station.pricePerKWh) || station.pricePerKWh < 0) {
      return serialize({ ok: false, code: "TARIFF_UNAVAILABLE", message: "This configured station listing has no usable tariff." });
    }
    const energyCharge = input.data.energyKWh * station.pricePerKWh;
    return serialize({
      ok: true,
      station: station.name,
      energyKWh: input.data.energyKWh,
      listedTariffNairaPerKWh: station.pricePerKWh,
      listedEnergyChargeNaira: Number(energyCharge.toFixed(2)),
      additionalFees: "unknown unless separately listed",
      source: "demonstration listing; tariff is unverified and not a real price quote",
    });
  }

  if (name === "check_vehicle_station_compatibility") {
    const input = compatibilityArgumentsSchema.safeParse(parsedArguments);
    if (!input.success) return serialize({ ok: false, code: "INVALID_TOOL_ARGUMENTS", message: "Provide a station name." });
    if (context.status !== "available" || !context.vehicle) {
      return serialize({ ok: false, code: context.status === "none" ? "NO_REGISTERED_VEHICLE" : "VEHICLE_CONTEXT_UNAVAILABLE", message: "A saved primary vehicle is required to determine compatibility." });
    }
    const matches = await stationContext.find(input.data.station);
    if (matches.length !== 1) {
      return serialize({ ok: false, code: matches.length ? "AMBIGUOUS_STATION" : "STATION_NOT_FOUND", matches: matches.slice(0, 5).map(publicStation) });
    }
    const station = matches[0]!;
    return serialize({
      ok: true,
      vehicle: context.vehicle.identity,
      station: publicStation(station),
      connectorAssessment: connectorCompatibility(context, station),
      stationAvailability: "not reported",
    });
  }

  if (name === "estimate_charging_time") {
    const input = chargeTimeArgumentsSchema.safeParse(parsedArguments);
    if (!input.success) return serialize({ ok: false, code: "INVALID_TOOL_ARGUMENTS", message: "Provide a station, AC or DC charger type, and current/target charge percentages; target must be higher." });
    const statedChargeLevels = explicitQuantities(currentUserMessage, "%");
    if (
      statedChargeLevels.length !== 2 ||
      statedChargeLevels[0] !== input.data.currentChargePercent ||
      statedChargeLevels[1] !== input.data.targetChargePercent
    ) {
      return serialize({ ok: false, code: "CHARGE_LEVELS_REQUIRED", message: "Ask the user for explicit current and target charge percentages; do not assume them." });
    }
    if (!chargerTypeMentioned(currentUserMessage, input.data.chargerType)) {
      return serialize({ ok: false, code: "CHARGER_TYPE_REQUIRED", message: "Ask whether the user wants an AC or DC estimate." });
    }
    if (context.status !== "available" || !context.vehicle) {
      return serialize({ ok: false, code: context.status === "none" ? "NO_REGISTERED_VEHICLE" : "VEHICLE_CONTEXT_UNAVAILABLE", message: "A saved primary vehicle is required for this vehicle-specific estimate." });
    }
    const matches = await stationContext.find(input.data.station);
    if (matches.length !== 1) {
      return serialize({ ok: false, code: matches.length ? "AMBIGUOUS_STATION" : "STATION_NOT_FOUND", matches: matches.slice(0, 5).map(publicStation) });
    }
    const station = matches[0]!;
    const stationTypeConnectors = station.connectorTypes.filter((connector) => connectorChargerType(connector) === input.data.chargerType);
    if (stationTypeConnectors.length === 0) {
      return serialize({ ok: false, code: "STATION_CHARGER_TYPE_UNKNOWN", message: `The listing does not establish a ${input.data.chargerType} connector for this station.` });
    }
    const vehicleConnectors = getVehicleConnectors(context);
    if (!vehicleConnectors) {
      return serialize({ ok: false, code: "VEHICLE_CONNECTORS_UNAVAILABLE", message: "The saved vehicle's connector types are unknown, so a station-specific charging estimate cannot be established." });
    }
    const connectorMatch = vehicleConnectors.values.some((connector) =>
      stationTypeConnectors.some((stationConnector) => normalizeConnector(connector) === normalizeConnector(stationConnector))
    );
    if (!connectorMatch) {
      return serialize({ ok: false, code: "NO_LISTED_CONNECTOR_MATCH", message: "The station and vehicle listing do not show a matching connector for the requested charger type." });
    }
    const battery = getVehicleValue(context, "batteryCapacityUsableKWh");
    const vehiclePower = getVehicleValue(context, input.data.chargerType === "AC" ? "maxAcChargingPowerKw" : "maxDcChargingPowerKw");
    if (!battery || typeof battery.value !== "number") {
      return serialize({ ok: false, code: "USABLE_CAPACITY_UNAVAILABLE", message: "A usable battery capacity is not recorded. A generic capacity with unknown classification cannot be used for this estimate." });
    }
    if (!vehiclePower || typeof vehiclePower.value !== "number" || typeof station.powerOutput !== "number" || station.powerOutput <= 0) {
      return serialize({ ok: false, code: "CHARGING_POWER_UNAVAILABLE", message: "The vehicle charging limit or station rated output needed for this estimate is unavailable." });
    }
    const effectiveListedPowerKw = Math.min(vehiclePower.value, station.powerOutput);
    const estimate = await calculateChargingTime({
      batteryCapacityKWh: battery.value,
      currentChargePercent: input.data.currentChargePercent,
      targetChargePercent: input.data.targetChargePercent,
      chargerPowerKw: effectiveListedPowerKw,
      chargerType: input.data.chargerType,
      efficiency: 0.9,
    });
    return serialize({
      ok: true,
      estimate: "simplified estimate, not a guaranteed real-world session duration",
      station: station.name,
      usableCapacityKWh: battery.value,
      capacitySource: battery.source,
      chargerType: input.data.chargerType,
      stationRatedOutputKw: station.powerOutput,
      vehicleMaximumInputPowerKw: vehiclePower.value,
      calculationPowerKw: effectiveListedPowerKw,
      efficiencyAssumption: "90% from the existing EV-LITE calculator",
      estimatedTimeMinutes: estimate.estimatedTimeMinutes,
      estimatedEnergyNeededKWh: estimate.energyNeededKWh,
      connectorAssessment: connectorCompatibility(context, station),
      caveat: "Station output is a listed rating, not live delivered power; charging curves, temperature, shared stalls, and vehicle conditions can change actual time.",
    });
  }

  return serialize({ ok: false, code: "UNSUPPORTED_TOOL", message: "This tool is not available." });
}
