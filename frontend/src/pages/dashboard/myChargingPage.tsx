import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StartChargingDialog } from "@/components/StartChargingDialog";
import { StationInfoModal } from "@/components/StationInfoModal";
import { MetricCard } from "@/components/metrics";
import { SessionCard } from "@/components/sessions";
import { PageHeader } from "@/components/layout";
import { LoadingState } from "@/components/ui/LoadingState";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  useChargingDashboard,
  useChargingSessions,
  useActiveChargingSession,
  useStartChargingSession,
  useEndChargingSession,
  useCompanyChargingStations,
} from "@/services/hooks";
import type { LocationData, ChargingStation } from "@/types/ev";
import { getUserLocation } from "@/utils/getLocation";
import { formatDuration } from "@/utils/formatting";
import { cleanStationName, formatOperatingHours } from "@/utils/charging";
import {
  Battery,
  Clock,
  DollarSign,
  MapPin,
  Play,
  Star,
  StopCircle,
  Zap,
} from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

function formatSessionMetric(
  value: number | null | undefined,
  metricProvenance: "unverified" | "charger-telemetry" | undefined,
  decimals: number,
  unit: string,
  prefix = ""
) {
  if (
    metricProvenance !== "charger-telemetry" ||
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "Unavailable";
  }

  return `${prefix}${value.toFixed(decimals)}${unit}`;
}

export default function MyChargingPage() {
  const location = useLocation(), navigate = useNavigate();
  const handedStation = useRef<string | undefined>(location.state?.startStationId);
  const [activeTab, setActiveTab] = useState<
    "recent" | "this-month" | "all-time"
  >("recent");
  const [realTimeDuration, setRealTimeDuration] = useState<number>(0);
  const [showStartDialog, setShowStartDialog] = useState(false);
  const [showStationModal, setShowStationModal] = useState(false);
  const [userLocation, setUserLocation] = useState<LocationData | null>(null);

  // React Query hooks
  const dashboardQuery = useChargingDashboard();
  const sessionsQuery = useChargingSessions(
    activeTab !== "all-time"
      ? { filter: activeTab, limit: "50", offset: 0 }
      : undefined
  );
  const activeSessionQuery = useActiveChargingSession();
  const startSessionMutation = useStartChargingSession();
  const endSessionMutation = useEndChargingSession();
  const companyStationsQuery = useCompanyChargingStations();

  // Derived state from queries
  const dashboardData = dashboardQuery.data;
  const sessions =
    activeTab !== "all-time"
      ? sessionsQuery.data || []
      : dashboardData?.sessions || [];
  const userStats = dashboardData?.stats
    ? {
        ...dashboardData.stats,
        monthlyUsage: dashboardData.stats.monthlyUsage.map((usage) => ({
          ...usage,
          energy: usage.energyUsed,
          cost: usage.totalSpent,
        })),
      }
    : null;
  const currentSession =
    activeSessionQuery.data !== undefined
      ? activeSessionQuery.data
      : dashboardData?.activeSession ?? null;
  const canCreateSession =
    !activeSessionQuery.isFetching &&
    !activeSessionQuery.isError &&
    !currentSession;
  const sessionCheckState = activeSessionQuery.isError
    ? "failed"
    : activeSessionQuery.isFetching
      ? "checking"
      : currentSession
        ? "active"
        : "ready";
  useEffect(() => {
    if (!handedStation.current || !canCreateSession) return;
    setShowStartDialog(true);
    navigate("/dashboard/activity", { replace: true, state: null });
  }, [canCreateSession, navigate]);
  const historyQuery = activeTab === "all-time" ? dashboardQuery : sessionsQuery;
  const historySessions = sessions.filter(
    (session) => session.id !== currentSession?.id
  );

  // Get user location on mount
  useEffect(() => {
    getUserLocation({})
      .then((location) => {
        setUserLocation(location);
      })
      .catch((error) => {
        console.info("Location unavailable:", error.message);
        setUserLocation(null);
      });
  }, []);

  // Real-time updates for active session
  useEffect(() => {
    if (!currentSession || currentSession.status !== "active") {
      setRealTimeDuration(0);
      return;
    }

    // Calculate real-time duration
    const updateDuration = () => {
      const startTime = new Date(currentSession.startTime).getTime();
      const now = Date.now();
      const elapsedMinutes = Math.floor((now - startTime) / 60000);
      setRealTimeDuration(elapsedMinutes);
    };

    // Update immediately
    updateDuration();

    // Update every second for smooth timer
    const interval = setInterval(updateDuration, 1000);

    return () => clearInterval(interval);
  }, [currentSession]);

  const handleStartCharging = async (data: {
    stationId: string;
    connectorId: string;
    connectorType?: string; // Optional connector type for backend validation
    batteryLevelStart: number;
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
  }) => {
    if (!canCreateSession) {
      throw new Error(
        "An active session check must succeed before creating a new record."
      );
    }

    try {
      // Get station data if not provided
      let station = data.station;
      if (!station && companyStationsQuery.data) {
        const foundStation = companyStationsQuery.data.uiStations.find(
          (s: ChargingStation) => s.id === data.stationId
        );

        if (!foundStation) {
          throw new Error("Station not found");
        }

        // Convert UI station to backend format
        station = {
          id: foundStation.id,
          name: foundStation.name,
          address: foundStation.address,
          location: {
            lat: foundStation.latitude,
            lng: foundStation.longitude,
          },
          connectorTypes:
            foundStation.connectorTypes ??
            foundStation.connectors.map((connector) => connector.id),
          powerOutput: foundStation.powerOutput,
          isCompanyStation: false,
          distance: foundStation.distance,
          amenities: foundStation.amenities,
          operatingHours:
            typeof foundStation.operatingHours === "string"
              ? foundStation.operatingHours
              : foundStation.operatingHours
                ? formatOperatingHours(foundStation.operatingHours)
                : undefined,
          pricePerKWh: foundStation.pricing?.basePrice,
        };
      }

      await startSessionMutation.mutateAsync({
        stationId: data.stationId,
        connectorId: data.connectorId,
        connectorType: data.connectorType,
        batteryLevelStart: data.batteryLevelStart,
        station: station!,
      });

      // Refetch data after successful start
      dashboardQuery.refetch();
      activeSessionQuery.refetch();
      if (activeTab !== "all-time") {
        sessionsQuery.refetch();
      }
    } catch (err) {
      console.error("Error starting charging session:", err);
      throw err; // Re-throw to let dialog handle it
    }
  };

  const handleStopCharging = async () => {
    if (!currentSession) return;

    try {
      await endSessionMutation.mutateAsync({
        sessionId: currentSession.id,
      });

      // Refetch data after successful end
      dashboardQuery.refetch();
      activeSessionQuery.refetch();
      if (activeTab !== "all-time") {
        sessionsQuery.refetch();
      }
    } catch (err) {
      console.error("Error ending charging session record:", err);
    }
  };

  const handleStartDialogOpenChange = (open: boolean) => {
    if (open && !canCreateSession) return;
    setShowStartDialog(open);
  };

  const renderHistoryContent = (
    emptyTitle: string,
    emptyDescription: string
  ) => {
    if (historyQuery.isLoading) {
      return <LoadingState message="Loading sessions..." />;
    }

    if (historyQuery.error) {
      return (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm text-red-700">
            Charging history could not be loaded.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void historyQuery.refetch()}
            disabled={historyQuery.isFetching}
          >
            {historyQuery.isFetching ? "Retrying..." : "Retry"}
          </Button>
        </div>
      );
    }

    if (historySessions.length === 0) {
      return (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      );
    }

    return (
      <div className="space-y-3">
        {historySessions.map((session) => (
          <SessionCard key={session.id} session={session} />
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-full bg-ev-surface">
      <PageHeader
        icon={Zap}
        title="My Charging"
        description="Review app-managed session records and station details"
        action={!currentSession && !activeSessionQuery.isError ? (
          <Button
            type="button"
            onClick={() => handleStartDialogOpenChange(true)}
            disabled={!canCreateSession}
            className="h-11 rounded-xl bg-ev-green px-4 font-semibold text-white shadow-sm hover:bg-green-700"
          >
            <Play className="size-4" aria-hidden="true" />
            {activeSessionQuery.isFetching ? "Checking session…" : "Create App Session"}
          </Button>
        ) : undefined}
      />

      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        <div className="space-y-8">
          {activeSessionQuery.isError && (
            <div
              role="alert"
              className="flex flex-col items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="text-sm text-red-700">
                Active session status could not be verified. Retry before
                creating another session record.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => void activeSessionQuery.refetch()}
                disabled={activeSessionQuery.isFetching}
              >
                {activeSessionQuery.isFetching ? "Checking..." : "Retry check"}
              </Button>
            </div>
          )}
          {dashboardQuery.error && activeTab !== "all-time" && (
            <div
              role="alert"
              className="flex flex-col items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="text-sm text-red-700">
                Dashboard overview data could not be loaded.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => void dashboardQuery.refetch()}
                disabled={dashboardQuery.isFetching}
              >
                {dashboardQuery.isFetching ? "Retrying..." : "Retry"}
              </Button>
            </div>
          )}
          {/* Stats Overview */}
          {userStats && (
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-4">
                Overview
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <MetricCard
                  icon={<Zap className="h-5 w-5 text-gray-600" />}
                  label="Total Sessions"
                  value={userStats.totalSessions.toString()}
                  subtitle="Lifetime"
                />
                <MetricCard
                  icon={<Battery className="h-5 w-5 text-gray-600" />}
                  label="Energy Used"
                  value={
                    userStats.totalEnergyUsed === null
                      ? "Unavailable"
                      : `${userStats.totalEnergyUsed.toFixed(1)} kWh`
                  }
                  subtitle="Lifetime"
                />
                <MetricCard
                  icon={<DollarSign className="h-5 w-5 text-gray-600" />}
                  label="Total Spent"
                  value={
                    userStats.totalSpent === null
                      ? "Unavailable"
                      : `NGN ${userStats.totalSpent.toFixed(2)}`
                  }
                  subtitle="Lifetime"
                />
                <MetricCard
                  icon={<Clock className="h-5 w-5 text-gray-600" />}
                  label="Avg Duration"
                  value={
                    userStats.totalSessions > 0 && userStats.averageSessionDuration != null
                      ? formatDuration(userStats.averageSessionDuration)
                      : "Unavailable"
                  }
                  subtitle="Per session"
                />
              </div>
            </div>
          )}

          {/* Current Session */}
          {currentSession && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-medium text-gray-900">
                    Active Session Record
                  </h3>
                  <p className="text-sm font-medium text-gray-900 mt-1">
                    {currentSession.station?.name ||
                      cleanStationName(currentSession.stationName)}
                  </p>
                  {currentSession.station?.address && (
                    <p className="text-sm text-gray-500 mt-1 flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                      <span>{currentSession.station.address}</span>
                    </p>
                  )}
                </div>
                <div className="text-right">
                  {currentSession.station?.pricePerKWh !== undefined && (
                    <>
                      <p className="text-xs text-gray-500">
                        Listed station rate
                      </p>
                      <p className="text-sm font-medium text-gray-900">
                        NGN {currentSession.station.pricePerKWh}/kWh
                      </p>
                    </>
                  )}
                </div>
              </div>

              {currentSession.sessionMode !== "charger-integrated" && (
                <div className="mb-6 p-3 border border-amber-200 bg-amber-50 rounded-lg text-sm text-amber-900">
                  <p className="font-medium">App-managed session</p>
                  <p>
                    Creating or ending this record does not start or stop a
                    physical charger. Charger integration is pending, so live
                    charging measurements are unavailable.
                  </p>
                </div>
              )}

              {/* Station Details */}
              {currentSession.station && (
                <div className="mb-6 p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-3">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    {currentSession.station.operatingHours && (
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-gray-400" />
                        <span className="text-gray-600">
                          {currentSession.station.operatingHours}
                        </span>
                      </div>
                    )}
                    {currentSession.station.powerOutput !== undefined &&
                      currentSession.station.powerOutput !== null && (
                      <div className="flex items-center gap-2">
                        <Zap className="h-4 w-4 text-gray-400" />
                        <div>
                          <p className="text-xs text-gray-500">
                            Max station power
                          </p>
                          <p className="text-gray-600">
                            {currentSession.station.powerOutput} kW
                          </p>
                        </div>
                      </div>
                    )}
                    {currentSession.station.distance !== undefined && (
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-gray-400" />
                        <span className="text-gray-600">
                          {currentSession.station.distance.toFixed(1)} km away
                        </span>
                      </div>
                    )}
                    {currentSession.station.realtimeAvailability && (
                      <div className="flex items-center gap-2">
                        <div>
                          <p className="text-xs text-gray-500">
                            Availability at session start
                          </p>
                          <p className="text-gray-600">
                            {currentSession.station.realtimeAvailability}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                  {currentSession.station.amenities &&
                    currentSession.station.amenities.length > 0 && (
                      <div className="pt-2 border-t border-gray-200">
                        <p className="text-xs text-gray-500 mb-2">Amenities:</p>
                        <div className="flex flex-wrap gap-2">
                          {currentSession.station.amenities.map(
                            (amenity, index) => (
                              <span
                                key={index}
                                className="px-2 py-1 text-xs bg-white border border-gray-200 rounded-full text-gray-700"
                              >
                                {amenity}
                              </span>
                            )
                          )}
                        </div>
                      </div>
                    )}
                  {currentSession.station.connectorTypes &&
                    currentSession.station.connectorTypes.length > 0 && (
                      <div className="pt-2 border-t border-gray-200">
                        <p className="text-xs text-gray-500 mb-2">
                          Connector Types:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {currentSession.station.connectorTypes.map(
                            (type, index) => (
                              <span
                                key={index}
                                className="px-2 py-1 text-xs bg-blue-50 border border-blue-200 rounded-full text-blue-700"
                              >
                                {type}
                              </span>
                            )
                          )}
                        </div>
                      </div>
                    )}
                </div>
              )}

              <div className="space-y-4">
                {/* Battery values are labeled by source; no gain is inferred. */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-gray-500">
                      Starting battery (user-reported)
                    </p>
                    <p className="font-medium text-gray-900">
                      {currentSession.batteryLevelStartSource ===
                        "user-reported" &&
                      currentSession.batteryLevelStart !== null &&
                      currentSession.batteryLevelStart !== undefined
                        ? `${currentSession.batteryLevelStart}%`
                        : "Unavailable"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">
                      Current battery level
                    </p>
                    <p className="font-medium text-gray-900">
                      {currentSession.batteryLevelSource === "user-reported" &&
                      currentSession.batteryLevel !== null &&
                      currentSession.batteryLevel !== undefined
                        ? `${currentSession.batteryLevel}% (user-reported)`
                        : currentSession.batteryLevelSource ===
                              "charger-telemetry" &&
                            currentSession.batteryLevel !== null &&
                            currentSession.batteryLevel !== undefined
                          ? `${currentSession.batteryLevel}% (charger telemetry)`
                          : "Unavailable"}
                    </p>
                  </div>
                </div>

                {/* Detailed Charging Metrics */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="flex items-center gap-2 mb-1">
                      <Clock className="h-3.5 w-3.5 text-gray-400" />
                      <p className="text-xs text-gray-500">Duration</p>
                    </div>
                    <p className="text-lg font-semibold text-gray-900">
                      {formatDuration(
                        realTimeDuration > 0
                          ? realTimeDuration
                          : currentSession.duration
                      )}
                    </p>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="flex items-center gap-2 mb-1">
                      <Zap className="h-3.5 w-3.5 text-gray-400" />
                      <p className="text-xs text-gray-500">Average Power</p>
                    </div>
                    <p className="text-lg font-semibold text-gray-900">
                      {formatSessionMetric(
                        currentSession.averagePower,
                        currentSession.metricProvenance,
                        1,
                        " kW"
                      )}
                    </p>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="flex items-center gap-2 mb-1">
                      <Battery className="h-3.5 w-3.5 text-gray-400" />
                      <p className="text-xs text-gray-500">Energy</p>
                    </div>
                    <p className="text-lg font-semibold text-gray-900">
                      {formatSessionMetric(
                        currentSession.energyDelivered,
                        currentSession.metricProvenance,
                        2,
                        " kWh"
                      )}
                    </p>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="flex items-center gap-2 mb-1">
                      <DollarSign className="h-3.5 w-3.5 text-gray-400" />
                      <p className="text-xs text-gray-500">Cost</p>
                    </div>
                    <p className="text-lg font-semibold text-gray-900">
                      {formatSessionMetric(
                        currentSession.totalCost,
                        currentSession.metricProvenance,
                        2,
                        "",
                        "NGN "
                      )}
                    </p>
                  </div>
                </div>

                {/* Additional verified session information */}
                {currentSession.stationRating !== undefined && (
                  <div className="pt-2 border-t border-gray-200">
                    <div className="flex items-center gap-3">
                      <Star className="h-4 w-4 text-gray-400" />
                      <div>
                        <p className="text-xs text-gray-500">Station Rating</p>
                        <p className="text-sm font-medium text-gray-900">
                          {currentSession.stationRating}/5
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex space-x-3">
                  <Button
                    onClick={handleStopCharging}
                    disabled={endSessionMutation.isPending}
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                  >
                    <StopCircle className="h-4 w-4 mr-2" />
                    {endSessionMutation.isPending
                      ? "Ending record..."
                      : "End Session Record"}
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1 border-gray-200"
                    onClick={() => setShowStationModal(true)}
                  >
                    <MapPin className="h-4 w-4 mr-2" />
                    View Station
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Sessions History */}
          <div>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-sm font-medium text-gray-700">
                Charging History
              </h3>
            </div>

            <Tabs
              value={activeTab}
              onValueChange={(value) =>
                setActiveTab(value as "recent" | "this-month" | "all-time")
              }
              className="w-full"
            >
              <TabsList className="grid w-full grid-cols-3 bg-gray-50">
                <TabsTrigger
                  value="recent"
                  className="data-[state=active]:bg-white"
                >
                  Recent
                </TabsTrigger>
                <TabsTrigger
                  value="this-month"
                  className="data-[state=active]:bg-white"
                >
                  This Month
                </TabsTrigger>
                <TabsTrigger
                  value="all-time"
                  className="data-[state=active]:bg-white"
                >
                  All Time
                </TabsTrigger>
              </TabsList>

              <TabsContent value="recent" className="mt-6">
                {renderHistoryContent(
                  "No recent sessions",
                  "Your charging history will appear here"
                )}
              </TabsContent>

              <TabsContent value="this-month" className="mt-6">
                {renderHistoryContent(
                  "No sessions this month",
                  "Your session records from this month will appear here"
                )}
              </TabsContent>

              <TabsContent value="all-time" className="mt-6">
                {renderHistoryContent(
                  "No sessions found",
                  "Your charging history will appear here"
                )}
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>

      {/* Start Charging Dialog */}
      <StartChargingDialog
        initialStationId={handedStation.current}
        open={showStartDialog}
        onOpenChange={handleStartDialogOpenChange}
        onStartCharging={handleStartCharging}
        userLocation={userLocation || undefined}
        sessionCheckState={sessionCheckState}
        onRetrySessionCheck={() => void activeSessionQuery.refetch()}
        isSessionCheckRetrying={activeSessionQuery.isFetching}
      />

      {/* Station Info Modal */}
      <StationInfoModal
        open={showStationModal}
        onOpenChange={setShowStationModal}
        station={
          currentSession?.station
            ? (currentSession.station as unknown as ChargingStation)
            : null
        }
      />
    </div>
  );
}
