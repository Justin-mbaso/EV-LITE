import { useQuery } from "@tanstack/react-query";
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
