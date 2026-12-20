import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createPrimaryVehicle,
  getPrimaryVehicle,
  getVehicleCreationState,
  updateVehicleProfile,
  createAdditionalVehicle,
  getSavedVehicles,
  selectVehicle,
  type VehicleProfile,
  type CreateVehicleProfilePayload,
  type UpdateVehicleProfilePayload,
} from "@/services/api/modules/vehicles";

export const primaryVehicleQueryKey = (userId: string) =>
  ["vehicles", "primary", userId] as const;

export function usePrimaryVehicle(userId: string) {
  return useQuery({
    queryKey: primaryVehicleQueryKey(userId),
    queryFn: getPrimaryVehicle,
    enabled: Boolean(userId),
    staleTime: 0,
  });
}

export function useVehicleCreationState(userId: string, enabled: boolean) {
  return useQuery({ queryKey: ["vehicles", "creation-state", userId], queryFn: getVehicleCreationState, enabled: Boolean(userId) && enabled, retry: false });
}

export function useCreatePrimaryVehicle(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      payload,
      idempotencyKey,
      additional,
    }: {
      payload: CreateVehicleProfilePayload;
      idempotencyKey: string;
      additional?: boolean;
    }) => additional?createAdditionalVehicle(payload,idempotencyKey):createPrimaryVehicle(payload, idempotencyKey),
    retry: false,
    onSuccess: async (vehicle,variables) => {
      if(!variables.additional)queryClient.setQueryData(primaryVehicleQueryKey(userId), vehicle);
      void queryClient.invalidateQueries({queryKey:["vehicles","saved",userId]});
      await queryClient.invalidateQueries({
        queryKey: primaryVehicleQueryKey(userId),
      });
    },
  });
}

export function useUpdateVehicleProfile(userId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      vehicleId,
      payload,
    }: {
      vehicleId: string;
      payload: UpdateVehicleProfilePayload;
    }) => updateVehicleProfile(vehicleId, payload),
    retry: false,
    onSuccess: async (vehicle) => {
      if(queryClient.getQueryData<VehicleProfile>(primaryVehicleQueryKey(userId))?.id===vehicle.id)queryClient.setQueryData(primaryVehicleQueryKey(userId), vehicle);
      void queryClient.invalidateQueries({queryKey:["vehicles","saved",userId]});
      await queryClient.invalidateQueries({
        queryKey: primaryVehicleQueryKey(userId),
      });
    },
  });
}

export function useSavedVehicles(userId:string,enabled=true){
  return useQuery({queryKey:["vehicles","saved",userId],queryFn:getSavedVehicles,enabled:Boolean(userId)&&enabled,retry:false,staleTime:0});
}
export function useSelectVehicle(userId:string){
  const client=useQueryClient();
  return useMutation({mutationFn:({vehicleId,expectedSelectedVehicleId}:{vehicleId:string;expectedSelectedVehicleId:string|null})=>selectVehicle(vehicleId,expectedSelectedVehicleId),retry:false,
    onSuccess:async(vehicle)=>{
      client.setQueryData(primaryVehicleQueryKey(userId),vehicle);
      await Promise.all([client.invalidateQueries({queryKey:["vehicles","saved",userId]}),client.invalidateQueries({queryKey:primaryVehicleQueryKey(userId)}),client.invalidateQueries({queryKey:["session-options"]})]);
    },
    onError:()=>{void client.invalidateQueries({queryKey:["vehicles","saved",userId]});void client.invalidateQueries({queryKey:primaryVehicleQueryKey(userId)})},
  });
}
