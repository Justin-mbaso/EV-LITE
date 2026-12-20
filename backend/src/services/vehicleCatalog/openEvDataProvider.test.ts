import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { VehicleSpecificationLookup } from "../../schemas/vehicleSpecifications.js";
import { createVehicleProfileRequestSchema } from "../../schemas/vehicles.js";
import {
  findOpenEvCandidates,
  normaliseOpenEvVehicle,
  parseOpenEvDataset,
} from "./openEvDataProvider.js";

describe("OpenEV Data normalisation", () => {
  it("keeps gross and net battery capacities distinct and preserves connector kind", () => {
    const result = normaliseOpenEvVehicle({
      id: "model-a-2024",
      make: { name: "Example Motors" },
      model: { name: "E-One" },
      trim: { name: "Long Range" },
      year: 2024,
      markets: ["US"],
      battery: {
        pack_capacity_kwh_gross: 82.1,
        pack_capacity_kwh_net: 77.4,
      },
      charging: {
        ac: { max_power_kw: 11 },
        dc: { max_power_kw: 175 },
      },
      charge_ports: [
        { connector: "CCS2", kind: "combo" },
        { connector: "Type 2", kind: "ac_only" },
      ],
    });

    assert.ok(result);
    assert.equal(result.specifications.batteryCapacityGrossKWh, 82.1);
    assert.equal(result.specifications.batteryCapacityUsableKWh, 77.4);
    assert.equal(result.specifications.batteryCapacityKWh, undefined);
    assert.equal(result.specifications.maxAcChargingPowerKw, 11);
    assert.equal(result.specifications.maxDcChargingPowerKw, 175);
    assert.deepEqual(result.connectors.map(({ standard, kind }) => ({ standard, kind })), [
      { standard: "ccs2", kind: "combo" },
      { standard: "type_2", kind: "ac_only" },
    ]);
  });

  it("keeps legacy unclassified capacity unclassified", () => {
    const result = normaliseOpenEvVehicle({
      unique_code: "legacy-vehicle",
      brand: "Example Motors",
      model: "E-One",
      variant: "Standard",
      year: 2023,
      battery: { capacity_kwh: 64 },
      connectors: ["Type 2", "CCS2"],
      range: { wltp: { km: 420 } },
    });

    assert.ok(result);
    assert.equal(result.specifications.batteryCapacityKWh, 64);
    assert.equal(result.specifications.batteryCapacityGrossKWh, undefined);
    assert.equal(result.specifications.batteryCapacityUsableKWh, undefined);
    assert.deepEqual(result.specifications.ratedRange, [{ km: 420, cycle: "wltp" }]);
    assert.deepEqual(result.connectors.map(({ kind }) => kind), ["unknown", "unknown"]);
  });

  it("filters variants by normalized identity and requested details", () => {
    const parsed = parseOpenEvDataset({
      version: "fixture",
      vehicles: [
        { id: "us", make: "Example Motors", model: "E-One", trim: "Long Range", year: 2024, markets: ["US"] },
        { id: "eu", make: "Example Motors", model: "E-One", trim: "Standard", year: 2024, markets: ["DE"] },
        { id: "other-year", make: "Example Motors", model: "E-One", trim: "Long Range", year: 2023 },
      ],
    });
    const query: VehicleSpecificationLookup = {
      make: " example motors ",
      model: "E One",
      year: 2024,
      trim: "Long-Range",
      market: "US",
    };

    const candidates = findOpenEvCandidates(parsed.records, query);
    assert.equal(candidates.length, 1);
    assert.equal(candidates[0]?.providerRecordId, "us");
  });

  it("rejects unsupported dataset response shapes", () => {
    assert.throws(
      () => parseOpenEvDataset({ records: [] }),
      /unsupported structure/
    );
  });

  it("accepts catalogue connector standards in profile validation", () => {
    const parsed = createVehicleProfileRequestSchema.safeParse({
      make: "Example Motors",
      model: "E-One",
      year: 2024,
      confirmed: true,
      supportedConnectorTypes: ["Type2", "CCS2", "NACS"],
    });

    assert.equal(parsed.success, true);
  });
});
