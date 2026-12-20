import path from "path";
import { fileURLToPath } from "url";

export const GENERATED_VEHICLE_IMAGES_DIRECTORY = fileURLToPath(
  new URL("../../generated-vehicle-images/", import.meta.url)
);

export const GENERATED_VEHICLE_IMAGES_ROUTE = "/generated-vehicle-images";

export function getGeneratedVehicleImageUrl(
  imagePath: string | null | undefined,
  backendOrigin: string
): string | null {
  if (!imagePath) {
    return null;
  }

  const normalizedPath =
    imagePath.replace(/\\/g, "/").split(/[?#]/, 1)[0] ?? "";
  const filename = path.posix.basename(normalizedPath);
  if (!filename || filename === "." || filename === "/") {
    return null;
  }

  return new URL(
    `${GENERATED_VEHICLE_IMAGES_ROUTE}/${encodeURIComponent(filename)}`,
    backendOrigin
  ).toString();
}
