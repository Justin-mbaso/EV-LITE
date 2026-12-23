import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { getVehicleImage } from "@/services/api/modules/vehicleImages";
import { vehicleImageIdentity, vehicleReferenceImage, type VehicleImageIdentity } from "@/utils/vehicleImages";
export function useVehicleImage(identity?: VehicleImageIdentity | null, enabled = true) {
  const { user } = useAuth();
  const valid = Boolean(identity?.make.trim() && identity.model.trim() && Number.isInteger(identity.year) && identity.year >= 1886);
  const local = valid && identity ? vehicleReferenceImage(identity) : null;
  return useQuery({
    queryKey: ["vehicle-image", valid && identity ? vehicleImageIdentity(identity) : "unknown", identity?.trim?.normalize("NFKC").toLowerCase().trim() ?? ""],
    queryFn: () => getVehicleImage(identity!), enabled: Boolean(enabled && user && valid && !local),
    retry: false, staleTime: 60000, refetchOnMount: "always",
    placeholderData: undefined,
    refetchInterval: query => query.state.status !== "error" && query.state.data?.status === "pending" ? 2500 : false,
  });
}
