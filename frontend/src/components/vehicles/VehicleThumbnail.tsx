import { CarFront } from "lucide-react";
import { useState } from "react";
import { useVehicleImage } from "@/services/hooks/vehicleImages";
import { vehicleReferenceImage, type VehicleImageIdentity } from "@/utils/vehicleImages";
export function VehicleThumbnail({ identity, className, discover = true }: { identity: VehicleImageIdentity; className?: string; discover?: boolean }) {
  const query = useVehicleImage(identity, discover);
  const image = vehicleReferenceImage(identity) ?? query.data?.image;
  const [failed, setFailed] = useState("");
  return image && failed !== image.url ? <img src={image.url} alt={image.alt} className={className} loading="lazy" onError={() => setFailed(image.url)} /> : <CarFront className={className} aria-label="Vehicle image unavailable" />;
}
