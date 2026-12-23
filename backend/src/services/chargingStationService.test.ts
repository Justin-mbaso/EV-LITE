import assert from "node:assert/strict";
import { test } from "node:test";
import { getCompanyStations, searchChargingStations } from "./chargingStationService.js";

test("configured demonstration listings keep stable IDs without ownership claims", async () => {
  const stations = await getCompanyStations("demo");
  assert.equal(stations.length, 10);
  assert.equal(new Set(stations.map((station) => station.id)).size, stations.length);
  for (const station of stations) {
    assert.match(station.id, /^evliter-/); // Legacy identifiers are intentionally preserved.
    assert.doesNotMatch(station.name, /^EvLiter\b|^EV-LITE\b/i);
    assert.match(station.name, /\(demo\)$/);
    assert.equal(station.listingStatus, "demonstration");
    assert.equal(station.isCompanyStation, false);
    assert.ok(station.location);
    assert.ok(Number.isFinite(station.location.lat) && station.location.lat >= -90 && station.location.lat <= 90);
    assert.ok(Number.isFinite(station.location.lng) && station.location.lng >= -180 && station.location.lng <= 180);
  }
});

test("search counts only actual company stations and keeps filtered demonstration listings", async () => {
  const result = await searchChargingStations({ location: "Enugu", connectorType: "CCS", scope: "demo" });
  assert.equal(result.companyStationsCount, 0);
  assert.ok(result.stations.length > 0);
  assert.ok(result.stations.every((station) => station.listingStatus === "demonstration"));
  assert.ok(result.stations.every((station) => station.connectorTypes.includes("CCS")));
});
