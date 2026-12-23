/** Canonical comparison keys; distinct connector variants stay distinct. */
import type { VehicleConnectorType } from "@/services/api/modules/vehicles";

export function normalizeConnectorStandard(value: string): string {
  const key = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const aliases: Record<string, string> = {
    type2: "type_2",
    type_2: "type_2",
    type1: "type_1",
    type_1: "type_1",
    ccs_combo_2: "ccs2",
    ccs_combo_1: "ccs1",
    chademo: "chademo",
    nacs: "nacs",
    "gb/t": "gb_t",
    gb_t: "gb_t",
    "gb/t_ac": "gb_t_ac",
    "gb/t_dc": "gb_t_dc",
    gbt_ac: "gb_t_ac",
    gbt_dc: "gb_t_dc",
  };
  return aliases[key] ?? key;
}

export type ConnectorCompatibility = "compatible" | "incompatible" | "unknown";

const knownConnectorStandards = new Set([
  "type_1",
  "type_2",
  "ccs",
  "ccs1",
  "ccs2",
  "chademo",
  "nacs",
  "gb_t",
  "gb_t_ac",
  "gb_t_dc",
]);

function isSameConnectorFamily(left: string, right: string): boolean {
  if (left === right) return true;
  const ccsStandards = new Set(["ccs", "ccs1", "ccs2"]);
  const gbTStandards = new Set(["gb_t", "gb_t_ac", "gb_t_dc"]);
  return (
    (ccsStandards.has(left) && ccsStandards.has(right)) ||
    (gbTStandards.has(left) && gbTStandards.has(right))
  );
}

/** Broad legacy families cannot prove a match against a specific plug variant. */
export function compareConnectorStandards(
  vehicleValues: string[],
  stationValues: string[]
): ConnectorCompatibility {
  if (vehicleValues.length === 0 || stationValues.length === 0) return "unknown";

  const vehicleStandards = vehicleValues.map(normalizeConnectorStandard);
  const stationStandards = stationValues.map(normalizeConnectorStandard);
  if (
    [...vehicleStandards, ...stationStandards].some(
      (standard) => !knownConnectorStandards.has(standard)
    )
  ) {
    return "unknown";
  }

  const hasExactMatch = vehicleStandards.some((vehicleStandard) =>
    stationStandards.includes(vehicleStandard)
  );
  if (hasExactMatch) return "compatible";

  const hasAmbiguousFamilyMatch = vehicleStandards.some((vehicleStandard) =>
    stationStandards.some((stationStandard) => isSameConnectorFamily(vehicleStandard, stationStandard))
  );
  return hasAmbiguousFamilyMatch ? "unknown" : "incompatible";
}

/** A broad filter such as CCS includes its specific listed variants. */
export function connectorMatchesFilter(filterValue: string, stationValue: string): boolean {
  return isSameConnectorFamily(
    normalizeConnectorStandard(filterValue),
    normalizeConnectorStandard(stationValue)
  );
}

const profileConnectorByStandard: Record<string, VehicleConnectorType> = {
  type_2: "Type2",
  type_1: "Type1",
  ccs: "CCS",
  ccs1: "CCS1",
  ccs2: "CCS2",
  chademo: "CHAdeMO",
  gb_t: "GB/T",
  gb_t_ac: "GB/T AC",
  gb_t_dc: "GB/T DC",
  nacs: "NACS",
};

export function normalizeVehicleConnector(
  value: string
): VehicleConnectorType | null {
  return profileConnectorByStandard[normalizeConnectorStandard(value)] ?? null;
}
