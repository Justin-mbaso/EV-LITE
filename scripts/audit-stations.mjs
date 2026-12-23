import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(fileURLToPath(new URL("..",import.meta.url)));
const source=readFileSync(resolve(root,"backend/src/data/nigerianStations.ts"),"utf8");
const match=source.match(/export const NIGERIAN_STATIONS: ChargingStation\[\] = (\[[\s\S]*?\n\]);/);
if(!match)throw Error("Station registry format not recognized; no data changed");
const stations=JSON.parse(match[1]);
const rows=stations.map(station=>({
  id:station.id,name:station.name,address:station.address,
  coordinateStatus:station.location&&Number.isFinite(station.location.lat)&&Number.isFinite(station.location.lng)?station.locationEvidence?.precision??"source-review-required":"unresolved",
  location:station.location,locationEvidence:station.locationEvidence??null,
  chargingEvidence:station.verification?.status??"unverified",access:station.verification?.access??"unknown",entranceVerified:station.verification?.entranceVerified===true,
  connectors:station.connectorTypes??[],ratedPowerKw:station.powerOutput??null,publishedTariff:station.pricePerKWh??null,operatingHours:station.operatingHours??null,
  listingStatus:station.listingStatus,reviewedAt:station.verification?.reviewedAt??null,sources:station.verification?.sources??[],
}));
const duplicateIds=rows.filter((row,index)=>rows.findIndex(other=>other.id===row.id)!==index).map(row=>row.id);
const output=resolve(root,".local/deployment-readiness/stations-audit.json");mkdirSync(resolve(output,".."),{recursive:true});
const summary={checkedAt:new Date().toISOString(),listed:rows.length,located:rows.filter(row=>row.location).length,entrancesVerified:rows.filter(row=>row.entranceVerified).length,demonstrations:rows.filter(row=>row.listingStatus==="demonstration").length,duplicateIds};
writeFileSync(output,JSON.stringify({summary,rows},null,2));console.log(JSON.stringify({summary,rows}));if(duplicateIds.length)process.exitCode=1;
