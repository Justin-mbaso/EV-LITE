import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import * as chargingStationsApi from "@/services/api/modules/chargingStations";
import type { ChargingStation, ChargingConnector } from "@/types/ev";
import { getErrorMessage } from "@/lib/utils";
import { MapPin, Zap, Loader2 } from "lucide-react";
import { useEffect, useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

const startChargingSchema = z.object({
  stationId: z.string().min(1, "Please select a charging station"),
  connectorId: z.string().min(1, "Please select a connector"),
  batteryLevelStart: z
    .number()
    .min(0, "Battery level must be between 0 and 100")
    .max(100, "Battery level must be between 0 and 100"),
});

type StartChargingFormData = z.infer<typeof startChargingSchema>;

interface StartChargingDialogProps {
  initialStationId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStartCharging: (data: {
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
  }) => Promise<void>;
  userLocation?: { latitude: number; longitude: number };
  sessionCheckState: "checking" | "failed" | "active" | "ready";
  onRetrySessionCheck: () => void;
  isSessionCheckRetrying: boolean;
}

export function StartChargingDialog({
  initialStationId,
  open,
  onOpenChange,
  onStartCharging,
  userLocation,
  sessionCheckState,
  onRetrySessionCheck,
  isSessionCheckRetrying,
}: StartChargingDialogProps) {
  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [selectedStation, setSelectedStation] =
    useState<ChargingStation | null>(null);
  const [availableConnectors, setAvailableConnectors] = useState<
    ChargingConnector[]
  >([]);
  const [loadingStations, setLoadingStations] = useState(false);
  const [stationLoadError, setStationLoadError] = useState(false);
  const [comboboxSearchQuery, setComboboxSearchQuery] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    watch,
    setValue,
    reset,
  } = useForm<StartChargingFormData>({
    resolver: zodResolver(startChargingSchema),
    defaultValues: {
      stationId: "",
      connectorId: "",
    },
  });

  const watchedStationId = watch("stationId");
  const watchedConnectorId = watch("connectorId");

  // Load stations when dialog opens
  useEffect(() => {
    if (open) {
      loadStations();
      reset();
      setSelectedStation(null);
      setAvailableConnectors([]);
      setSubmitError(null);
      setComboboxSearchQuery("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, userLocation]);

  useEffect(() => {
    if (!open || !initialStationId || !stations.length) return;
    const station = stations.find(s => s.id === initialStationId);
    if (station) setValue("stationId", station.id);
  }, [open, initialStationId, stations, setValue]);

  // Update available connectors when station changes
  useEffect(() => {
    if (watchedStationId && stations.length > 0) {
      const station = stations.find((s) => s.id === watchedStationId);
      if (station) {
        setSelectedStation(station);
        const listedTypes = station.connectors;
        setAvailableConnectors(listedTypes);
        // Reset the selection when the type is not listed for this station.
        if (
          watchedConnectorId &&
          !listedTypes.find((c) => c.id === watchedConnectorId)
        ) {
          setValue("connectorId", "");
        }
      }
    } else {
      setSelectedStation(null);
      setAvailableConnectors([]);
    }
  }, [watchedStationId, stations, watchedConnectorId, setValue]);

  const loadStations = async (searchQuery?: string) => {
    setLoadingStations(true);
    setStationLoadError(false);
    try {
      if (searchQuery && searchQuery.trim()) {
        const response = await chargingStationsApi.searchChargingStations({
          location: searchQuery,
          coordinates: userLocation
            ? { lat: userLocation.latitude, lng: userLocation.longitude }
            : undefined,
        });
        setStations(response.uiStations);
      } else if (userLocation && !initialStationId) {
        const response = await chargingStationsApi.searchChargingStations({
          location: `${userLocation.latitude},${userLocation.longitude}`,
          coordinates: {
            lat: userLocation.latitude,
            lng: userLocation.longitude,
          },
        });
        setStations(response.uiStations);
      } else {
        // Fallback: get configured station listings
        const response = await chargingStationsApi.getCompanyStations();
        setStations(response.uiStations);
      }
    } catch (error) {
      setStationLoadError(true);
      console.error("Error loading stations:", error);
    } finally {
      setLoadingStations(false);
    }
  };

  // Debounce API search when combobox search query changes
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      loadStations(comboboxSearchQuery);
    }, 300);

    return () => clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comboboxSearchQuery]);

  // Convert stations to combobox options
  const stationOptions = useMemo(() => {
    return stations.map((station) => ({
      value: station.id,
      label: station.name,
      triggerLabel: (
        <div className="flex items-center gap-2 flex-1 text-left">
          <MapPin className="h-4 w-4 text-gray-400 shrink-0" />
          <div className="flex flex-col min-w-0">
            <span className="font-medium truncate">{station.name}</span>
            <span className="text-xs text-gray-500 truncate">
              {station.address}
              {station.distance != null && ` • ${station.distance.toFixed(1)} km away`}
            </span>
          </div>
        </div>
      ),
      render: (
        <div className="flex items-center gap-2 flex-1">
          <MapPin className="h-4 w-4 text-gray-400 shrink-0" />
          <div className="flex flex-col min-w-0 flex-1">
            <span className="font-medium">{station.name}</span>
            <span className="text-xs text-gray-500">
              {station.address}
              {station.distance != null && ` • ${station.distance.toFixed(1)} km away`}
            </span>
          </div>
        </div>
      ),
    }));
  }, [stations]);

  const onSubmit = async (data: StartChargingFormData) => {
    try {
      setSubmitError(null);

      if (sessionCheckState !== "ready") {
        return;
      }

      if (!selectedStation) {
        setSubmitError("Please select a charging station");
        return;
      }

      // Find the selected connector to get its type
      const selectedConnector = selectedStation.connectors.find(
        (c) => c.id === data.connectorId
      );

      if (!selectedConnector) {
        setSubmitError("Selected connector not found");
        return;
      }

      // Convert selected station to backend format
      const stationForBackend: {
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
      } = {
        id: selectedStation.id,
        name: selectedStation.name,
        address: selectedStation.address,
        location: {
          lat: selectedStation.latitude,
          lng: selectedStation.longitude,
        },
        connectorTypes:
          selectedStation.connectorTypes ??
          selectedStation.connectors.map((connector) => connector.id),
        powerOutput: selectedStation.powerOutput,
        isCompanyStation: false,
        distance: selectedStation.distance,
        amenities: selectedStation.amenities,
        operatingHours:
          typeof selectedStation.operatingHours === "string"
            ? selectedStation.operatingHours
            : selectedStation.operatingHours
              ? formatOperatingHours(selectedStation.operatingHours)
              : undefined,
        pricePerKWh: selectedStation.pricing?.basePrice,
      };

      // Validate that the connector type is available at this station
      // This is a frontend validation to help catch issues early
      if (!stationForBackend.connectorTypes.includes(selectedConnector.id)) {
        setSubmitError(
          `Connector type ${selectedConnector.type} is not available at this station`
        );
        return;
      }

      await onStartCharging({
        stationId: data.stationId,
        connectorId: selectedConnector.id,
        connectorType: selectedConnector.id,
        batteryLevelStart: data.batteryLevelStart,
        station: stationForBackend,
      });
      onOpenChange(false);
      reset();
    } catch (error) {
      setSubmitError(getErrorMessage(error));
      console.error("Error starting charging:", error);
    }
  };

  // Helper function to format operating hours
  const formatOperatingHours = (hours: {
    monday: { open: string; close: string; is24Hours?: boolean };
    tuesday: { open: string; close: string; is24Hours?: boolean };
    wednesday: { open: string; close: string; is24Hours?: boolean };
    thursday: { open: string; close: string; is24Hours?: boolean };
    friday: { open: string; close: string; is24Hours?: boolean };
    saturday: { open: string; close: string; is24Hours?: boolean };
    sunday: { open: string; close: string; is24Hours?: boolean };
  }): string => {
    const allSame = Object.values(hours).every(
      (day) => day.is24Hours || (day.open === "00:00" && day.close === "23:59")
    );

    if (allSame && hours.monday.is24Hours) {
      return "24/7";
    }

    const weekdays = hours.monday;
    const weekends = hours.saturday;

    if (weekdays.open === weekends.open && weekdays.close === weekends.close) {
      return `Daily: ${weekdays.open} - ${weekdays.close}`;
    }

    return `Mon-Fri: ${weekdays.open} - ${weekdays.close}, Sat-Sun: ${weekends.open} - ${weekends.close}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[95vh] max-w-2xl overflow-y-auto overflow-x-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <DialogHeader className="border-b border-slate-100 pb-4">
          <DialogTitle className="text-xl font-bold tracking-tight text-ev-navy">
            Create App Session
          </DialogTitle>
          <DialogDescription className="mt-1.5 text-sm text-slate-600">
            Select a station and connector, then enter your starting battery
            level. This records an app-managed session and does not start a
            physical charger.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 pt-6">
          {sessionCheckState !== "ready" && (
            <div
              role={sessionCheckState === "failed" ? "alert" : "status"}
              className="flex flex-col items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="text-sm text-amber-900">
                {sessionCheckState === "checking"
                  ? "Checking whether an active session record already exists..."
                  : sessionCheckState === "failed"
                    ? "Active session status could not be verified. Retry before creating a record."
                    : "An active session record already exists. End it before creating another."}
              </p>
              {sessionCheckState === "failed" && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onRetrySessionCheck}
                  disabled={isSessionCheckRetrying}
                >
                  {isSessionCheckRetrying ? "Checking..." : "Retry check"}
                </Button>
              )}
            </div>
          )}

          {/* Station Search and Selection */}
          <div className="space-y-3">
            <Label
              htmlFor="stationId"
              className="text-sm font-medium text-gray-700"
            >
              Charging Station <span className="text-red-500">*</span>
            </Label>
            <Combobox
              id="stationId"
              options={stationOptions}
              value={watchedStationId}
              onValueChange={(value) => {
                setValue("stationId", value);
                setValue("connectorId", ""); // Reset connector when station changes
              }}
              placeholder="Search and select a charging station"
              searchPlaceholder="Search by location or station name..."
              emptyMessage={
                stationLoadError
                  ? "Station results could not be loaded. Use Retry below."
                  : "No stations found. Try searching with a different location."
              }
              isLoading={loadingStations}
              shouldFilter={false}
              onSearchChange={setComboboxSearchQuery}
              searchValue={comboboxSearchQuery}
            />
            {stationLoadError && (
              <div
                role="alert"
                className="flex flex-col items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="text-sm text-red-700">
                  Charging stations could not be loaded.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void loadStations(comboboxSearchQuery)}
                  disabled={loadingStations}
                >
                  {loadingStations ? "Loading..." : "Retry"}
                </Button>
              </div>
            )}
            {errors.stationId && (
              <p className="text-sm text-red-600 mt-1.5">
                {errors.stationId.message}
              </p>
            )}

            {/* Station Details */}
            {selectedStation && (
              <div className="mt-3 p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-[14px] text-gray-900 mb-1">
                      {selectedStation.name}
                    </p>
                    <p className="text-sm text-gray-600 flex items-start gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-gray-400 shrink-0 mt-0.5" />
                      <span className="break-words text-xs">
                        {selectedStation.address}
                      </span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {selectedStation.pricing?.basePrice != null && (
                      <p className="text-sm font-semibold text-gray-900">
                        Listed price: {selectedStation.pricing.currency} {selectedStation.pricing.basePrice.toFixed(2)}/kWh
                      </p>
                    )}
                    {selectedStation.rating && (
                      <p className="text-xs text-gray-600 mt-1">
                        ⭐ {selectedStation.rating.toFixed(1)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-4 pt-2 border-t border-gray-200 text-[12px]">
                  <span className="text-gray-600">Live availability not reported</span>
                  {selectedStation.distance != null && (
                    <span className="text-gray-600">
                      {selectedStation.distance.toFixed(1)} km away
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Connector Selection */}
          <div className="space-y-3">
            <Label
              htmlFor="connectorId"
              className="text-sm font-medium text-gray-700"
            >
              Connector Type for App Record <span className="text-red-500">*</span>
            </Label>
            {!selectedStation ? (
              <div className="p-4 border-2 border-dashed border-gray-200 rounded-lg text-center bg-gray-50/50">
                <p className="text-sm text-gray-500">
                  Please select a station first
                </p>
              </div>
            ) : availableConnectors.length === 0 ? (
              <div className="p-4 border-2 border-dashed border-red-200 rounded-lg text-center bg-red-50/30">
                <p className="text-sm text-red-600 font-medium">
                  No connector types are listed for this station
                </p>
              </div>
            ) : (
              <Select
                value={watchedConnectorId}
                onValueChange={(value) => setValue("connectorId", value)}
              >
                <SelectTrigger id="connectorId" className="h-11">
                  <SelectValue placeholder="Select a listed connector type" />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  {availableConnectors.map((connector) => (
                    <SelectItem key={connector.id} value={connector.id}>
                      <div className="flex items-center justify-between w-full gap-4">
                        <span className="font-medium">{connector.type}</span>
                        <span className="text-xs text-gray-600">
                          {connector.power != null ? connector.power + " kW station rated output" : "Power not listed"}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {errors.connectorId && (
              <p className="text-sm text-red-600 mt-1.5">
                {errors.connectorId.message}
              </p>
            )}
          </div>

          {selectedStation && (
            <p className="text-xs text-gray-500" role="note">
              Listed connector types do not indicate live port availability. This creates an app-managed record and does not connect to a physical charger.
            </p>
          )}

          {/* Battery Level */}
          <div className="space-y-3">
            <Label
              htmlFor="batteryLevelStart"
              className="text-sm font-medium text-gray-700"
            >
              Starting Battery Level (user-reported){" "}
              <span className="text-red-500">*</span>
            </Label>
            <div className="relative">
              <Input
                id="batteryLevelStart"
                type="number"
                min="0"
                max="100"
                placeholder="Enter current battery level (0-100)"
                className="h-11 pr-10"
                {...register("batteryLevelStart", {
                  valueAsNumber: true,
                })}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium pointer-events-none">
                %
              </span>
            </div>
            {errors.batteryLevelStart && (
              <p className="text-sm text-red-600 mt-1.5">
                {errors.batteryLevelStart.message}
              </p>
            )}
            <p className="text-xs text-gray-500">
              Enter the battery percentage shown by your vehicle (0-100%).
            </p>
          </div>

          {/* Error Message */}
          {submitError && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-700 font-medium">{submitError}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-6 border-t border-gray-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className="min-w-[100px]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                isSubmitting ||
                sessionCheckState !== "ready" ||
                !selectedStation ||
                availableConnectors.length === 0
              }
              className="bg-green-700 hover:bg-green-800 text-white min-w-[140px]"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Creating record...
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4 mr-2" />
                  Create App Session
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
