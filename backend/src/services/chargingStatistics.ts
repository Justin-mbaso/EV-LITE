import { recordedDuration } from "./chargingIntegrity.js";

export interface StatisticsRecord {
  stationId?: string;
  status?: string;
  startTime?: unknown;
  endTime?: unknown;
  duration?: unknown;
  energyDelivered?: unknown;
  totalCost?: unknown;
  metricProvenance?: unknown;
  currency?: unknown;
  reportedEnergyKWh?: unknown;
  reportedCost?: unknown;
  reportedCurrency?: unknown;
}

const measured = (record: StatisticsRecord, field: "energyDelivered" | "totalCost") =>
  record.metricProvenance === "charger-telemetry" && typeof record[field] === "number" && Number.isFinite(record[field]) && record[field] >= 0;

export function aggregateSessionStats(input: StatisticsRecord[]) {
  const records = input.filter(r=>r.status==="completed");
  const currencyCodes = [...new Set(records.filter(r=>measured(r,"totalCost") && typeof r.currency==="string" && /^[A-Z]{3}$/.test(r.currency)).map(r=>r.currency as string))].sort();
  const allCurrencyKnown = records.every(r=>typeof r.currency==="string" && /^[A-Z]{3}$/.test(r.currency));
  const total = (items:StatisticsRecord[], field:"energyDelivered"|"totalCost"):number|null => {
    if(!items.length)return 0;
    if(items.some(r=>!measured(r,field)))return null;
    if(field==="totalCost" && (items.some(r=>typeof r.currency!=="string" || !/^[A-Z]{3}$/.test(r.currency)) || new Set(items.map(r=>r.currency)).size!==1))return null;
    return items.reduce((sum,r)=>sum+(r[field] as number),0);
  };
  const duration = records.map(r=>recordedDuration(r));
  const reportedNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
  const energyReports = records.filter(record => reportedNumber(record.reportedEnergyKWh));
  const costReports = records.filter(record => reportedNumber(record.reportedCost));
  const reportCurrencies = new Set(costReports.map(record => record.reportedCurrency));
  const reportCurrency = reportCurrencies.size === 1 && typeof costReports[0]?.reportedCurrency === "string" && /^[A-Z]{3}$/.test(costReports[0].reportedCurrency) ? costReports[0].reportedCurrency : null;
  const totalDurationMinutes = duration.some(v=>v===null) ? null : duration.reduce<number>((sum,v)=>sum+(v??0),0);
  const groups = new Map<string,StatisticsRecord[]>(), stations = new Map<string,number>();
  for(const record of records){
    const date=new Date(record.startTime as string);
    if(Number.isFinite(date.getTime())){const month=new Date(date.getTime()+3600000).toISOString().slice(0,7);groups.set(month,[...(groups.get(month)??[]),record]);}
    if(record.stationId)stations.set(record.stationId,(stations.get(record.stationId)??0)+1);
  }
  return {
    totalSessions:records.length,completedSessions:records.length,totalDurationMinutes,
    reportedValues: { energyKWh: energyReports.length ? energyReports.reduce((sum, record) => sum + (record.reportedEnergyKWh as number), 0) : null, expenditure: costReports.length && reportCurrency ? costReports.reduce((sum, record) => sum + (record.reportedCost as number), 0) : null, currency: reportCurrency, energySessions: energyReports.length, costSessions: costReports.length },
    totalEnergyUsed:total(records,"energyDelivered"),totalSpent:total(records,"totalCost"),
    averageSessionDuration:totalDurationMinutes===null ? null : records.length ? totalDurationMinutes/records.length : 0,
    currency:currencyCodes.length===1 && allCurrencyKnown?currencyCodes[0]:null,currencies:currencyCodes,
    measuredEnergySessions:records.filter(r=>measured(r,"energyDelivered")).length,
    measuredCostSessions:records.filter(r=>measured(r,"totalCost") && typeof r.currency==="string").length,
    favoriteStation:[...stations].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0]))[0]?.[0],
    monthlyUsage:[...groups].sort((a,b)=>b[0].localeCompare(a[0])).slice(0,12).map(([month,items])=>({month,sessions:items.length,energyUsed:total(items,"energyDelivered"),totalSpent:total(items,"totalCost")})),
  };
}
