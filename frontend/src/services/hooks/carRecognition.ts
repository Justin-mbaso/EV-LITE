import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as carRecognitionApi from "@/services/api/modules/carRecognition";
import { notify, getErrorMessage } from "@/lib/utils";

type RecognitionApiError = {
  response?: {
    status?: number;
    data?: { message?: unknown };
  };
};

function getRecognitionErrorMessage(error: unknown): string {
  const response = (error as RecognitionApiError | null)?.response;
  const serverMessage = response?.data?.message;

  if (serverMessage === "OPENAI_API_KEY not set") {
    return "Vehicle recognition is not configured on the backend. Set OPENAI_API_KEY securely for local development.";
  }

  if (response?.status === 401 || response?.status === 403) {
    return "The recognition provider rejected the backend credentials. Check the local provider configuration.";
  }

  if (response?.status === 429) {
    return "The recognition provider is rate-limited or out of quota. Check provider usage and try again.";
  }

  if (response?.status && response.status >= 500) {
    return "The recognition service failed on the backend. Check its configuration and backend logs.";
  }

  return getErrorMessage(error);
}

// ============================================
// Car Recognition Queries
// ============================================

export function useCarRecognitionHistory(
  userId: string,
  params?: carRecognitionApi.GetUserRecognitionsParams,
  enabled = true
) {
  const historyParams = params ?? {};

  return useQuery({
    queryKey: ["car-recognition", "history", userId, historyParams],
    queryFn: () => carRecognitionApi.getUserRecognitions(params),
    enabled: Boolean(userId) && enabled,
    staleTime: 60_000, // 1 minute
  });
}

// ============================================
// Car Recognition Mutations
// ============================================

export function useRecognizeCarByVIN() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: carRecognitionApi.recognizeCarByVIN,
    onMutate: async () => {
      const loadingId = notify.loading("Recognizing vehicle by VIN...");
      return { loadingId };
    },
    onSuccess: (_, __, context) => {
      queryClient.invalidateQueries({
        queryKey: ["car-recognition", "history"],
      });
      if (context?.loadingId) {
        notify.dismiss(context.loadingId);
      }
      notify.success(
        "Vehicle recognized",
        "Car details retrieved successfully"
      );
    },
    onError: (error, _, context) => {
      if (context?.loadingId) {
        notify.dismiss(context.loadingId);
      }
      notify.error("Failed to recognize vehicle", getRecognitionErrorMessage(error));
    },
  });
}

export function useRecognizeCarByModel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: carRecognitionApi.recognizeCarByModel,
    onMutate: async () => {
      const loadingId = notify.loading("Recognizing vehicle by model...");
      return { loadingId };
    },
    onSuccess: (_, __, context) => {
      queryClient.invalidateQueries({
        queryKey: ["car-recognition", "history"],
      });
      if (context?.loadingId) {
        notify.dismiss(context.loadingId);
      }
      notify.success(
        "Vehicle recognized",
        "Car details retrieved successfully"
      );
    },
    onError: (error, _, context) => {
      if (context?.loadingId) {
        notify.dismiss(context.loadingId);
      }
      notify.error("Failed to recognize vehicle", getRecognitionErrorMessage(error));
    },
  });
}
