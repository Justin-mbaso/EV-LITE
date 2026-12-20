import { useContext } from "react";
import { NavigationSessionContext } from "@/context/navigationSessionState";

export function useNavigationSession() {
  const context = useContext(NavigationSessionContext);
  if (!context) {
    throw new Error("NavigationSessionProvider is missing from the dashboard layout.");
  }
  return context;
}
