import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { afdcTesla2023Provider } from "./afdcTesla2023Provider.js";

describe("AFDC 2023 Tesla Model 3 catalogue records", () => {
  it("returns explicit U.S. AWD and RWD groupings without assigning trims", async () => {
    const candidates = await afdcTesla2023Provider.search({
      make: "Tesla",
      model: "Model 3",
      year: 2023,
    });

    assert.deepEqual(candidates.map(({ identity }) => identity.drivetrain), ["AWD", "RWD"]);
    assert.ok(candidates.every(({ identity }) => identity.markets.includes("US")));
    assert.ok(candidates.every(({ identity }) => identity.trim === undefined));
  });

  it("keeps the source capacity unclassified and does not invent connectors or images", async () => {
    const [awd, rwd] = await afdcTesla2023Provider.search({
      make: "Tesla",
      model: "Model 3",
      year: 2023,
      market: "US",
    });

    assert.equal(awd?.specifications.batteryCapacityKWh, 84);
    assert.equal(awd?.specifications.batteryCapacityGrossKWh, undefined);
    assert.equal(awd?.specifications.batteryCapacityUsableKWh, undefined);
    assert.equal(awd?.specifications.maxAcChargingPowerKw, 11.5);
    assert.equal(awd?.specifications.maxDcChargingPowerKw, 250);
    assert.deepEqual(awd?.connectors, []);
    assert.deepEqual(awd?.images, []);

    assert.equal(rwd?.specifications.batteryCapacityKWh, 60.9);
    assert.equal(rwd?.specifications.batteryCapacityGrossKWh, undefined);
    assert.equal(rwd?.specifications.batteryCapacityUsableKWh, undefined);
    assert.equal(rwd?.specifications.maxAcChargingPowerKw, undefined);
    assert.equal(rwd?.specifications.maxDcChargingPowerKw, 250);
    assert.deepEqual(rwd?.connectors, []);
    assert.deepEqual(rwd?.images, []);
  });

  it("filters by requested drivetrain and never returns a U.S. record for another market", async () => {
    const awd = await afdcTesla2023Provider.search({
      make: "tesla",
      model: "model-3",
      year: 2023,
      drivetrain: "awd",
      market: "US",
    });
    const nonUs = await afdcTesla2023Provider.search({
      make: "Tesla",
      model: "Model 3",
      year: 2023,
      market: "NG",
    });

    assert.equal(awd.length, 1);
    assert.equal(awd[0]?.identity.drivetrain, "AWD");
    assert.deepEqual(nonUs, []);
  });
});
