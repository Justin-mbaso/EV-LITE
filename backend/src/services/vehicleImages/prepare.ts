import { resolveVehicleImage } from "./resolver.js";

// Only public vehicle identity is sent to the shared resolver. In serverless mode
// this awaits a durable job reservation, never a remote image/provider download.
export async function prepareVehicleImage<T extends { make: string; model: string; year: number; trim?: string | null } | null>(vehicle: T): Promise<T> {
  if (vehicle) {
    try {
      await resolveVehicleImage({ make: vehicle.make, model: vehicle.model, year: vehicle.year, ...(vehicle.trim ? { trim: vehicle.trim } : {}) });
    } catch {
      console.warn("[vehicle.image] optional image preparation unavailable");
    }
  }
  return vehicle;
}
