import type { VehicleSpecificationLookup } from "../../schemas/vehicleSpecifications.js";
import type { VehicleSpecificationDocument } from "../../models/VehicleSpecification.js";

/** Normalized provider output stored by the shared catalogue. */
export type VehicleSpecificationProviderRecord = Pick<
  VehicleSpecificationDocument,
  | "provider"
  | "providerRecordId"
  | "canonicalKey"
  | "providerVersion"
  | "datasetUrl"
  | "identity"
  | "specifications"
  | "connectors"
  | "images"
  | "sources"
  | "dataQuality"
  | "datasetLicense"
  | "retrievedAt"
>;

/** Provider adapters translate external data into the shared vehicle shape. */
export interface VehicleSpecificationProvider {
  readonly id: string;
  search(query: VehicleSpecificationLookup): Promise<VehicleSpecificationProviderRecord[]>;
}
