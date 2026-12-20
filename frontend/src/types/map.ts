import type { LocationData } from "@/types/ev";

export interface MapViewport {
  setCenter: (location: LocationData) => void;
  panTo: (location: LocationData) => void;
  setZoom: (zoom: number) => void;
  getCenter: () => LocationData | null;
  fitCoordinates: (locations: LocationData[], padding?: number) => void;
}

/** Browser-supplied bearing is optional because some devices cannot report it. */
export interface MapUserLocation extends LocationData {
  headingDegrees?: number | null;
}

export interface StationMapMarker {
  id: string;
  position: { lat: number; lng: number };
  title: string;
  description?: string;
  selected?: boolean;
  onClick?: () => void;
}
