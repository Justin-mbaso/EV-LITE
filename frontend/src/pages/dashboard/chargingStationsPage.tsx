import { stationVerificationLabel, canNavigateToStation } from "@/utils/stationVerification";
import { SelectedStationPanel } from "@/components/stations/SelectedStationPanel";
import { canPreviewStation, canRecordAtStation } from "@/utils/stationDirections";
import { resolveStationDestination, validateStationRouteEndpoint } from "@/services/map/stationDestination";
import { Button } from "@/components/ui/button";
import { stationDisplayName } from "@/utils/stationDisplayName";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ContextSheet, type SheetPosition } from "@/components/ContextSheet";
import { StatusLabel } from "@/components/ui/feedback";
import { useActiveChargingSession } from "@/services/hooks/chargingSessions";
import type {
  ChargingStation,
  LocationData,
  StationSearchFilters,
} from "@/types/ev";
import MapSurface from "@/components/MapSurface";
import RoutePreviewPanel, { type RoutePreviewStatus } from "@/components/navigation/RoutePreviewPanel";
import { getUserLocation, calculateDistance } from "@/utils/getLocation";
import {
  LocateFixed,
  PlugZap,
  UserRound,
  Filter,
  Navigation,
  Search,
  Loader2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chargingStationsApi } from "@/services/api/modules/chargingStations";
import {
  CONNECTOR_TYPES,
  POWER_LEVELS,
  DISTANCE_OPTIONS as DISTANCES,
} from "@/constants/charging";
import { useResolvedPrimaryVehicle } from "@/services/hooks/resolvedVehicle";
import {
  compareConnectorStandards,
  connectorMatchesFilter,
} from "@/utils/connectors";
import { Link, useNavigate, useLocation } from "react-router-dom";

import { requestNavigationLocation, type NavigationPosition } from "@/services/navigation/location";
import { calculateNavigationRoute, createDemoRoute } from "@/services/navigation/routeService";
import { useNavigationSession } from "@/hooks/useNavigationSession";
import type { NavigationRouteAlternative, NavigationRoutePlan } from "@/types/navigation";
import type { MapViewport, StationMapMarker } from "@/types/map";
import { geocodeLocation } from "@/services/map/geocodeService";

function hasValidCoordinates(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180 && !(latitude === 0 && longitude === 0)
  );
}

function getStationConnectorStandards(station: ChargingStation): string[] {
  return station.connectorTypes?.length
    ? station.connectorTypes
    : station.connectors.map((connector) => connector.type);
}

export default function ChargingStationsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationSession = useNavigationSession();
  const activeSession = useActiveChargingSession();
  const [sheetPosition, setSheetPosition] = useState<SheetPosition>("partial");
  const homeRef = useRef<HTMLDivElement>(null);
  const sheetHeight = useRef<ResizeObserver | null>(null);
  const routeRequest = useRef(0);
  const destinationRequest = useRef<AbortController | null>(null);
  const manualCamera = useRef(false);
  useEffect(() => () => { ++routeRequest.current; destinationRequest.current?.abort(); }, []);
  const [restorationError, setRestorationError] = useState(false);
  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [configuredStations, setConfiguredStations] = useState<ChargingStation[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadedScope, setLoadedScope] = useState<"real" | "demo">("real");
  const [stationDataReady, setStationDataReady] = useState(false);
  const [stationError, setStationError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<LocationData | null>(null);
  const [map, setMap] = useState<MapViewport | null>(null);
  const lastFit = useRef<{ map: MapViewport; key: string } | null>(null);
  const [resolvedDestination, setResolvedDestination] = useState<ChargingStation | null>(null);
  const selectedStation = navigationSession.selectedStation?.id === resolvedDestination?.id ? resolvedDestination : navigationSession.selectedStation;
  const setSelectedStation = navigationSession.selectStation;
  const [routePreview, setRoutePreview] = useState<{
    station: ChargingStation;
    status: RoutePreviewStatus;
    route: NavigationRoutePlan | null;
    origin: (LocationData & Partial<Pick<NavigationPosition, "accuracyMeters" | "timestamp">>) | null;
    error: string | null;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filters, setFilters] = useState<StationSearchFilters>({});
  const [filterDraft, setFilterDraft] = useState<StationSearchFilters>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [compatibilityDraft,setCompatibilityDraft]=useState(false);
  const [stationTab, setStationTab] = useState("all");
  const resolvedVehicle = useResolvedPrimaryVehicle();
  const primaryVehicleQuery = resolvedVehicle.primaryQuery;
  const primaryVehicle = resolvedVehicle.profile;
  const vehicleConnectorTypes = resolvedVehicle.connectors.filter(connector => connector.source !== "recognition").map(
    (connector) => connector.standard
  );
  const connectorDataPending = Boolean(
    primaryVehicle &&
      vehicleConnectorTypes.length === 0 &&
      ((primaryVehicle.catalogueVariantId &&
        resolvedVehicle.specificationQuery.isPending) ||
        resolvedVehicle.recognitionQuery.isPending)
  );
  const canCheckCompatibility =
    Boolean(primaryVehicle) &&
    !primaryVehicleQuery.isLoading &&
    !primaryVehicleQuery.isError &&
    !connectorDataPending &&
    vehicleConnectorTypes.length > 0;



  const initializeLocation = async () => {
    setLocationError(null);

    try {
      const location = await getUserLocation({
        enableHighAccuracy: true,
        timeout: 10000,
      });

      setUserLocation(location);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to get location";
      setLocationError(errorMessage);
      setUserLocation(null);
    }
  };

  const loadCompanyStations = useCallback(async (scope: "real" | "demo" = "real") => {
    setLoading(true);
    setStationError(null);
    try {
      const response = await chargingStationsApi.getCompany(scope);
      setLoadedScope(scope);
      setStationDataReady(true);
      setConfiguredStations(response.uiStations);
      setStations(response.uiStations);
    } catch {
      setStationError("Station listings could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCompanyStations();
    void initializeLocation();
  }, [loadCompanyStations]);

  const loadNearbyStations = async (
    location: LocationData,
    appliedFilters: StationSearchFilters,
    locationQuery: string
  ) => {
    setLoading(true);
    setStationError(null);
    try {
      const connectorTypeParam =
        (appliedFilters.connectorType && appliedFilters.connectorType[0]) || "All Types";
      const resp = await chargingStationsApi.search({
        location: locationQuery || `${location.latitude},${location.longitude}`,
        scope: appliedFilters.scope ?? "real",
        connectorType: connectorTypeParam as
          | "Type2"
          | "CCS"
          | "CHAdeMO"
          | "Type1"
          | "GB/T"
          | "All Types",
        minPower: appliedFilters.minPower,
        maxDistance: appliedFilters.maxDistance
          ? appliedFilters.maxDistance
          : undefined, // km -> km
        coordinates: { lat: location.latitude, lng: location.longitude },
      });
      setStations(resp.uiStations);
    } catch {
      setStationError("Station data could not be updated. Existing listings remain available.");
      setStations(configuredStations);
    } finally {
      setLoading(false);
    }
  };

  const calculateRoutePreview = async (station: ChargingStation, origin: LocationData) => {
    const request = ++routeRequest.current;
    setRoutePreview({ station, status: "calculating", route: null, origin, error: null });
    try {
      const route = await calculateNavigationRoute(origin, {
        latitude: station.latitude,
        longitude: station.longitude,
      });
      validateStationRouteEndpoint(route, station);
      if (request === routeRequest.current) setRoutePreview({ station, status: "ready", route, origin, error: null });
    } catch (error) {
      if (request !== routeRequest.current) return;
      setRoutePreview({
        station,
        status: "error",
        route: null,
        origin,
        error: error instanceof Error ? error.message : "The route could not be calculated.",
      });
    }
  };

  const startRoutePreview = async (station: ChargingStation) => {
    const request = ++routeRequest.current;
    if (!canPreviewStation(station) && !canNavigateToStation(station)) return;
    destinationRequest.current?.abort();
    const controller = new AbortController();
    destinationRequest.current = controller;
    setSelectedStation(station);
    setRoutePreview({ station, status: "resolving", route: null, origin: null, error: null });
    let destination: ChargingStation;
    try {
      destination = await resolveStationDestination(station, controller.signal);
      if (request !== routeRequest.current) return;
      const duplicate = configuredStations.some(other => other.id !== destination.id && hasValidCoordinates(other.latitude, other.longitude) && Math.abs(other.latitude - destination.latitude) < 0.00001 && Math.abs(other.longitude - destination.longitude) < 0.00001);
      if (duplicate) throw new Error("This address matched another listed site. Retry after checking the station address.");
      setResolvedDestination(destination);
      map?.panTo({ latitude: destination.latitude, longitude: destination.longitude });
      setRoutePreview({ station: destination, status: "locating", route: null, origin: null, error: null });
    } catch (error) {
      if (request === routeRequest.current) setRoutePreview({ station, status: "error", route: null, origin: null, error: error instanceof Error ? error.message : "The destination is unavailable. Try again." });
      return;
    }
    try {
      const position = await requestNavigationLocation();
      if (request !== routeRequest.current) return;
      setUserLocation({ latitude: position.latitude, longitude: position.longitude });
      await calculateRoutePreview(destination, position);
    } catch (error) {
      if (request !== routeRequest.current) return;
      setRoutePreview({
        station: destination,
        status: "manual",
        route: null,
        origin: null,
        error: error instanceof Error ? error.message : "Current location is unavailable.",
      });
    }
  };

  const calculateManualRoute = async (latitude: number, longitude: number) => {
    if (!routePreview || !hasValidCoordinates(latitude, longitude)) return;
    const origin = { latitude, longitude };
    setUserLocation(origin);
    await calculateRoutePreview(routePreview.station, origin);
  };

  const useDemoRoute = () => {
    if (routePreview?.station.listingStatus !== "demonstration") return;
    if (!import.meta.env.DEV || !routePreview?.origin) return;
    try {
      const route = createDemoRoute(routePreview.origin, {
        latitude: routePreview.station.latitude,
        longitude: routePreview.station.longitude,
      });
      setRoutePreview({ ...routePreview, status: "ready", route, error: null });
    } catch (error) {
      setRoutePreview({
        ...routePreview,
        status: "error",
        error: error instanceof Error ? error.message : "The demo route could not be prepared.",
      });
    }
  };

  const startNavigation = () => {
    if (!routePreview?.route || (routePreview.station.listingStatus === "demonstration" && routePreview.route.source !== "demo")) return;
    navigationSession.setPlan({ station: routePreview.station, route: routePreview.route });
    navigate("/dashboard/navigation");
  };

  const selectRouteAlternative = (alternative: NavigationRouteAlternative) => {
    setRoutePreview((current) => {
      if (!current?.route) return current;
      const currentAlternative: NavigationRouteAlternative = {
        distanceMeters: current.route.distanceMeters,
        durationMillis: current.route.durationMillis ?? 0,
        path: current.route.path,
        steps: current.route.steps,
      };
      return {
        ...current,
        route: {
          ...current.route,
          distanceMeters: alternative.distanceMeters,
          durationMillis: alternative.durationMillis,
          path: alternative.path,
          steps: alternative.steps,
          alternatives: [
            ...(current.route.alternatives ?? []).filter((candidate) => candidate !== alternative),
            currentAlternative,
          ],
        },
      };
    });
  };

  const handleStationClick = useCallback((station: ChargingStation) => {
    ++routeRequest.current;
    destinationRequest.current?.abort();
    setResolvedDestination(null);
    navigationSession.clearPlan();
    setSelectedStation(station);
    setSheetPosition("partial");
    setRoutePreview(null);
    const validStationLocation = hasValidCoordinates(station.latitude, station.longitude);
    if (map && validStationLocation) {
      map.setCenter({ latitude: station.latitude, longitude: station.longitude });
      map.setZoom(15);
    }

  }, [map, navigationSession, setSelectedStation]);

  const handleSearch = async (appliedFilters: StationSearchFilters = filters) => {
    setStationError(null);
    const locationQuery = searchQuery.trim();
    let sourceStations = configuredStations;
    const scope = appliedFilters.scope ?? "real";
    if (scope !== loadedScope) {
      setLoading(true); setStationError(null);
      try {
        const response = await chargingStationsApi.getCompany(scope);
        sourceStations = response.uiStations; setConfiguredStations(sourceStations); setLoadedScope(scope);
      } catch { setStationError("Station listings could not be loaded."); return; }
      finally { setLoading(false); }
    }
    let searchLocation = userLocation;
    if (locationQuery && !sourceStations.some(station => (station.name + " " + station.address).toLowerCase().includes(locationQuery.toLowerCase()))) {
      try {
        searchLocation = await geocodeLocation(locationQuery);

      } catch (error) {
        const message = error instanceof Error ? error.message : "Location search failed.";
        if (!/not configured|unavailable/i.test(message)) {
          setStationError(message);
          return;
        }
        searchLocation = null;
      }
    }
    setRoutePreview(null);
    ++routeRequest.current;
    destinationRequest.current?.abort();
    setResolvedDestination(null);
    setSelectedStation(null); // Clear selection
    if (searchLocation && !sourceStations.some(station => locationQuery && (station.name + " " + station.address).toLowerCase().includes(locationQuery.toLowerCase()))) {
      await loadNearbyStations(searchLocation, appliedFilters, locationQuery);
      return;
    }

    if (appliedFilters.maxDistance && !searchLocation) {
      setStationError("Allow location access or search for a place to filter by distance.");
      return;
    }

    const query = locationQuery.toLowerCase();
    setStations(
      sourceStations.filter((station) => {
        const matchesText = !query || `${station.name} ${station.address}`.toLowerCase().includes(query);
        const selectedConnectorTypes = appliedFilters.connectorType?.filter((type) => type !== "All Types");
        const matchesConnector =
          !selectedConnectorTypes?.length ||
          getStationConnectorStandards(station).some((type) =>
            selectedConnectorTypes.some((selected) => connectorMatchesFilter(selected, type))
          );
        const matchesPower =
          appliedFilters.minPower == null ||
          (station.powerOutput != null && station.powerOutput >= appliedFilters.minPower);
        const distance = getDistance(station);
        const matchesDistance = appliedFilters.maxDistance == null || (distance != null && distance <= appliedFilters.maxDistance);
        return matchesText && matchesConnector && matchesPower && matchesDistance;
      })
    );
  };

  const handleFilterChange = (key: keyof StationSearchFilters, value: string) => {
    setFilterDraft((prev) => {
      if (key === "scope") return { ...prev, scope: value === "demo" ? "demo" : "real" };
      if (key === "connectorType") {
        return {
          ...prev,
          connectorType: value === "All Types" ? undefined : [value],
        };
      }
      if (key === "minPower") {
        return { ...prev, minPower: Number(value) || undefined };
      }
      if (key === "maxDistance") {
        return { ...prev, maxDistance: Number(value) || undefined };
      }
      return prev;
    });
  };

  const applyFilters = async () => {
    setFilters(filterDraft);
    setStationTab(compatibilityDraft&&canCheckCompatibility?"compatible":"all");
    setFiltersOpen(false);
    await handleSearch(filterDraft);
  };

  const clearFilters = async () => {
    setFilterDraft({});
    setFilters({});
    setStationTab("all");
    setCompatibilityDraft(false);
    setFiltersOpen(false);
    await handleSearch({});
  };

  const getDistance = (station: ChargingStation) => {
    if (
      !userLocation ||
      !hasValidCoordinates(station.latitude, station.longitude) ||
      !hasValidCoordinates(userLocation.latitude, userLocation.longitude)
    ) return null;
    return calculateDistance(
      userLocation.latitude,
      userLocation.longitude,
      station.latitude,
      station.longitude
    );
  };

  const getCompatibility = (station: ChargingStation) => {
    if (!primaryVehicle || !vehicleConnectorTypes.length) return "unknown" as const;
    return compareConnectorStandards(vehicleConnectorTypes, getStationConnectorStandards(station));
  };

  const renderSelectField = (
    label: string,
    id: string,
    options: Array<{ value: string; label: string }>,
    onValueChange: (value: string) => void,
    placeholder: string,
    value?: string
  ) => (
    <div className="relative space-y-1.5">
      <Label htmlFor={id} className="text-xs font-semibold text-slate-700">{label}</Label>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger id={id} className="h-10 rounded-lg border-slate-200 focus-visible:ring-ev-green">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent className="z-50 bg-white">
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              className="hover:bg-gray-100"
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  const compatibleStations = useMemo(
    () => canCheckCompatibility
      ? stations.filter((station) =>
          getStationConnectorStandards(station).some((type) =>
            compareConnectorStandards(vehicleConnectorTypes, [type]) === "compatible"
          )
        )
      : [],
    [canCheckCompatibility, stations, vehicleConnectorTypes]
  );
  const visibleStations = useMemo(
    () => stationTab === "compatible" && canCheckCompatibility
      ? compatibleStations
      : stations,
    [canCheckCompatibility, compatibleStations, stationTab, stations]
  );
  const displayStations = useMemo(() => visibleStations.map(station => station.id === resolvedDestination?.id ? resolvedDestination : station), [visibleStations, resolvedDestination]);
  const activeFilterCount = [
    filters.connectorType?.some((type) => type !== "All Types"),
    filters.minPower != null,
    filters.maxDistance != null,
  ].filter(Boolean).length;

  useEffect(() => {
    if (!canCheckCompatibility) setStationTab("all");
  }, [canCheckCompatibility]);

  useEffect(() => {
    if (!stationDataReady || loading || stationError) return;
    if (selectedStation && !visibleStations.some((station) => station.id === selectedStation.id)) {
      setSelectedStation(null);
      setRoutePreview(null);
    }
  }, [selectedStation, visibleStations, setSelectedStation, stationDataReady, loading, stationError]);

  // Prepare markers for MapComponent
  const mapMarkers = useMemo<StationMapMarker[]>(() => displayStations
    .filter((station) => hasValidCoordinates(station.latitude, station.longitude))
    .map((station) => ({
      id: station.id,
      position: { lat: station.latitude, lng: station.longitude },
      title: station.name,
      description: station.address,
      selected: selectedStation?.id === station.id,
      onClick: () => handleStationClick(station),
    })), [handleStationClick, selectedStation?.id, displayStations]);

  useEffect(() => {
    if (!map) return;
    const locations = visibleStations
      .filter((station) => hasValidCoordinates(station.latitude, station.longitude))
      .map((station) => ({ latitude: station.latitude, longitude: station.longitude }));
    const key = locations.map(({ latitude, longitude }) => `${latitude},${longitude}`).sort().join("|");
    if (lastFit.current?.map === map && lastFit.current.key === key) return;
    lastFit.current = { map, key };
    if (manualCamera.current) return;
    if (userLocation && hasValidCoordinates(userLocation.latitude, userLocation.longitude)) { map.panTo(userLocation); map.setZoom(12); }
    else if (locations.length > 0) map.fitCoordinates(locations);
  }, [map, visibleStations, userLocation]);

  useEffect(() => {
    if (!map || !routePreview?.route || routePreview.route.path.length < 2) return;
    map.fitCoordinates(routePreview.route.path, 72);
  }, [map, routePreview?.route]);

  useEffect(() => {
    const refit = () => {
      if (!map || manualCamera.current || selectedStation || routePreview) return;
      requestAnimationFrame(() => map.fitCoordinates(visibleStations.filter(s=>hasValidCoordinates(s.latitude,s.longitude)).map(s=>({latitude:s.latitude,longitude:s.longitude})), 28));
    };
    window.addEventListener("resize",refit);
    return () => window.removeEventListener("resize",refit);
  }, [map, selectedStation, routePreview, visibleStations]);

  const firstStationWithCoordinates = visibleStations.find((station) =>
    hasValidCoordinates(station.latitude, station.longitude)
  );
  const validUserLocation = userLocation && hasValidCoordinates(
    userLocation.latitude,
    userLocation.longitude
  ) ? userLocation : null;
  const mapCenter = validUserLocation ?? (firstStationWithCoordinates
    ? { latitude: firstStationWithCoordinates.latitude, longitude: firstStationWithCoordinates.longitude }
    : null);

  useEffect(() => {
    const element = homeRef.current;
    if (!element) return;
    const sheet = element.querySelector(".context-sheet");
    if (!sheet) return;
    const observer = new ResizeObserver(() => element.style.setProperty("--sheet-height", sheet.getBoundingClientRect().height + "px"));
    observer.observe(sheet);
    sheetHeight.current = observer;
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!navigationSession.restoreId || loading || !configuredStations.length) return;
    const station = configuredStations.find(s => s.id === navigationSession.restoreId || s.aliases?.includes(navigationSession.restoreId!));
    if (station) navigationSession.selectStation(station);
    else setRestorationError(true);
  }, [configuredStations, loading, navigationSession]);
  useEffect(() => {
    const preview = location.state?.showRoutePreview && navigationSession.plan ? {station:navigationSession.plan.station,route:navigationSession.plan.route,origin:navigationSession.plan.route.origin} : null;
    if (preview) { setRoutePreview({ ...preview, status: "ready", error: null }); setSheetPosition("full"); navigate("/dashboard/home", { replace: true, state: null }); }
  }, [location.state, navigate, navigationSession.plan]);
  const closeSelection = () => { ++routeRequest.current; destinationRequest.current?.abort(); setResolvedDestination(null); setRoutePreview(null); navigationSession.clearPlan(); setSelectedStation(null); setSheetPosition("partial"); };
  const demoPreview = () => {
    if (!selectedStation || !validUserLocation) return;
    const route = createDemoRoute(validUserLocation, {latitude:selectedStation.latitude,longitude:selectedStation.longitude});
    setRoutePreview({station:selectedStation,status:"ready",origin:validUserLocation,route,error:null});
  };
  return <div className="mobility-home" ref={homeRef}>
    <div className="home-map"><MapSurface center={mapCenter} followCenter={false} markers={mapMarkers} routePath={routePreview?.route?.path} userLocation={validUserLocation} onMapLoad={setMap} onMapInteractionStart={()=>{manualCamera.current=true}} /></div>
    <form className="home-search" onSubmit={e => {e.preventDefault();void handleSearch();}}>
      <Search aria-hidden="true" /><Input id="station-location-search" aria-label="Search location" placeholder="Where to charge?" value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} />
      <Button type="submit" size="icon" variant="ghost" aria-label="Search stations" disabled={loading}><Navigation aria-hidden="true" /></Button>
      <Popover open={filtersOpen} onOpenChange={open=>{if(open){setFilterDraft(filters);setCompatibilityDraft(stationTab==="compatible")}setFiltersOpen(open)}}>
        <PopoverTrigger asChild><Button type="button" variant="secondary" size="icon" aria-label="Filters"><Filter aria-hidden="true" />{activeFilterCount>0&&<span className="filter-count">{activeFilterCount}</span>}</Button></PopoverTrigger>
        <PopoverContent align="end" className="w-[min(340px,calc(100vw-32px))] space-y-4"><h2 className="text-xl font-bold">Filters</h2>
          {renderSelectField("Listings","station-scope-filter",[{value:"real",label:"Real installations"},{value:"demo",label:"Demonstration only"}],v=>handleFilterChange("scope",v),"Real installations",filterDraft.scope??"real")}
          {renderSelectField("Connector type","station-connector-filter",CONNECTOR_TYPES,v=>handleFilterChange("connectorType",v),"Any connector",filterDraft.connectorType?.[0]??"All Types")}
          {renderSelectField("Minimum power","station-power-filter",POWER_LEVELS,v=>handleFilterChange("minPower",v),"Any power",String(filterDraft.minPower??0))}
          {renderSelectField("Maximum distance","station-distance-filter",DISTANCES,v=>handleFilterChange("maxDistance",v),"Any distance",filterDraft.maxDistance?.toString())}
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" disabled={!canCheckCompatibility} checked={compatibilityDraft&&canCheckCompatibility} onChange={e=>setCompatibilityDraft(e.target.checked)} />Compatible with my vehicle</label>
          {!canCheckCompatibility&&<p className="text-sm text-muted-foreground">Your vehicle’s connectors are unknown.</p>}
          <div className="flex justify-between"><Button variant="ghost" type="button" onClick={()=>void clearFilters()}>Clear</Button><Button type="button" disabled={loading} onClick={()=>void applyFilters()}>Apply filters</Button></div>
        </PopoverContent>
      </Popover>
      <Link to="/dashboard/account" className="home-account" aria-label="Account and settings"><UserRound aria-hidden="true" /></Link>
    </form>
    <Button className="home-recenter" size="icon" variant="secondary" aria-label="Recenter map" onClick={()=>{if(validUserLocation){map?.panTo(validUserLocation);map?.setZoom(14)}else void initializeLocation()}}><LocateFixed /></Button>
    <ContextSheet position={sheetPosition} onPosition={setSheetPosition}>
      {activeSession.data&&<Link className="journey-return" to="/dashboard/charging">View active session <Navigation size={18} /></Link>}
      {!activeSession.data&&navigationSession.plan&&<Link className="journey-return" to="/dashboard/navigation">Resume journey <Navigation size={18} /></Link>}
      {restorationError&&<p className="action-error" role="alert">Your previous stop is unavailable. Choose another station.</p>}
      {routePreview?.status === "ready" ? <><RoutePreviewPanel station={routePreview.station} status={routePreview.status} route={routePreview.route} error={routePreview.error}
        onClose={()=>{++routeRequest.current;destinationRequest.current?.abort();setRoutePreview(null)}} onRetryLocation={()=>void startRoutePreview(routePreview.station)}
        onCalculateManual={(lat,lng)=>void calculateManualRoute(lat,lng)} onRetryRoute={()=>routePreview.origin&&void calculateRoutePreview(routePreview.station,routePreview.origin)}
        onUseDemoRoute={useDemoRoute} canUseDemoRoute={import.meta.env.DEV&&routePreview.station.listingStatus==="demonstration"&&Boolean(routePreview.origin)} onStartNavigation={startNavigation} onSelectAlternative={selectRouteAlternative} /><Button variant="secondary" disabled={!canRecordAtStation(routePreview.station)} onClick={()=>navigate(`/dashboard/charging?station=${encodeURIComponent(routePreview.station.id)}${primaryVehicle?.id?`&vehicle=${encodeURIComponent(primaryVehicle.id)}`:""}`)}>Start session</Button></>
      : selectedStation ? <SelectedStationPanel key={selectedStation.id} station={selectedStation}
        title={stationDisplayName(selectedStation.name, selectedStation.listingStatus)} label={stationVerificationLabel(selectedStation)}
        status={routePreview?.status === "error" || routePreview?.status === "manual" ? "Route unavailable · retry directions" : routePreview ? "Finding route" : undefined}
        connectors={getStationConnectorStandards(selectedStation)} distance={getDistance(selectedStation)} compatibility={getCompatibility(selectedStation)}
        busy={Boolean(routePreview && ["resolving", "locating", "calculating"].includes(routePreview.status))}
        canDirect={selectedStation.listingStatus !== "demonstration"} canRecord={canRecordAtStation(selectedStation)}
        onBack={closeSelection} onDirections={() => {
          ++routeRequest.current; destinationRequest.current?.abort();
          navigationSession.clearPlan(); navigationSession.selectStation(selectedStation);
          navigate(`/dashboard/navigation?station=${encodeURIComponent(selectedStation.id)}`);
        }}
        onSession={() => navigate(`/dashboard/charging?station=${encodeURIComponent(selectedStation.id)}${primaryVehicle?.id ? `&vehicle=${encodeURIComponent(primaryVehicle.id)}` : ""}`)}
        onRetryLocation={() => void startRoutePreview(selectedStation)}
        onManualOrigin={routePreview && ["manual", "error"].includes(routePreview.status) && canNavigateToStation(routePreview.station) ? (latitude, longitude) => void calculateManualRoute(latitude, longitude) : undefined}
        extraDetails={import.meta.env.DEV && selectedStation.listingStatus === "demonstration" ? <Button variant="ghost" disabled={!validUserLocation} onClick={demoPreview}>Explore demo navigation</Button> : null} />
      : <><div className="station-list-title"><h1>Charging stations</h1><span>{visibleStations.length}</span></div>
        {locationError&&<p className="location-message" role="status">Location unavailable. Distances are hidden. <button onClick={()=>void initializeLocation()}>Retry location</button></p>}
        {stationError&&<div className="action-error" role="alert">{stationError}<Button size="sm" variant="ghost" onClick={()=>void loadCompanyStations(filters.scope ?? "real")}>Retry</Button></div>}
        {loading?<p role="status"><Loader2 className="animate-spin" />Finding stations…</p>:!visibleStations.length?<div className="empty-stations"><p>No stations found</p><Button variant="secondary" onClick={()=>void clearFilters()}>Clear filters</Button></div>:<div className="home-stations">{visibleStations.map(s=><button key={s.id} className="home-station-row" onClick={()=>handleStationClick(s)}>
          <span className="station-glyph"><PlugZap aria-hidden="true" /></span><span className="station-row-copy"><strong>{stationDisplayName(s.name,s.listingStatus)}</strong><small>{s.address}</small><span>{s.powerOutput!=null?s.powerOutput+" kW · ":""}{getStationConnectorStandards(s).join(" / ")||"Connectors unavailable"}{getDistance(s)!=null?" · "+getDistance(s)?.toFixed(1)+" km":""}</span></span>
          {stationVerificationLabel(s)&&<StatusLabel>{stationVerificationLabel(s)}</StatusLabel>}</button>)}</div>}
      </>}
    </ContextSheet>
  </div>;
}
