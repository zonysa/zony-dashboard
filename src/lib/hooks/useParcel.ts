import {
  GetParcelRes,
  GetParcelTrackingRes,
  GetCustomerMessagesRes,
  getParcelsRes,
  GetParcelFeedRes,
  parcelFeedFilterOptions,
  parcelFilterOptions,
  ParcelFormData,
  AssignParcelCourierData,
} from "@/lib/schema/parcel.schema";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslation } from "./useTranslation";
import {
  assignParcelCourier,
  receiveParcelAtPudo,
  createParcel,
  deleteParcel,
  getParcelById,
  getParcelByTrackingNumber,
  getParcelFeed,
  getParcels,
  getParcelTracking,
  getParcelMessages,
  resendParcelMessage,
  updateParcel,
} from "../services/parcel.service";
import Error from "next/error";

// Query keys for consistency
export const parcelKeys = {
  all: ["parcels"] as const,
  lists: () => [...parcelKeys.all, "list"] as const,
  list: (filters: string) => [...parcelKeys.lists(), { filters }] as const,
  details: () => [...parcelKeys.all, "detail"] as const,
  detail: (id: string) => [...parcelKeys.details(), id] as const,
  detailByTrackingNumber: (trackingNumber: string) =>
    [...parcelKeys.details(), "byTrackingNumber", trackingNumber] as const,
  tracking: (id: string) => [...parcelKeys.detail(id), "tracking"] as const,
  messages: (id: string) => [...parcelKeys.detail(id), "messages"] as const,
};

export function useCreateParcel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createParcel,
    onSuccess: (data) => {
      // Invalidate all parcel lists so they refetch automatically
      queryClient.invalidateQueries({ queryKey: parcelKeys.lists() });
      // Seed the detail cache so navigating straight to the new parcel
      // (e.g. to print its waybill) renders instantly without a refetch
      if (data?.parcel?.id) {
        queryClient.setQueryData(
          parcelKeys.detail(String(data.parcel.id)),
          data,
        );
      }
      if (data?.parcel?.tracking_number) {
        queryClient.setQueryData(
          parcelKeys.detailByTrackingNumber(data.parcel.tracking_number),
          data,
        );
      }
    },
  });
}

// Get parcels
export function useGetParcels(filters?: parcelFilterOptions) {
  return useQuery<getParcelsRes, Error>({
    queryKey: parcelKeys.list(JSON.stringify(filters) || ""),
    queryFn: () => getParcels(filters || {}),
    staleTime: 5 * 60 * 1000, // Keep fresh for 5 minutes
    gcTime: 10 * 60 * 1000, // Cache for 10 minutes
    retry: 3, // Retry 3 times
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000), // exponential backoff
  });
}

// Both flows in one list, for the Parcels page.
export function useGetParcelFeed(filters?: parcelFeedFilterOptions) {
  return useQuery<GetParcelFeedRes, Error>({
    // Keyed separately from parcelKeys.list: same endpoint, different rows and
    // a different row shape, so the two must never share a cache entry.
    queryKey: [...parcelKeys.all, "feed", JSON.stringify(filters) || ""],
    queryFn: () => getParcelFeed(filters || {}),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
}

// Get single parcel by ID
export function useGetParcel(id: string, enabled = true) {
  return useQuery<GetParcelRes>({
    queryKey: parcelKeys.detail(id),
    queryFn: () => getParcelById(id),
    enabled: !!id && enabled, // Only run if ID exists and enabled
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
}

// Get single parcel by tracking number
export function useGetParcelByTrackingNumber(
  trackingNumber: string,
  enabled = true,
) {
  return useQuery<GetParcelRes>({
    queryKey: parcelKeys.detailByTrackingNumber(trackingNumber),
    queryFn: () => getParcelByTrackingNumber(trackingNumber),
    enabled: !!trackingNumber && enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
}

// Get tracking history for a parcel
export function useGetParcelTracking(id: string, enabled = true) {
  return useQuery<GetParcelTrackingRes>({
    queryKey: parcelKeys.tracking(id),
    queryFn: () => getParcelTracking(id),
    enabled: !!id && enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
}

// Texts sent to the parcel's customer
export function useGetParcelMessages(id: string, enabled = true) {
  return useQuery<GetCustomerMessagesRes>({
    queryKey: parcelKeys.messages(id),
    queryFn: () => getParcelMessages(id),
    enabled: !!id && enabled,
    staleTime: 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });
}

// Re-text the customer. Refetch the log on failure too: a failed send is
// logged as a "failed" row the user should see.
export function useResendParcelMessage(id: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: () => resendParcelMessage(id),
    onSuccess: (data) => {
      toast.success(
        data.sent?.status === "skipped"
          ? t("customerMessages.resend.skipped")
          : t("customerMessages.resend.success")
      );
    },
    onError: (error) => {
      toast.error(error?.message || t("customerMessages.resend.error"));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: parcelKeys.messages(id) });
    },
  });
}

// Update parcel mutation
export function useUpdateParcel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<ParcelFormData> }) =>
      updateParcel(id, data),
    onSuccess: (_, variables) => {
      toast.success("Parcel updated successfully");
      // Invalidate both the list and the specific detail
      queryClient.invalidateQueries({ queryKey: parcelKeys.lists() });
      queryClient.invalidateQueries({
        queryKey: parcelKeys.detail(variables.id),
      });
    },
    onError: (error) => {
      toast.error(error?.message || "Failed to update parcel");
    },
  });
}

// Assign a courier to a PUDO-flow parcel. Refreshes every detail cache
// (by id and by tracking number both live under details()) and the merged
// Parcels feed, whose row shows the courier's status next.
export function useAssignParcelCourier() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: AssignParcelCourierData }) =>
      assignParcelCourier(id, data),
    onSuccess: () => {
      toast.success(t("parcelCourierAssign.success"));
      queryClient.invalidateQueries({ queryKey: parcelKeys.details() });
      queryClient.invalidateQueries({ queryKey: parcelKeys.lists() });
      queryClient.invalidateQueries({ queryKey: [...parcelKeys.all, "feed"] });
    },
    onError: (error) => {
      toast.error(error?.message || t("parcelCourierAssign.error"));
    },
  });
}

// Receive a parcel at its PUDO. Refreshes the same caches as a courier
// assignment: the detail page (and its tracking tab), the lists and the feed.
export function useReceiveParcelAtPudo() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: (id: string) => receiveParcelAtPudo(id),
    onSuccess: () => {
      toast.success(t("parcelReceive.success"));
      queryClient.invalidateQueries({ queryKey: parcelKeys.details() });
      queryClient.invalidateQueries({ queryKey: parcelKeys.lists() });
      queryClient.invalidateQueries({ queryKey: [...parcelKeys.all, "feed"] });
    },
    onError: (error) => {
      toast.error(error?.message || t("parcelReceive.error"));
    },
  });
}

// Delete parcel mutation
export function useDeleteParcel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteParcel,
    onSuccess: () => {
      toast.success("Parcel deleted successfully");
      queryClient.invalidateQueries({ queryKey: parcelKeys.lists() });
    },
    onError: (error) => {
      toast.error(error?.message || "Failed to delete parcel");
    },
  });
}
