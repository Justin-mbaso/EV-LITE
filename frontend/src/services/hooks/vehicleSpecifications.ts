import { useQuery } from "@tanstack/react-query";
import { getVehicleIdentityOptions, type VehicleIdentityQuery } from "@/services/api/modules/vehicleSpecifications";

export function useVehicleIdentityOptions(query: VehicleIdentityQuery) {
  return useQuery({ queryKey: ["vehicle-identity-options", query], queryFn: ({ signal }) => getVehicleIdentityOptions(query, signal), placeholderData: previous => previous, staleTime: 60 * 60 * 1000, retry: false });
}
import {
  getVehicleSpecification,
  lookupVehicleSpecifications,
  type VehicleSpecificationLookup,
} from "@/services/api/modules/vehicleSpecifications";

export function useVehicleSpecification(variantId?: string) {
  return useQuery({
    queryKey: ["vehicle-specification", variantId],
    queryFn: () => getVehicleSpecification(variantId!),
    enabled: Boolean(variantId),
    staleTime: 60 * 60 * 1000,
  });
}

export function useVehicleSpecificationLookup(
  query: VehicleSpecificationLookup | null
) {
  return useQuery({
    queryKey: ["vehicle-specification-lookup", query],
    queryFn: () => lookupVehicleSpecifications(query!),
    enabled: Boolean(query),
    staleTime: 60 * 60 * 1000,
  });
}
