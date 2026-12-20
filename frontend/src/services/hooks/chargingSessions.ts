import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as chargingSessionsApi from "@/services/api/modules/chargingSessions";
import { notify, getErrorMessage } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";

// ============================================
// Charging Sessions Queries
// ============================================

export function useChargingSessions(
  params?: chargingSessionsApi.GetSessionsParams
) {
  const {user}=useAuth();
  return useQuery({
    queryKey: ["charging-sessions", user?.userId, params ?? {}],
    enabled:Boolean(user),
    queryFn: () => chargingSessionsApi.getSessions(params),
    staleTime: 30_000, // 30 seconds
  });
}

export function useActiveChargingSession() {
  const {user}=useAuth();
  return useQuery({
    queryKey: ["charging-sessions", "active",user?.userId],
    enabled:Boolean(user),
    retry:false,
    queryFn: chargingSessionsApi.getActiveSession,
    staleTime: 10_000, // 10 seconds - poll frequently for active session
    refetchInterval: 30_000, // Poll every 30 seconds
  });
}

export function useChargingStats() {
  return useQuery({
    queryKey: ["charging-stats"],
    queryFn: () => chargingSessionsApi.getUserStats(),
    staleTime: 60_000, // 1 minute
  });
}

export function useChargingDashboard() {
  return useQuery({
    queryKey: ["charging-dashboard"],
    queryFn: chargingSessionsApi.getDashboard,
    staleTime: 30_000, // 30 seconds
  });
}

// ============================================
// Charging Sessions Mutations
// ============================================

export function useStartChargingSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload:chargingSessionsApi.StartChargingSessionPayload) => chargingSessionsApi.startChargingSession(payload,crypto.randomUUID()),
    onMutate: async () => {
      const loadingId = notify.loading("Creating app-managed session...");
      return { loadingId };
    },
    onSuccess: (_, __, context) => {
      queryClient.invalidateQueries({ queryKey: ["charging-sessions"] });
      queryClient.invalidateQueries({
        queryKey: ["charging-sessions", "active"],
      });
      queryClient.invalidateQueries({ queryKey: ["charging-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["charging-stats"] });
      if (context?.loadingId) {
        notify.dismiss(context.loadingId);
      }
      notify.success(
        "App-managed session started",
        "Your session is recorded in EVLiter; this does not start a physical charger."
      );
    },
    onError: (_error, _variables, context) => {
      if (context?.loadingId) {
        notify.dismiss(context.loadingId);
      }
      // The start dialog displays the mutation error inline.
    },
  });
}

export function useEndChargingSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: chargingSessionsApi.endChargingSession,
    onMutate: async () => {
      const loadingId = notify.loading("Ending app-managed session...");
      return { loadingId };
    },
    onSuccess: (_, __, context) => {
      queryClient.invalidateQueries({ queryKey: ["charging-sessions"] });
      queryClient.invalidateQueries({
        queryKey: ["charging-sessions", "active"],
      });
      queryClient.invalidateQueries({ queryKey: ["charging-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["charging-stats"] });
      if (context?.loadingId) {
        notify.dismiss(context.loadingId);
      }
      notify.success(
        "Session record ended",
        "The EVLiter record has ended; physical charger completion is not confirmed."
      );
    },
    onError: (error, _, context) => {
      if (context?.loadingId) {
        notify.dismiss(context.loadingId);
      }
      notify.error("Failed to end session record", getErrorMessage(error));
    },
  });
}

export function useUpdateActiveSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: chargingSessionsApi.updateActiveSession,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["charging-sessions", "active"],
      });
      queryClient.invalidateQueries({ queryKey: ["charging-dashboard"] });
      // Silent update - no notification needed for real-time updates
    },
    onError: (error) => {
      notify.error("Failed to update session", getErrorMessage(error));
    },
  });
}
