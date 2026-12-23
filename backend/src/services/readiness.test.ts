import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseOpenEvDataset, findOpenEvCandidates, OPEN_EV_DATASET_URL } from "./vehicleCatalog/openEvDataProvider.js";
import { vehicleIdentityOptions } from "./vehicleCatalog/identityOptions.js";
import { catalogueRecognition, decodeVpicVIN } from "./vehicleCatalog/recognition.js";
import { getCompanyStations, searchChargingStations } from "./chargingStationService.js";
import { reportedSessionValuesSchema, chargingSessionSchema } from "../schemas/chargingSession.js";
import { ChargingSession } from "../models/ChargingSession.js";
import { sessionToResponse } from "./chargingSessionService.js";
import { aggregateSessionStats } from "./chargingStatistics.js";
import { connectorCompatibility } from "./chargingIntegrity.js";
import { NIGERIAN_STATIONS, STATION_RESEARCH_DISPOSITIONS, canonicalStationId } from "../data/nigerianStations.js";
import { chargingStationSchema } from "../schemas/chargingStations.js";

const fixture = JSON.parse(readFileSync(new URL("./vehicleCatalog/fixtures/open-ev-configurations.json", import.meta.url), "utf8"));
const dataset = parseOpenEvDataset(fixture);
assert.equal(dataset.records.length, 20);
for (const record of dataset.records) {
  test(`catalogue configuration: ${record.identity.make} ${record.identity.model} ${record.identity.year}`, () => {
    const query = { make: record.identity.make.toUpperCase(), model: record.identity.model, year: record.identity.year };
    const matches = findOpenEvCandidates(dataset.records, query);
    assert.ok(matches.some(match => match.providerRecordId === record.providerRecordId));
    const options = vehicleIdentityOptions(dataset.records, query);
    assert.ok(options.models.includes(record.identity.model));
    assert.ok(options.years.includes(record.identity.year));
    assert.ok(options.configurations.some(candidate => candidate.key.endsWith(record.providerRecordId)));
    assert.equal(record.datasetLicense, "CDLA-Permissive-2.0");
    assert.equal(record.providerVersion, "v1.24.0");
    const identified = catalogueRecognition(matches, query)!;
    assert.equal(identified.year, query.year);
    assert.equal(identified.imagePath, undefined);
    // A gross/usable value never becomes a generic or differently classified capacity.
    assert.equal(identified.charging?.capacityKWh ?? null, matches.length === 1 ? record.specifications.batteryCapacityKWh ?? null : null);
  });
}

test("dependent suggestions do not leak another make's models or invent a missing year/trim", () => {
  const options = vehicleIdentityOptions(dataset.records, { make: "BYD", model: "Dolphin", year: 1900 });
  assert.ok(options.models.includes("Dolphin"));
  assert.ok(!options.models.includes("Cybertruck"));
  assert.deepEqual(options.trims, []);
  assert.deepEqual(options.configurations, []);
  assert.deepEqual(findOpenEvCandidates(dataset.records, { make: "Unknown", model: "Unknown", year: 2023 }), []);
  assert.match(OPEN_EV_DATASET_URL, /v1\.24\.0\/open-ev-data-v1\.24\.0\.json$/);
});

const nigeriaFixture = parseOpenEvDataset(JSON.parse(readFileSync(new URL("./vehicleCatalog/fixtures/nigeria-configurations.json", import.meta.url), "utf8")));
assert.equal(nigeriaFixture.records.length, 20);
assert.ok(new Set(nigeriaFixture.records.map(record => record.identity.make)).size >= 10);
for (const record of nigeriaFixture.records) {
  test(`Nigeria import regression: ${record.identity.make} ${record.identity.model} ${record.identity.year} ${record.identity.trim}`, () => {
    const query = { make: record.identity.make.toLowerCase(), model: record.identity.model.replace(/\s/g, "-"), year: record.identity.year };
    assert.ok(findOpenEvCandidates(nigeriaFixture.records, query).some(candidate => candidate.providerRecordId === record.providerRecordId));
    assert.equal(record.datasetLicense, "CDLA-Permissive-2.0");
  });
}
test("Geely Xingyuan is a model alias, never permission to replace Base with Max specifications", () => {
  const base = nigeriaFixture.records.find(record => record.identity.make === "Geely")!;
  const matches = findOpenEvCandidates(nigeriaFixture.records, { make: "geely", model: "Xingyuan", year: 2025 });
  assert.ok(matches.some(record => record.providerRecordId === base.providerRecordId));
  assert.deepEqual(findOpenEvCandidates(nigeriaFixture.records, { make: "Geely", model: "EX2", year: 2025, trim: "Max" }), []);
  assert.deepEqual(vehicleIdentityOptions(nigeriaFixture.records, { make: "Geely", model: "Xingyuan" }).years, [2025]);
});
test("manufacturer abbreviations retain catalogue identities without changing variants", () => {
  assert.ok(findOpenEvCandidates(nigeriaFixture.records, { make: "MG", model: "MG4", year: nigeriaFixture.records.find(record => record.identity.model === "MG4")!.identity.year }).length > 0);
  assert.ok(vehicleIdentityOptions(nigeriaFixture.records, { make: "VW" }).models.includes("ID.4"));
});
test("ambiguous configurations do not silently select battery, drivetrain or connectors", () => {
  const first = dataset.records[0]!;
  const second = { ...first, providerRecordId: "other-configuration", specifications: { batteryCapacityKWh: 999 } };
  const result = catalogueRecognition([first, second], first.identity)!;
  assert.equal(result.drivetrain, null);
  assert.equal(result.charging?.capacityKWh, null);
  assert.deepEqual(result.connectorTypes, []);
});
test("vPIC accepts a complete registry identity and leaves specifications unknown", async () => {
  const fetcher = async () => new Response(JSON.stringify({ Results: [{ ErrorCode: "0", Make: "TEST MAKE", Model: "TEST MODEL", ModelYear: "2023", Trim: "" }] }));
  const result = await decodeVpicVIN("SYNTHETICVIN123456", fetcher as typeof fetch);
  assert.equal(result?.year, 2023);
  assert.equal(result?.charging, undefined);
  assert.deepEqual(result?.connectorTypes, []);
  assert.equal(await decodeVpicVIN("SYNTHETICVIN123456", (async () => new Response(JSON.stringify({ Results: [{ ErrorCode: "6", Make: "TEST" }] }))) as typeof fetch), null);
});
test("real station registry stays separate from stable demonstration records", async () => {
  const real = await getCompanyStations("real"), demo = await getCompanyStations("demo");
  assert.equal(real.length, 22);
  assert.equal(demo.length, 10);
  assert.equal(new Set([...real, ...demo].map(station => station.id)).size, real.length + demo.length);
  for (const station of real) {
    assert.notEqual(station.listingStatus, "demonstration");
    if (station.id === "ng-qoray-ilupeju") {
      assert.equal(station.locationEvidence?.source, "operator-plus-code");
      assert.equal(station.locationEvidence?.precision, "site");
      assert.ok(station.location && station.location.lat > 6 && station.location.lng > 3);
    } else {
      assert.equal(station.location, null);
      assert.equal(station.navigationEligible, false);
    }
    assert.equal(station.realtimeAvailability, undefined);
    assert.ok(chargingStationSchema.safeParse(station).success);
    assert.ok(station.verification?.sources.length);
  }
  const filtered = await searchChargingStations({ location: "Nigeria", connectorType: "All Types", maxDistance: 10, coordinates: { lat: 6.5, lng: 3.4 } });
  assert.ok(filtered.stations.every(station => station.id === "ng-qoray-ilupeju" && typeof station.distance === "number"), "unlocated installations never acquire invented distances");
});

test("research dispositions, aliases and hardware remain conservative and traceable", () => {
  assert.equal(STATION_RESEARCH_DISPOSITIONS.length, 52);
  assert.equal(STATION_RESEARCH_DISPOSITIONS.filter(record => record.disposition === "hold").length, 26);
  assert.equal(STATION_RESEARCH_DISPOSITIONS.filter(record => record.disposition === "restricted").length, 4);
  assert.equal(canonicalStationId("cass-wuse-2"), "ng-possible-evs-abuja");
  assert.equal(canonicalStationId("qoray-sheraton"), "ng-qoray-mobolaji-bank-anthony");
  assert.ok(!NIGERIAN_STATIONS.some(station => station.id === "ng-qoray-awolowo"));
  assert.equal(NIGERIAN_STATIONS.filter(station => station.location).length, 1);
  for (const station of NIGERIAN_STATIONS) {
    assert.equal(station.verification?.entranceVerified, false);
    assert.equal(station.verification?.access === "restricted", false);
    assert.equal(station.manualSessionEligible, true);
    const link = new URL(station.externalDirectionsUrl!);
    assert.equal(link.searchParams.get("api"), "1");
    assert.equal(link.searchParams.get("origin"), null);
    assert.equal(link.searchParams.get("dir_action"), "navigate");
    if (station.hardware?.some(item => item.unclassifiedConnectors.some(label => label.includes("Tesla")))) assert.ok(!station.connectorTypes.includes("NACS"));
    if (new Set(station.hardware?.map(item => item.publishedPriceNgnPerKWh)).size > 1) assert.equal(station.pricePerKWh, undefined);
  }
});
test("connector-category filters include listed subtypes without claiming compatibility", async () => {
  const ccs = await searchChargingStations({ location: "Nigeria", connectorType: "CCS" });
  assert.ok(ccs.stations.length > 0);
  assert.ok(ccs.stations.every(station => station.connectorTypes.some(type => type.startsWith("CCS"))));
  const type1 = await searchChargingStations({ location: "Nigeria", connectorType: "Type1" });
  assert.ok(type1.stations.every(station => station.connectorTypes.includes("Type1")));
  assert.equal(connectorCompatibility(["CCS1"], "CCS2"), "incompatible");
});
test("GB/T AC and DC and distinct CCS plugs cannot become false matches", () => {
  assert.equal(connectorCompatibility(["GB/T AC"], "GB/T DC"), "incompatible");
  assert.equal(connectorCompatibility(["GB/T AC"], "GB/T AC"), "compatible");
  assert.equal(connectorCompatibility(["GB/T"], "GB/T DC"), "unknown");
  assert.equal(connectorCompatibility(["CCS1"], "CCS2"), "incompatible");
});
test("owner readings accept real zero/clearing and reject telemetry or missing currency", () => {
  assert.ok(reportedSessionValuesSchema.safeParse({ reportedEnergyKWh: 0, reportedCost: 0, reportedCurrency: "NGN" }).success);
  assert.ok(reportedSessionValuesSchema.safeParse({ reportedEnergyKWh: null, reportedCost: null }).success);
  for (const body of [{}, { reportedCost: 10 }, { reportedEnergyKWh: -1 }, { reportedEnergyKWh: Infinity }, { reportedEnergyKWh: 2, metricProvenance: "charger-telemetry" }]) assert.equal(reportedSessionValuesSchema.safeParse(body).success, false);
});
test("session responses omit empty Mongoose locations and retain genuine zero coordinates", () => {
  const doc = new ChargingSession({ userId: "offline-fixture", stationId: "offline-fixture", stationName: "Offline fixture", connectorId: "c1" });
  assert.equal(sessionToResponse(doc).stationLocation, undefined);
  assert.ok(chargingSessionSchema.safeParse(sessionToResponse(doc)).success);
  doc.stationLocation = { lat: 0, lng: 0 };
  assert.deepEqual(sessionToResponse(doc).stationLocation, { lat: 0, lng: 0 });
  assert.ok(chargingSessionSchema.safeParse(sessionToResponse(doc)).success);
  doc.set("stationLocation.lng", undefined);
  assert.equal(sessionToResponse(doc).stationLocation, undefined);
});
test("reported totals retain provenance, missing values, zeros, currencies and completed-only scope", () => {
  const zero = aggregateSessionStats([{ status: "completed", reportedEnergyKWh: 0, reportedCost: 0, reportedCurrency: "NGN" }]);
  assert.deepEqual(zero.reportedValues, { energyKWh: 0, expenditure: 0, currency: "NGN", energySessions: 1, costSessions: 1 });
  assert.equal(zero.totalEnergyUsed, null);
  assert.equal(zero.totalSpent, null);
  assert.equal(aggregateSessionStats([]).reportedValues.energyKWh, null);
  const mixed = aggregateSessionStats([{ status: "completed", reportedCost: 10, reportedCurrency: "NGN" }, { status: "completed", reportedCost: 2, reportedCurrency: "USD" }, { status: "active", reportedEnergyKWh: 88 }, { status: "cancelled", reportedEnergyKWh: 99 }]);
  assert.equal(mixed.reportedValues.expenditure, null);
  assert.equal(mixed.reportedValues.energyKWh, null);
  assert.equal(mixed.reportedValues.costSessions, 2);
});
