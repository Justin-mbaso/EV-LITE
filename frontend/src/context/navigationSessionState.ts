import type { NavigationPlan } from "@/types/navigation";
import type { ChargingStation } from "@/types/ev";
import { createContext } from "react";
export interface NavigationSessionContextValue {
 plan: NavigationPlan | null;
 selectedStation: ChargingStation | null;
 restoreId: string | null;
 setPlan: (plan: NavigationPlan) => void;
 selectStation: (station: ChargingStation | null) => void;
 clearPlan: () => void;
}
export const NavigationSessionContext = createContext<NavigationSessionContextValue | null>(null);

