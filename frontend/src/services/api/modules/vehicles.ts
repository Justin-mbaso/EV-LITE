import api from "@/services/apiClient";

export const VEHICLE_CONNECTOR_TYPES = [
  "Type2",
  "CCS",
  "CCS1",
  "CCS2",
  "CHAdeMO",
  "Type1",
  "GB/T",
  "GB/T AC",
  "GB/T DC",
  "NACS",
] as const;

export type VehicleConnectorType = (typeof VEHICLE_CONNECTOR_TYPES)[number];

export type VehicleProfile = {
  id: string;
  make: string;
  model: string;
  year: number;
  catalogueVariantId?: string;
  trim?: string;
  vin?: string;
  /** Reported capacity with no usable/gross classification. */
  batteryCapacityKWh?: number;
  batteryCapacityUsableKWh?: number;
  batteryCapacityGrossKWh?: number;
  supportedConnectorTypes?: VehicleConnectorType[];
  maxAcChargingPowerKw?: number;
  maxDcChargingPowerKw?: number;
  confirmationStatus: "user-confirmed";
  confirmedAt: string;
  createdAt: string;
  updatedAt: string;
};

export type CreateVehicleProfilePayload = {
  make: string;
  model: string;
  year: number;
  catalogueVariantId?: string;
  confirmed: true;
  trim?: string;
  vin?: string;
  batteryCapacityKWh?: number;
  batteryCapacityUsableKWh?: number;
  batteryCapacityGrossKWh?: number;
  supportedConnectorTypes?: VehicleConnectorType[];
  maxAcChargingPowerKw?: number;
  maxDcChargingPowerKw?: number;
};

export type UpdateVehicleProfilePayload = Partial<
  Omit<CreateVehicleProfilePayload, "confirmed">
> & { confirmed: true };

type PrimaryVehicleResponse = {
  vehicle: VehicleProfile | null;
};

type CreateVehicleResponse = {
  vehicle: VehicleProfile;
};

function isVehicleProfile(value: unknown): value is VehicleProfile {
  if (!value || typeof value !== "object") return false;

  const vehicle = value as Partial<VehicleProfile>;
  return (
    typeof vehicle.id === "string" &&
    vehicle.id.length > 0 &&
    typeof vehicle.make === "string" &&
    vehicle.make.trim().length > 0 &&
    typeof vehicle.model === "string" &&
    vehicle.model.trim().length > 0 &&
    typeof vehicle.year === "number" &&
    Number.isInteger(vehicle.year) &&
    vehicle.confirmationStatus === "user-confirmed"
  );
}

export async function getPrimaryVehicle(): Promise<VehicleProfile | null> {
  const { data } = await api.get<PrimaryVehicleResponse>("/vehicles/primary");
  if (
    !data ||
    !Object.prototype.hasOwnProperty.call(data, "vehicle") ||
    (data.vehicle !== null && !isVehicleProfile(data.vehicle))
  ) {
    throw new Error("The primary vehicle response was invalid");
  }
  return data.vehicle;
}

export type VehicleCreationState = { vehicle: VehicleProfile | null; creationState: "none" | "in-progress" | "unresolved" | "completed" };
export async function getVehicleCreationState(): Promise<VehicleCreationState> {
  const { data } = await api.get<VehicleCreationState>("/vehicles/creation-state");
  if (!data || !["none", "in-progress", "unresolved", "completed"].includes(data.creationState) ||
      (data.vehicle !== null && !isVehicleProfile(data.vehicle))) throw new Error("Vehicle save status unavailable");
  return data;
}

export async function resumeVehicleCreation():Promise<VehicleProfile>{
  const {data}=await api.post<CreateVehicleResponse>("/vehicles/creation-resume",{});
  if(!isVehicleProfile(data?.vehicle))throw new Error("Your previous vehicle save is still unresolved");
  return data.vehicle;
}

export async function createPrimaryVehicle(
  payload: CreateVehicleProfilePayload,
  idempotencyKey: string
): Promise<VehicleProfile> {
  const { data } = await api.post<CreateVehicleResponse>("/vehicles", payload, {
    headers: { "Idempotency-Key": idempotencyKey },
  });
  if (!isVehicleProfile(data?.vehicle)) {
    throw new Error("The vehicle creation response was invalid");
  }
  return data.vehicle;
}

export async function updateVehicleProfile(
  vehicleId: string,
  payload: UpdateVehicleProfilePayload
): Promise<VehicleProfile> {
  const { data } = await api.patch<CreateVehicleResponse>(
    `/vehicles/${encodeURIComponent(vehicleId)}`,
    payload
  );
  if (!isVehicleProfile(data?.vehicle)) {
    throw new Error("The vehicle update response was invalid");
  }
  return data.vehicle;
}

export type SavedVehiclesResponse={vehicles:VehicleProfile[];selectedVehicleId:string|null};
export async function getSavedVehicles():Promise<SavedVehiclesResponse>{
  const {data}=await api.get<SavedVehiclesResponse>("/vehicles");
  if(!data||!Array.isArray(data.vehicles)||data.vehicles.some(vehicle=>!isVehicleProfile(vehicle))||(data.selectedVehicleId!==null&&typeof data.selectedVehicleId!=="string"))throw new Error("Your saved vehicles could not be checked");
  return data;
}
export async function createAdditionalVehicle(payload:CreateVehicleProfilePayload,key:string):Promise<VehicleProfile>{
  const {data}=await api.post<CreateVehicleResponse>("/vehicles/additional",payload,{headers:{"Idempotency-Key":key}});
  if(!isVehicleProfile(data?.vehicle))throw new Error("The vehicle save response was invalid");
  return data.vehicle;
}
export async function selectVehicle(vehicleId:string,expectedSelectedVehicleId:string|null):Promise<VehicleProfile>{
  const {data}=await api.post<CreateVehicleResponse>(`/vehicles/${encodeURIComponent(vehicleId)}/select`,{expectedSelectedVehicleId});
  if(!isVehicleProfile(data?.vehicle)||data.vehicle.id!==vehicleId)throw new Error("The selected vehicle could not be confirmed");
  return data.vehicle;
}
