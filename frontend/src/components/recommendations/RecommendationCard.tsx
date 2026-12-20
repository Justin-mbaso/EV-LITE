import { DollarSign, Clock, MapPin, Star } from "lucide-react";
import type { ChargingRecommendation } from "@/types/ev";
import { calculateDistance } from "@/utils/getLocation";
import type { LocationData } from "@/types/ev";
import { getPriorityColor } from "@/constants/ui";

interface RecommendationCardProps {
  recommendation: ChargingRecommendation;
  isSelected?: boolean;
  onClick?: () => void;
  userLocation?: LocationData | null;
}

export function RecommendationCard({
  recommendation,
  isSelected = false,
  onClick,
  userLocation,
}: RecommendationCardProps) {
  const distance = userLocation
    ? calculateDistance(
        userLocation.latitude,
        userLocation.longitude,
        recommendation.station.latitude,
        recommendation.station.longitude
      )
    : recommendation.station.distance;

  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(event) => {
        if (onClick && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onClick();
        }
      }}
      className={`cursor-pointer rounded-2xl border p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ev-green ${
        isSelected
          ? "border-emerald-400 bg-emerald-50/60"
          : "border-slate-200 bg-white hover:border-emerald-200 hover:bg-slate-50"
      }`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center space-x-2 mb-2">
            <h4 className="font-semibold text-ev-navy">
              {recommendation.station.name}
            </h4>
            <span
              className={`px-2 py-1 text-xs rounded-full border ${getPriorityColor(
                recommendation.priority
              )}`}
            >
              {recommendation.priority} priority
            </span>
          </div>
          <p className="mb-2 text-sm text-slate-500">
            {recommendation.station.address}
          </p>
          <p className="mb-3 text-sm text-slate-700">{recommendation.reason}</p>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <div className="flex items-center gap-1">
              <DollarSign className="size-4 text-slate-400" aria-hidden="true" />
              <span>AI estimate: {recommendation.estimatedCost.toFixed(2)}</span>
            </div>
            <div className="flex items-center gap-1">
              <Clock className="size-4 text-slate-400" aria-hidden="true" />
              <span>AI estimate: {recommendation.estimatedTime} min</span>
            </div>
            {distance !== undefined && (
              <div className="flex items-center gap-1">
                <MapPin className="size-4 text-slate-400" aria-hidden="true" />
                <span>{distance.toFixed(1)} km</span>
              </div>
            )}
          </div>
        </div>
        <div className="ml-4 shrink-0 text-right">
          {recommendation.station.rating != null && (
            <div className="mb-1 flex items-center gap-1">
              <Star className="size-4 text-amber-500" aria-hidden="true" />
              <span className="text-sm font-medium">{recommendation.station.rating.toFixed(1)}</span>
            </div>
          )}
          {recommendation.station.pricing?.basePrice != null && (
            <p className="text-sm text-slate-500">
              Listed {recommendation.station.pricing.currency} {recommendation.station.pricing.basePrice.toFixed(2)}/kWh
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
