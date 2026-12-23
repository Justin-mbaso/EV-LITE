import { mapboxAccessToken } from "@/config/mapProvider";
import type { MapUserLocation, MapViewport, StationMapMarker } from "@/types/map";
import type { LocationData } from "@/types/ev";
import mapboxgl, { type Map as MapboxMap, type Marker as MapboxMarker } from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface MapboxMapSurfaceProps {
  center: LocationData | null;
  markers?: StationMapMarker[];
  routePath?: Array<LocationData>;
  userLocation?: MapUserLocation | null;
  onMapLoad?: (map: MapViewport) => void;
  onMapDragStart?: () => void;
  onMapDragEnd?: () => void;
  onMapInteractionStart?: () => void;
  followCenter?: boolean;
  mapStyle?: "discovery" | "navigation";
  className?: string;
  emptyMessage?: string;
}

function validLocation(location: LocationData): boolean {
  return Number.isFinite(location.latitude) && Number.isFinite(location.longitude) &&
    location.latitude >= -90 && location.latitude <= 90 &&
    location.longitude >= -180 && location.longitude <= 180 &&
    !(location.latitude === 0 && location.longitude === 0);
}

function validMarkers(markers: StationMapMarker[]): StationMapMarker[] {
  return markers.filter((marker) => validLocation({ latitude: marker.position.lat, longitude: marker.position.lng }));
}

function validPath(path: LocationData[]): LocationData[] {
  return path.every(validLocation) ? path : [];
}

function routeFeatures(path: LocationData[]) {
  const points = validPath(path);
  return { type: "FeatureCollection" as const, features: points.length > 1 ? [{
    type: "Feature" as const, properties: {},
    geometry: { type: "LineString" as const, coordinates: points.map(point => [point.longitude, point.latitude]) },
  }] : [] };
}

function createViewport(map: MapboxMap): MapViewport {
  return {
    setCenter: ({ latitude, longitude }) => map.setCenter([longitude, latitude]),
    panTo: ({ latitude, longitude }) => map.panTo([longitude, latitude]),
    setZoom: (zoom) => map.setZoom(zoom),
    getCenter: () => {
      const center = map.getCenter();
      return { latitude: center.lat, longitude: center.lng };
    },
    fitCoordinates: (locations, padding = 48) => {
      const points = locations.filter(validLocation);
      if (points.length === 0) return;
      if (points.length === 1) {
        map.easeTo({ center: [points[0].longitude, points[0].latitude], zoom: 13 });
        return;
      }
      const bounds = new mapboxgl.LngLatBounds();
      points.forEach(({ latitude, longitude }) => bounds.extend([longitude, latitude]));
      map.resize();
      map.fitBounds(bounds, { padding, maxZoom: 15, retainPadding: false });
    },
  };
}

function stationFeatures(markers: StationMapMarker[]) {
  return {
    type: "FeatureCollection" as const,
    features: validMarkers(markers).map((marker) => ({
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [marker.position.lng, marker.position.lat] },
      properties: { id: marker.id, selected: Boolean(marker.selected) },
    })),
  };
}

type StationMapFeature = {
  properties?: Record<string, unknown>;
  geometry?: { type: string; coordinates?: number[] };
};

export default function MapboxMapSurface({
  center,
  markers = [],
  routePath = [],
  userLocation,
  onMapLoad,
  onMapDragStart,
  onMapDragEnd,
  onMapInteractionStart,
  followCenter = true,
  mapStyle = "discovery",
  className = "h-full w-full",
}: MapboxMapSurfaceProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const initialCenterRef = useRef<LocationData | null>(null);
  const markersRef = useRef<StationMapMarker[]>(markers);
  const routeRef = useRef(routePath);
  routeRef.current=routePath;
  const userMarkerRef = useRef<MapboxMarker | null>(null);
  const popupRef = useRef<mapboxgl.Popup | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadAttempt,setLoadAttempt] = useState(0);
  const [tilesReady, setTilesReady] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [visibleClusterCount, setVisibleClusterCount] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(11);
  const [renderedRouteFeatures,setRenderedRouteFeatures]=useState(0);
  const [sourceRoutePoints,setSourceRoutePoints]=useState(0);
  markersRef.current = markers;
  const firstMarker = markers.find((marker) => validLocation({
    latitude: marker.position.lat,
    longitude: marker.position.lng,
  }));
  // Display-only Nigeria overview, never a station pin or routing destination.
  const hasInitialLocation = Boolean(center && validLocation(center)) || Boolean(firstMarker);
  const initialZoom = useRef(hasInitialLocation ? 11 : 5.3);
  const initialLatitude = center && validLocation(center) ? center.latitude : firstMarker?.position.lat ?? 9.082;
  const initialLongitude = center && validLocation(center) ? center.longitude : firstMarker?.position.lng ?? 8.6753;
  if (!initialCenterRef.current && initialLatitude != null && initialLongitude != null &&
      validLocation({ latitude: initialLatitude, longitude: initialLongitude })) {
    initialCenterRef.current = { latitude: initialLatitude, longitude: initialLongitude };
  }
  const canInitialize = initialCenterRef.current !== null;
  const callbackRef = useRef({ onMapLoad, onMapDragStart, onMapDragEnd, onMapInteractionStart });
  callbackRef.current = { onMapLoad, onMapDragStart, onMapDragEnd, onMapInteractionStart };

  useEffect(() => {
    const initial = initialCenterRef.current;
    if (!containerRef.current || !mapboxAccessToken || !initial || mapRef.current) return;
    mapboxgl.accessToken = mapboxAccessToken;
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: mapStyle === "navigation"
        ? "mapbox://styles/mapbox/streets-v12"
        : "mapbox://styles/mapbox/light-v11",
      center: [initial.longitude, initial.latitude],
      zoom: initialZoom.current,
      attributionControl: true,
    });
    mapRef.current = map;
    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(containerRef.current);
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new mapboxgl.FullscreenControl(), "top-right");
    map.once("load", () => {
      map.addSource("evlite-stations", {
        type: "geojson",
        data: stationFeatures(markersRef.current),
        cluster: true,
        clusterMaxZoom: 14,
        clusterRadius: 48,
      });
      map.addLayer({
        id: "evlite-station-clusters", type: "circle", source: "evlite-stations",
        filter: ["has", "point_count"],
        paint: { "circle-color": "#007842", "circle-radius": 21, "circle-stroke-color": "#ffffff", "circle-stroke-width": 3 },
      });
      map.addLayer({
        id: "evlite-station-cluster-count", type: "symbol", source: "evlite-stations",
        filter: ["has", "point_count"],
        layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 13 },
        paint: { "text-color": "#ffffff" },
      });
      map.addLayer({
        id: "evlite-station-points", type: "circle", source: "evlite-stations",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": ["case", ["boolean", ["get", "selected"], false], "#101114", "#007842"],
          "circle-radius": ["case", ["boolean", ["get", "selected"], false], 14, 11],
          "circle-stroke-color": "#ffffff", "circle-stroke-width": 3,
        },
      });
      map.addSource("evlite-route", {
        type: "geojson",
        data: routeFeatures(routeRef.current),
      });
      map.addLayer({
        id: "evlite-route-line",
        slot: "top",
        type: "line",
        source: "evlite-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": "#164fd2", "line-width": 7, "line-opacity": 1 },
      });
      setLoaded(true);
      callbackRef.current.onMapLoad?.(createViewport(map));
    });
    map.on("click", "evlite-station-clusters", (event) => {
      const feature = map.queryRenderedFeatures(event.point, { layers: ["evlite-station-clusters"] })[0] as StationMapFeature | undefined;
      const clusterId = feature?.properties?.cluster_id;
      const coordinates = feature?.geometry?.coordinates;
      if (typeof clusterId !== "number" || feature?.geometry?.type !== "Point" || !coordinates || coordinates.length < 2) return;
      const source = map.getSource("evlite-stations") as mapboxgl.GeoJSONSource;
      source.getClusterExpansionZoom(clusterId, (error, zoom) => {
        if (!error && typeof zoom === "number") {
          map.easeTo({ center: [coordinates[0], coordinates[1]], zoom });
        }
      });
    });
    map.on("click", "evlite-station-points", (event) => {
      const feature = map.queryRenderedFeatures(event.point, { layers: ["evlite-station-points"] })[0] as StationMapFeature | undefined;
      const id = feature?.properties?.id;
      const marker = markersRef.current.find((candidate) => candidate.id === id);
      if (!marker) return;
      marker.onClick?.();
      if (marker.onClick) return;
      const content = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = marker.title;
      content.appendChild(title);
      if (marker.description) {
        const description = document.createElement("p");
        description.textContent = marker.description;
        content.appendChild(description);
      }
      popupRef.current?.remove();
      popupRef.current = new mapboxgl.Popup({ maxWidth: "260px" })
        .setLngLat([marker.position.lng, marker.position.lat]).setDOMContent(content).addTo(map);
    });
    map.on("render", () => {
      if(map.getLayer("evlite-route-line")){
        const count=map.queryRenderedFeatures({layers:["evlite-route-line"]}).length;setRenderedRouteFeatures(previous=>previous===count?previous:count);
        const data=(map.getSource("evlite-route") as mapboxgl.GeoJSONSource).serialize().data as {features?:Array<{geometry?:{coordinates?:unknown[]}}>};
        const length=data?.features?.[0]?.geometry?.coordinates?.length??0;setSourceRoutePoints(previous=>previous===length?previous:length);

      }
      if (!map.getLayer("evlite-station-clusters")) return;
      const clusters = map.queryRenderedFeatures({ layers: ["evlite-station-clusters"] });
      const count = new Set(clusters.map((feature) => (feature as StationMapFeature).properties?.cluster_id)).size;
      setVisibleClusterCount((previous) => previous === count ? previous : count);
    });
    map.on("moveend", () => setZoomLevel(map.getZoom()));
    map.on("idle", () => setTilesReady(true));
    map.on("dragstart", () => {
      callbackRef.current.onMapDragStart?.();
      callbackRef.current.onMapInteractionStart?.();
    });
    map.on("dragend", () => callbackRef.current.onMapDragEnd?.());
    map.on("zoomstart", (event) => { if (event.originalEvent) callbackRef.current.onMapInteractionStart?.(); });
    map.on("rotatestart", (event) => { if (event.originalEvent) callbackRef.current.onMapInteractionStart?.(); });
    map.on("pitchstart", (event) => { if (event.originalEvent) callbackRef.current.onMapInteractionStart?.(); });
    map.on("error", () => setMapError(true));
    return () => {
      resizeObserver.disconnect();
      popupRef.current?.remove();
      popupRef.current = null;
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [canInitialize, mapStyle, loadAttempt]);

  const centerLatitude = center?.latitude;
  const centerLongitude = center?.longitude;
  useEffect(() => {
    if (!mapRef.current || !loaded || !followCenter || centerLatitude == null || centerLongitude == null ||
        !validLocation({ latitude: centerLatitude, longitude: centerLongitude })) return;
    mapRef.current.easeTo({ center: [centerLongitude, centerLatitude], duration: 250 });
  }, [centerLatitude, centerLongitude, followCenter, loaded]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    (map.getSource("evlite-stations") as mapboxgl.GeoJSONSource | undefined)?.setData(stationFeatures(markers));
  }, [loaded, markers]);

  const selectedMarkerId = markers.find((marker) => marker.selected)?.id;
  useEffect(() => {
    const map = mapRef.current;
    const selectedMarker = markersRef.current.find((marker) => marker.id === selectedMarkerId);
    if (!map || !loaded || !selectedMarker || !validLocation({ latitude: selectedMarker.position.lat, longitude: selectedMarker.position.lng })) return;
    map.easeTo({ center: [selectedMarker.position.lng, selectedMarker.position.lat], zoom: Math.max(map.getZoom(), 15) });
  }, [loaded, selectedMarkerId]);

  useEffect(() => {
    const map = mapRef.current;
    const source = map?.getSource("evlite-route") as mapboxgl.GeoJSONSource | undefined;
    if (!source || !loaded) return;
    source.setData(routeFeatures(routePath));
  }, [loaded, routePath]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    userMarkerRef.current?.remove();
    userMarkerRef.current = null;
    if (userLocation && validLocation(userLocation)) {
      const marker = document.createElement("span");
      marker.setAttribute("aria-label", "Your current location");
      marker.style.cssText = "position:relative;display:block;width:24px;height:30px;";
      if (typeof userLocation.headingDegrees === "number" && Number.isFinite(userLocation.headingDegrees)) {
        const direction = document.createElement("span");
        direction.setAttribute("aria-hidden", "true");
        direction.style.cssText = `position:absolute;left:7px;top:0;width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-bottom:13px solid #2563eb;filter:drop-shadow(0 1px 1px #0f172a66);transform:rotate(${userLocation.headingDegrees}deg);transform-origin:50% 12px;`;
        marker.appendChild(direction);
      }
      const dot = document.createElement("span");
      dot.setAttribute("aria-hidden", "true");
      dot.style.cssText = "position:absolute;left:4px;bottom:0;display:block;width:16px;height:16px;border:3px solid white;border-radius:50%;background:#2563eb;box-shadow:0 0 0 5px #2563eb33;";
      marker.appendChild(dot);
      userMarkerRef.current = new mapboxgl.Marker({ element: marker, anchor: "center" })
        .setLngLat([userLocation.longitude, userLocation.latitude])
        .addTo(map);
    }
  }, [loaded, userLocation]);

  if (!mapboxAccessToken) {
    return <div className={`flex items-center justify-center bg-amber-50 p-6 text-center ${className}`} role="alert"><p className="max-w-sm text-sm text-amber-900">Mapbox is selected but no public access token is configured. Add a URL-restricted VITE_MAPBOX_ACCESS_TOKEN to .env.local and restart Vite. Station listings remain available.</p></div>;
  }
  return <div ref={containerRef} className={className} aria-label="Interactive Mapbox map" data-mappable-stations={validMarkers(markers).length} data-route-points={validPath(routePath).length} data-rendered-route-features={renderedRouteFeatures} data-source-route-points={sourceRoutePoints} data-map-idle={tilesReady} data-visible-clusters={visibleClusterCount} data-map-zoom={zoomLevel.toFixed(2)}>{mapError && <div className="absolute inset-x-4 top-4 z-10 rounded-xl bg-white p-4" role="alert">Map unavailable. Station results remain available.<button className="text-action" onClick={()=>{setMapError(false);setLoaded(false);setTilesReady(false);setLoadAttempt(value=>value+1);}}>Retry map</button></div>}{!loaded && !mapError && <div className="absolute inset-0 z-[1] flex items-center justify-center bg-slate-100/80" role="status"><div className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm text-slate-600 shadow"><Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading Mapbox map…</div></div>}</div>;
}
