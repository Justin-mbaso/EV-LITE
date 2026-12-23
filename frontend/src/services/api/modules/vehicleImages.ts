import api from "@/services/apiClient";
import type { VehicleImageIdentity } from "@/utils/vehicleImages";
export type LicensedImage = { url: string; alt: string; sourceUrl: string; credit: string; license: string; licenseUrl: string; modelReference: boolean; match: string; verification: string };
export type ImageResolution = { status: "ready" | "pending" | "unresolved"; image?: LicensedImage; reason?: string };
export function imageBackendUrl(path: string) {
  return new URL(path, new URL(api.defaults.baseURL ?? "/api", window.location.origin)).toString();
}
export async function getVehicleImage(identity: VehicleImageIdentity): Promise<ImageResolution> {
  const { data } = await api.get<ImageResolution>("/vehicle-images/resolve", { params: { make: identity.make, model: identity.model, year: identity.year, ...(identity.trim ? { trim: identity.trim } : {}) } });
  return data.image ? { ...data, image: { ...data.image, url: data.image.url.startsWith("/vehicle-images/") ? imageBackendUrl(data.image.url) : data.image.url } } : data;
}
