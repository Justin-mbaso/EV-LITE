import { z } from "zod";

// Connector types commonly used in Nigeria
export const connectorTypeSchema = z.enum([
  "Type2",
  "CCS",
  "CHAdeMO",
  "Type1",
  "GB/T",
  "GB/T AC",
  "GB/T DC",
  "CCS1",
  "CCS2",
  "NACS",
  "All Types",
]);

export const chargingStationSchema = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string(),
  location: z.object({
    lat: z.number(),
    lng: z.number(),
  }).nullable(),
  connectorTypes: z.array(z.string()),
  powerOutput: z.number().positive().optional(), // station-rated output in kW; not live session power
  // Legacy field retained for compatibility; static listings do not provide live status.
  realtimeAvailability: z
    .enum(["Available", "Occupied", "Out of Service"])
    .optional(),
  isCompanyStation: z.boolean(),
  listingStatus: z.enum(["verified", "unverified", "demonstration"]).optional(),
  navigationEligible: z.boolean().optional(),
  aliases: z.array(z.string()).optional(),
  manualSessionEligible: z.boolean().optional(),
  googlePlaceId: z.string().optional(),
  externalDirectionsUrl: z.string().url().optional(),
  researchTier: z.enum(["map_matched_charger", "operator_plus_code", "matched_host", "published_address"]).optional(),
  locationEvidence: z.object({ source: z.string(), sourceUrl: z.string().url(), precision: z.enum(["charger", "site", "host", "unresolved"]), plusCode: z.string().optional() }).optional(),
  geocodingAddress: z.object({ addressLine1: z.string(), place: z.string(), region: z.string(), country: z.literal("NG"), destinationContext: z.enum(["site", "host"]) }).optional(),
  hardware: z.array(z.object({ kind: z.enum(["AC", "DC"]), ratedPowerKw: z.number().positive(), chargerUnits: z.number().int().positive().optional(), connectorTypes: z.array(z.string()), unclassifiedConnectors: z.array(z.string()), publishedPriceNgnPerKWh: z.number().nonnegative().optional(), sourceUrl: z.string().url(), checkedOn: z.string() })).optional(),
  verification: z.object({
    operator: z.string(), status: z.enum(["operator-listed", "independently-reported", "field-verified", "under-review"]),
    reviewedAt: z.string(), access: z.enum(["reported-public", "restricted", "unknown"]), entranceVerified: z.boolean(),
    sources: z.array(z.object({ title: z.string(), url: z.string().url() })),
  }).optional(),
  distance: z.number().optional(), // in km, calculated based on search location
  amenities: z.array(z.string()).optional(),
  operatingHours: z.string().optional(),
  pricePerKWh: z.number().optional(), // in Naira
});

export const searchChargingStationsRequestSchema = z.object({
  scope: z.enum(["real", "demo", "all"]).optional(),
  location: z.string().min(1),
  connectorType: connectorTypeSchema.optional().default("All Types"),
  minPower: z.number().min(0).optional(),
  maxDistance: z.number().min(0).optional(), // in km
  coordinates: z
    .object({
      lat: z.number(),
      lng: z.number(),
    })
    .optional(), // Optional coordinates for more accurate distance calculation
});

export const searchChargingStationsResponseSchema = z.object({
  stations: z.array(chargingStationSchema),
  totalCount: z.number(),
  companyStationsCount: z.number(),
  aiSuggestedCount: z.number(),
});

export type ConnectorType = z.infer<typeof connectorTypeSchema>;
export type ChargingStation = z.infer<typeof chargingStationSchema>;
export type SearchChargingStationsRequest = z.infer<
  typeof searchChargingStationsRequestSchema
>;
export type SearchChargingStationsResponse = z.infer<
  typeof searchChargingStationsResponseSchema
>;
