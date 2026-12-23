import api from "@/services/apiClient";
import type { ChargingSession, UserStats } from "@/types/ev";

// Request/Response types matching the backend schemas
export type StartChargingSessionPayload = {
  stationId: string;
  connectorId: string; // The connector ID (e.g., "station-002-c2")
  connectorType?: string; // The connector type (e.g., "CCS") - optional for backward compatibility
  batteryLevelStart?: number; // Explicitly entered by the user
  vehicleId?: string;
  compatibilityAcknowledged?: boolean;
  station?: {
    id: string;
    name: string;
    address: string;
    location: { lat: number; lng: number };
    connectorTypes: string[];
    powerOutput?: number;
    realtimeAvailability?: "Available" | "Occupied" | "Out of Service";
    isCompanyStation: boolean;
    distance?: number;
    amenities?: string[];
    operatingHours?: string;
    pricePerKWh?: number;
  };
};

export type EndChargingSessionPayload = {
  sessionId: string;
  // Optional user-reported value; the app does not infer or submit it on stop.
  batteryLevelEnd?: number;
  stationRating?: number;
};

export type UpdateActiveSessionPayload = {
  // User-reported, not charger telemetry.
  batteryLevel: number;
  // Retained for compatibility; the backend does not trust client-supplied energy.
  energyDelivered?: number;
};

export type GetSessionsParams = {
  scope?: "real" | "demo";
  filter?: "recent" | "this-month" | "all-time";
  limit?: string;
  offset?: number;
};

export type ChargingSessionResponse = ChargingSession & {
  endTime?: string;
};

type ChargingSessionApiResponse = Omit<ChargingSessionResponse, "station"> & {
  station?: ChargingSessionResponse["station"];
  stationAddress?: string;
  stationLocation?: { lat: number; lng: number };
  stationPricePerKWh?: number;
  stationPowerOutput?: number;
  stationConnectorTypes?: string[];
  stationAmenities?: string[];
  stationOperatingHours?: string;
  stationIsCompanyStation?: boolean;
  stationRealtimeAvailability?: string;
};

type SessionMutationApiResponse = {
  success: boolean;
  data?: ChargingSessionApiResponse;
};

type DashboardApiResponse = Omit<DashboardResponse, "sessions" | "activeSession"> & {
  sessions: ChargingSessionApiResponse[];
  activeSession: ChargingSessionApiResponse | null;
};

function normalizeChargingSession(
  session: ChargingSessionApiResponse
): ChargingSessionResponse {
  if (!session || typeof session.id !== "string") {
    throw new Error("Invalid charging session data received from the server");
  }

  const station = session.station ?? {
    id: session.stationId,
    name: session.stationName,
    ...(session.stationAddress !== undefined && {
      address: session.stationAddress,
    }),
    ...(session.stationLocation !== undefined && {
      location: session.stationLocation,
    }),
    ...(session.stationPricePerKWh !== undefined && {
      pricePerKWh: session.stationPricePerKWh,
    }),
    ...(session.stationPowerOutput !== undefined && {
      powerOutput: session.stationPowerOutput,
    }),
    ...(session.stationConnectorTypes !== undefined && {
      connectorTypes: session.stationConnectorTypes,
    }),
    ...(session.stationAmenities !== undefined && {
      amenities: session.stationAmenities,
    }),
    ...(session.stationOperatingHours !== undefined && {
      operatingHours: session.stationOperatingHours,
    }),
    ...(session.stationIsCompanyStation !== undefined && {
      isCompanyStation: session.stationIsCompanyStation,
    }),
    ...(session.stationRealtimeAvailability !== undefined && {
      realtimeAvailability: session.stationRealtimeAvailability,
    }),
  };

  return { ...session, station };
}

function getSessionFromMutationResponse(
  response: SessionMutationApiResponse | null | undefined
): ChargingSessionResponse {
  if (
    response?.success !== true ||
    !response.data ||
    typeof response.data.id !== "string"
  ) {
    throw new Error("Invalid charging session response received from the server");
  }

  return normalizeChargingSession(response.data);
}

export type UserStatsResponse = UserStats & {
  monthlyUsage: Array<{
    month: string;
    sessions: number;
    energyUsed: number | null;
    totalSpent: number | null;
  }>;
};

export type DashboardResponse = {
  sessions: ChargingSessionResponse[];
  stats: UserStatsResponse;
  activeSession: ChargingSessionResponse | null;
};

/**
 * Get user's charging sessions with optional filters
 */
export async function getSessions(params?: GetSessionsParams) {
  const { data } = await api.get<{ sessions: ChargingSessionApiResponse[] }>(
    "/charging/sessions",
    { params }
  );
  return data.sessions.map(normalizeChargingSession);
}

/**
 * Get user's active charging session
 */
export async function getActiveSession() {
  const { data } = await api.get<{ session: ChargingSessionApiResponse | null }>(
    "/charging/sessions/active"
  );
  return data.session ? normalizeChargingSession(data.session) : null;
}

/**
 * Get user's charging statistics
 */
export async function getUserStats(params?: Pick<GetSessionsParams, "filter" | "scope">) {
  const { data } = await api.get<UserStatsResponse>("/charging/stats", {params});
  return data;
}

/**
 * Create a new app-managed session record
 */
export async function startChargingSession(
  payload: StartChargingSessionPayload,
  idempotencyKey?: string
) {
  const { data } = await api.post<SessionMutationApiResponse>(
    "/charging/sessions/start",
    payload,
    {headers: {"Idempotency-Key": idempotencyKey}}
  );
  return getSessionFromMutationResponse(data);
}

export async function getSessionPage(params: GetSessionsParams) {
  const {data}=await api.get<{sessions:ChargingSessionApiResponse[];hasMore:boolean}>("/charging/sessions",{params});
  return {sessions:data.sessions.map(normalizeChargingSession),hasMore:data.hasMore===true};
}
export async function getSession(id:string) {
  const {data}=await api.get<{session:ChargingSessionApiResponse}>(`/charging/sessions/${encodeURIComponent(id)}`);
  return normalizeChargingSession(data.session);
}
export async function getSessionOperation(key:string) {
  const {data}=await api.get<{session:ChargingSessionApiResponse|null}>("/charging/sessions/operation",{headers:{"Idempotency-Key":key}});
  return data.session?normalizeChargingSession(data.session):null;
}
export type SessionStartOptions = {
  station: {id:string;name:string;address:string;listingStatus?:string;powerOutput?:number;pricePerKWh?:number};
  vehicle: {id:string;make:string;model:string;year:number};
  connectors:Array<{id:string;type:string;source?:"station-listed"|"user-reported";recordOnly?:boolean;compatibility:"compatible"|"incompatible"|"unknown"}>;
  connectorOptional?: boolean;
};
export async function getSessionStartOptions(stationId:string, vehicleId?: string) {
  const {data}=await api.get<SessionStartOptions>(`/charging/stations/${encodeURIComponent(stationId)}/session-options`, { params: { vehicleId } });
  return data;
}

export async function saveReportedSessionValues(sessionId: string, values: { reportedEnergyKWh: number | null; reportedCost: number | null; reportedCurrency?: string }) {
  const { data } = await api.put<SessionMutationApiResponse>(`/charging/sessions/${encodeURIComponent(sessionId)}/reported-values`, values);
  return getSessionFromMutationResponse(data);
}

/**
 * End an app-managed session record
 */
export async function endChargingSession(payload: EndChargingSessionPayload) {
  const { data } = await api.post<SessionMutationApiResponse>(
    "/charging/sessions/end",
    payload
  );
  return getSessionFromMutationResponse(data);
}

/**
 * Update the active session with a user-reported battery level.
 */
export async function updateActiveSession(payload: UpdateActiveSessionPayload) {
  const { data } = await api.put<SessionMutationApiResponse>(
    "/charging/sessions/active/update",
    payload
  );
  return getSessionFromMutationResponse(data);
}

/**
 * Get all dashboard data (sessions, stats, active session) in one call
 */
export async function getDashboard() {
  const { data } = await api.get<DashboardApiResponse>("/charging/dashboard");
  return {
    ...data,
    sessions: data.sessions.map(normalizeChargingSession),
    activeSession: data.activeSession
      ? normalizeChargingSession(data.activeSession)
      : null,
  };
}
