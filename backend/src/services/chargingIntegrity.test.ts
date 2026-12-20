import test from "node:test";
import assert from "node:assert/strict";
import { connectorCompatibility, resolveStationConnector, sessionPayloadHash, lagosMonthStart, recordedDuration } from "./chargingIntegrity.js";
import { aggregateSessionStats } from "./chargingStatistics.js";
import { startChargingSessionRequestSchema } from "../schemas/chargingSession.js";
import { ChargingSession } from "../models/ChargingSession.js";
import { sessionIntegrityIndexes } from "./chargingSessionIndexes.js";

test("authoritative connector binding and conservative compatibility",()=>{
  const station={id:"listed",connectorTypes:["CCS2","Type2"]};
  assert.equal(resolveStationConnector(station,{connectorId:"listed-c2",connectorType:"Type 2"}),"Type2");
  assert.throws(()=>resolveStationConnector(station,{connectorId:"foreign-c2"}));
  assert.throws(()=>resolveStationConnector(station,{connectorId:"listed-c2",connectorType:"CCS2"}));
  assert.equal(connectorCompatibility(["CCS1"],"CCS2"),"incompatible");
  assert.equal(connectorCompatibility(["CCS"],"CCS2"),"unknown");
  assert.equal(connectorCompatibility([],"Type2"),"unknown");
});
test("start payloads reject protected provenance; battery is optional; fingerprints bind intent",()=>{
  const payload={stationId:"listed",connectorId:"listed-c1"};
  assert.equal(startChargingSessionRequestSchema.safeParse(payload).success,true);
  assert.equal(startChargingSessionRequestSchema.safeParse({...payload,metricProvenance:"charger-telemetry"}).success,false);
  assert.equal(sessionPayloadHash(payload),sessionPayloadHash({...payload}));
  assert.notEqual(sessionPayloadHash(payload),sessionPayloadHash({...payload,batteryLevelStart:0}));
});
test("periods and recorded duration come from timestamps, without fabricated readings",()=>{
  assert.equal(lagosMonthStart(new Date("2026-12-01T00:00:00Z")).toISOString(),"2026-11-30T23:00:00.000Z");
  assert.equal(recordedDuration({startTime:"2026-12-01T10:00Z",endTime:"2026-12-01T10:30Z",duration:999,status:"completed"}),30);
  assert.equal(recordedDuration({status:"completed"}),null);
  assert.equal(recordedDuration({status:"completed",duration:0}),null);
  assert.equal(recordedDuration({status:"completed",startTime:"2026-12-01T10:00Z",endTime:"2026-12-01T10:00Z",duration:0}),0);
});
test("statistics distinguish empty, measured zero, unknown, mixed currency, and cancelled records",()=>{
  const record={status:"completed",duration:20,energyDelivered:0,totalCost:0,currency:"NGN",metricProvenance:"charger-telemetry"};
  assert.equal(aggregateSessionStats([]).totalSessions,0);
  assert.equal(aggregateSessionStats([record]).totalEnergyUsed,0);
  assert.equal(aggregateSessionStats([record,{...record,metricProvenance:"unverified"}]).totalEnergyUsed,null);
  assert.equal(aggregateSessionStats([record,{...record,currency:"USD"}]).totalSpent,null);
  assert.equal(aggregateSessionStats([record,{...record,status:"cancelled"},{...record,status:"active"}]).totalSessions,1);
  assert.equal(aggregateSessionStats([{status:"completed"}]).totalDurationMinutes,null);
});

test("model declares both database uniqueness safeguards without provisioning on startup",()=>{
  assert.equal(ChargingSession.schema.get("autoIndex"),false);
  for(const expected of sessionIntegrityIndexes){
    const index=ChargingSession.schema.indexes().find(([,options])=>options.name===expected.options.name);
    assert.ok(index);assert.deepEqual(index[0],expected.key);assert.equal(index[1].unique,true);assert.deepEqual(index[1].partialFilterExpression,expected.options.partialFilterExpression);
  }
});
