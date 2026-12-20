import assert from "node:assert/strict";
import { test } from "node:test";
import { AdvisorStationContextService, executeAdvisorTool } from "./evAdvisorTools.js";
import type { AdvisorVehicleContext } from "./trustedContextService.js";

const vehicleContext: AdvisorVehicleContext = {
  status: "available",
  vehicle: {
    identity: { make: "Tesla", model: "Model 3", year: 2023, confirmation: "owner-confirmed" },
    profileSpecifications: {
      batteryCapacityKWh: { value: 82, source: "owner-reviewed-profile", classification: "unspecified" },
      maxDcChargingPowerKw: { value: 250, source: "vehicle-catalogue" },
      connectorTypes: { value: ["CCS", "Type2"], source: "owner-reviewed-profile" },
    },
  },
};

test("station retrieval uses configured application listings without claiming live status", async () => {
  const output = JSON.parse(await executeAdvisorTool("search_company_stations", JSON.stringify({ query: "Enugu" }), vehicleContext)) as any;
  assert.equal(output.ok, true);
  assert.equal(output.listingType, "demonstration-listing; unverified station details");
  assert.equal(output.stations.length, 2);
  assert.match(output.stations[0].availability, /not reported/);
  assert.match(output.stations[0].source, /unverified/);
});

test("station cost uses only a listed tariff and leaves extra fees unknown", async () => {
  const output = JSON.parse(await executeAdvisorTool("calculate_station_cost", JSON.stringify({
    station: "Victoria Island charging location (demo)",
    energyKWh: 10,
  }), vehicleContext, undefined, "Estimate the listed energy charge for 10 kWh at Victoria Island.")) as any;
  assert.equal(output.ok, true);
  assert.equal(output.listedTariffNairaPerKWh, 165);
  assert.equal(output.listedEnergyChargeNaira, 1650);
  assert.equal(output.additionalFees, "unknown unless separately listed");
  assert.match(output.source, /tariff is unverified/);
});

test("missing listed station tariff does not produce a cost", async () => {
  const station = {
    id: "station-without-tariff",
    name: "Station Without Tariff",
    address: "Test address",
    location: { lat: 0, lng: 0 },
    connectorTypes: ["Type2"],
    isCompanyStation: true,
  };
  const output = JSON.parse(await executeAdvisorTool("calculate_station_cost", JSON.stringify({
    station: "Station Without Tariff",
    energyKWh: 0,
  }), vehicleContext, new AdvisorStationContextService(async () => [station]), "Estimate listed energy charge for 0 kWh.")) as any;
  assert.deepEqual(output, {
    ok: false,
    code: "TARIFF_UNAVAILABLE",
    message: "This configured station listing has no usable tariff.",
  });
});

test("calculation tools require values explicitly present in the current user message", async () => {
  const cost = JSON.parse(await executeAdvisorTool("calculate_station_cost", JSON.stringify({
    station: "Lekki",
    energyKWh: 20,
  }), vehicleContext, undefined, "How much would a charge cost?")) as any;
  assert.equal(cost.code, "ENERGY_AMOUNT_REQUIRED");

  const time = JSON.parse(await executeAdvisorTool("estimate_charging_time", JSON.stringify({
    station: "Lekki",
    chargerType: "DC",
    currentChargePercent: 20,
    targetChargePercent: 80,
  }), vehicleContext, undefined, "How long will it take to charge?")) as any;
  assert.equal(time.code, "CHARGE_LEVELS_REQUIRED");
});

test("compatibility distinguishes exact connector matches, no match, and unknown", async () => {
  const matched = JSON.parse(await executeAdvisorTool("check_vehicle_station_compatibility", JSON.stringify({ station: "Ikeja" }), vehicleContext)) as any;
  assert.equal(matched.connectorAssessment.status, "listed-connector-match");
  assert.deepEqual(matched.connectorAssessment.matchingConnectors, ["CCS", "Type2"]);
  assert.equal(matched.stationAvailability, "not reported");

  const noMatchContext: AdvisorVehicleContext = {
    ...vehicleContext,
    vehicle: {
      ...vehicleContext.vehicle!,
      profileSpecifications: { connectorTypes: { value: ["NACS"], source: "owner-reviewed-profile" } },
    },
  };
  const noMatch = JSON.parse(await executeAdvisorTool("check_vehicle_station_compatibility", JSON.stringify({ station: "Ikeja" }), noMatchContext)) as any;
  assert.equal(noMatch.connectorAssessment.status, "no-listed-connector-match");

  const unknownContext: AdvisorVehicleContext = {
    ...vehicleContext,
    vehicle: { ...vehicleContext.vehicle!, profileSpecifications: {} },
  };
  const unknown = JSON.parse(await executeAdvisorTool("check_vehicle_station_compatibility", JSON.stringify({ station: "Ikeja" }), unknownContext)) as any;
  assert.equal(unknown.connectorAssessment.status, "unknown");
});

test("charging-time estimate requires classified usable capacity and rates it as an estimate", async () => {
  const args = JSON.stringify({
    station: "Lekki",
    chargerType: "DC",
    currentChargePercent: 20,
    targetChargePercent: 80,
  });
  const userMessage = "Estimate the time from 20% to 80% at Lekki on DC.";
  const unavailable = JSON.parse(await executeAdvisorTool("estimate_charging_time", args, vehicleContext, undefined, userMessage)) as any;
  assert.equal(unavailable.code, "USABLE_CAPACITY_UNAVAILABLE");

  const knownUsableContext: AdvisorVehicleContext = {
    ...vehicleContext,
    vehicle: {
      ...vehicleContext.vehicle!,
      profileSpecifications: {
        batteryCapacityUsableKWh: { value: 75, source: "vehicle-catalogue" },
        maxDcChargingPowerKw: { value: 250, source: "vehicle-catalogue" },
        connectorTypes: { value: ["CCS"], source: "vehicle-catalogue" },
      },
    },
  };
  const estimated = JSON.parse(await executeAdvisorTool("estimate_charging_time", args, knownUsableContext, undefined, userMessage)) as any;
  assert.equal(estimated.ok, true);
  assert.equal(estimated.estimate, "simplified estimate, not a guaranteed real-world session duration");
  assert.equal(estimated.usableCapacityKWh, 75);
  assert.equal(estimated.stationRatedOutputKw, 75);
  assert.equal(estimated.calculationPowerKw, 75);
  assert.match(estimated.efficiencyAssumption, /90%/);
  assert.match(estimated.caveat, /not live delivered power/);
});

test("no vehicle and invalid tool inputs are explicit; unsupported injected tools have no effect", async () => {
  const noVehicle = JSON.parse(await executeAdvisorTool("get_registered_vehicle", "{}", { status: "none" })) as any;
  assert.equal(noVehicle.code, "NO_REGISTERED_VEHICLE");

  const invalid = JSON.parse(await executeAdvisorTool("calculate_station_cost", JSON.stringify({ station: "Lekki", energyKWh: 12, userId: "other" }), vehicleContext)) as any;
  assert.equal(invalid.code, "INVALID_TOOL_ARGUMENTS");

  let stationReads = 0;
  const stationContext = new AdvisorStationContextService(async () => {
    stationReads += 1;
    return [];
  });
  const injected = JSON.parse(await executeAdvisorTool("delete_vehicle", "{}", vehicleContext, stationContext)) as any;
  assert.equal(injected.code, "UNSUPPORTED_TOOL");
  assert.equal(stationReads, 0);
});

test("tool argument parsing rejects non-object JSON safely", async () => {
  const result = JSON.parse(await executeAdvisorTool("get_registered_vehicle", "null", vehicleContext)) as any;
  assert.equal(result.code, "INVALID_TOOL_ARGUMENTS");
});
