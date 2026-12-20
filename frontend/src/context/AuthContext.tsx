/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { clearAllTokens, decodeTokenPayload, getAccessToken, getRefreshToken, setAccessToken } from "@/utils/token";
import { UserRole } from "@/utils/roles";
import * as authApi from "@/services/api/modules/auth";
import { authStore } from "@/store/authStore";
import { isAxiosError } from "axios";
import { clearSessionIntents } from "@/utils/sessionIntent";
import { clearVehicleSaveHints } from "@/utils/vehicleSaveHint";

type AuthUser = { userId: string; role: string } | null;
type AuthContextValue = {
  user: AuthUser; loading: boolean; error: boolean; retry: () => void;
  login: (token: string) => void; logout: () => Promise<void>; hasRole: (roles: string[]) => boolean;
};
const AuthContext = createContext<AuthContextValue | undefined>(undefined);
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const client = useQueryClient();
  const [user, setUser] = useState<AuthUser>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);
  const clear = useCallback(() => {
    clearSessionIntents();
    clearVehicleSaveHints();
    generation.current++;
    try { sessionStorage.removeItem("evlite:journey"); } catch { /* Storage is optional. */ }
    clearAllTokens();
    authStore.getState().logout();
    void client.cancelQueries();
    client.clear();
    setUser(null);
    setError(false);
    setLoading(false);
    window.dispatchEvent(new Event("evliter:user-cleared"));
  }, [client]);
  useEffect(() => {
    let cancelled = false;
    const current = generation.current;
    if (!getAccessToken() && !getRefreshToken()) { setLoading(false); return; }
    setLoading(true);
    setError(false);
    // /me validates the session. The existing interceptor refreshes a rejected access token.
    void authApi.me().then(profile => {
      if (!profile.id || !["user","admin"].includes(profile.role)) throw new Error("Invalid session response");
      if (!cancelled && current === generation.current) setUser({ userId: profile.id, role: profile.role });
    }).catch(e => {
      if (cancelled || current !== generation.current) return;
      if (isAxiosError(e) && [401,403].includes(e.response?.status ?? 0)) clear();
      else setError(true);
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt, clear]);
  useEffect(() => {
    window.addEventListener("evliter:unauthorized", clear);
    return () => window.removeEventListener("evliter:unauthorized", clear);
  }, [clear]);
  const login = useCallback((token: string) => {
    clearSessionIntents();
    clearVehicleSaveHints();
    generation.current++;
    try { sessionStorage.removeItem("evlite:journey"); } catch { /* Storage is optional. */ }
    client.clear();
    setAccessToken(token);
    authStore.getState().login(token);
    const payload = decodeTokenPayload(token) as { sub?: string; userId?: string; role?: string } | null;
    const userId = payload?.sub ?? payload?.userId;
    setUser(userId && payload?.role ? { userId, role: payload.role } : null);
    setLoading(false); setError(false);
    window.dispatchEvent(new Event("evliter:user-cleared"));
  }, [client]);
  const logout = useCallback(async () => {
    const request = authApi.logout();
    clear();
    try { await request; } catch { /* Local logout remains effective offline. */ }
  }, [clear]);
  const value = useMemo(() => ({ user, loading, error, retry: () => setAttempt(v => v + 1), login, logout,
    hasRole: (roles: string[]) => !roles.length || Boolean(user && roles.includes(user.role)),
  }), [user, loading, error, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export default AuthProvider;
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth requires AuthProvider");
  return context;
}
export function roleForRoute(layout?: string) { return layout === "admin" ? UserRole.ADMIN : layout === "dashboard" ? UserRole.USER : undefined; }
