import { vehicleImageAssets } from "@/data/vehicleImageAssets";
export type VehicleImageIdentity = { make: string; model: string; year: number; trim?: string | null };
export const vehicleImageIdentity = (vehicle: VehicleImageIdentity) => {
  const compact = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const make = ({ mg: "mgmotor", vw: "volkswagen", mercedes: "mercedesbenz", "方程豹": "fangchengbao" } as Record<string, string>)[compact(vehicle.make)] ?? compact(vehicle.make);
  const model = make === "geely" && ["ex2", "xingyuan", "星愿"].includes(compact(vehicle.model)) ? "ex2" : make === "fangchengbao" && ["bao5", "豹5"].includes(compact(vehicle.model)) ? "bao5" : compact(vehicle.model);
  return [make, model, vehicle.year].join(":");
};

// Model-specific assets only. Never fall back to a different make, model or model year.
const references: Record<string, { url: string; alt: string }> = {
  "tesla:model3:2023": { url: "/vehicles/tesla-model-3-2023-reference-cutout.png", alt: "Representative 2023 Tesla Model 3, not trim-specific" },
};
export type VehicleReferenceImage = { url: string; alt: string; sourceUrl?: string; credit?: string; license?: string; licenseUrl?: string; modelReference?: boolean; changes?: string };
export function vehicleReferenceImage(vehicle: VehicleImageIdentity): VehicleReferenceImage | null {
  const photo = vehicleImageAssets.find(asset => vehicleImageIdentity(asset) === vehicleImageIdentity(vehicle));
  if (photo) return { url: photo.url, alt: `${photo.year} ${photo.make} ${photo.model}${photo.depictedTrim ? ` ${photo.depictedTrim}` : ""} · model reference image`, sourceUrl: photo.sourceUrl, credit: photo.credit, license: photo.license, licenseUrl: photo.licenseUrl, modelReference: true, changes: photo.changes };
  return references[vehicleImageIdentity(vehicle)] ?? null;
}

// Recognition and review use the same model assets without treating generated imagery as evidence.
export function vehicleImageCandidates(vehicle: VehicleImageIdentity, generatedUrl?: string | null) {
  const reference = vehicleReferenceImage(vehicle);
  if (reference) return [{ ...reference, source: "representative" as const }];
  void generatedUrl;
  return [];
}
