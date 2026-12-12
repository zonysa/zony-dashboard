import {
  CreateParcelRes,
  GetParcelRes,
  GetParcelTrackingRes,
  GetCustomerMessagesRes,
  ResendCustomerMessageRes,
  getParcelsRes,
  GetParcelFeedRes,
  parcelFeedFilterOptions,
  parcelFilterOptions,
  ParcelFormData,
  CreateParcelFormData,
  AssignParcelCourierData,
} from "../schema/parcel.schema";
import { apiCall, ApiError } from "./apiClient";

// Create Parcel
export const createParcel = async (
  data: CreateParcelFormData | ParcelFormData
): Promise<CreateParcelRes> => {
  return apiCall({
    method: "POST",
    url: "/parcels",
    data,
  });
};

// Get Partners
export const getParcels = async (
  filters: parcelFilterOptions
): Promise<getParcelsRes> => {
  const params = new URLSearchParams();

  // Pagination
  if (filters?.page) params.append("page", filters.page.toString());
  // Backend reads `per_page`, not `limit` — keep the option named `limit`
  // (matches every other domain's filter shape) but send the right key.
  if (filters?.limit) params.append("per_page", filters.limit.toString());

  // Search
  if (filters?.search) params.append("search", filters.search);
  if (filters?.barcode) params.append("barcode", filters.barcode);
  if (filters?.tracking_number)
    params.append("tracking_number", filters.tracking_number);

  // Existing filters
  if (filters?.date) params.append("date", filters.date.toISOString());
  if (filters?.client) params.append("client", filters.client);
  if (filters?.city) params.append("city", filters.city);
  if (filters?.zone) params.append("zone", filters.zone);
  if (filters?.status) params.append("status", filters.status);

  return apiCall({
    method: "GET",
    url: `/parcels${params.toString() ? `?${params.toString()}` : ""}`,
  });
};

// Both flows in one list. A separate function rather than a `flow` option on
// getParcels: that one's callers (getParcelByTrackingNumber, useReceivingLookup)
// want PUDO parcels specifically and a different row shape, and the backend
// keeps `/parcels` PUDO-only unless asked precisely because the customer web
// app reads it too.
export const getParcelFeed = async (
  filters: parcelFeedFilterOptions
): Promise<GetParcelFeedRes> => {
  const params = new URLSearchParams();

  params.append("flow", filters?.flow ?? "all");
  if (filters?.page) params.append("page", filters.page.toString());
  if (filters?.limit) params.append("per_page", filters.limit.toString());
  if (filters?.barcode) params.append("barcode", filters.barcode);
  if (filters?.route) params.append("route", filters.route);
  if (filters?.status) params.append("status", filters.status);
  if (filters?.city) params.append("city", filters.city);
  if (filters?.source) params.append("source", filters.source);
  if (filters?.courier_id) params.append("courier_id", filters.courier_id);
  if (filters?.start_date) params.append("start_date", filters.start_date);
  if (filters?.end_date) params.append("end_date", filters.end_date);
  if (filters?.received_start_date)
    params.append("received_start_date", filters.received_start_date);
  if (filters?.received_end_date)
    params.append("received_end_date", filters.received_end_date);

  return apiCall({
    method: "GET",
    url: `/parcels?${params.toString()}`,
  });
};

// Get Single Parcel by ID
export const getParcelById = async (id: string): Promise<GetParcelRes> => {
  return apiCall({
    method: "GET",
    url: `/parcels/${id}`,
  });
};

// Resolve a parcel by tracking number. /parcels has no by-tracking-number
// GET, only the list endpoint's exact `tracking_number` filter (see
// useReceivingLookup) — find the row there, then fetch the full record by id.
export const getParcelByTrackingNumber = async (
  trackingNumber: string
): Promise<GetParcelRes> => {
  const res = await getParcels({ tracking_number: trackingNumber, limit: 1 });
  const match = res.parcels?.[0];
  if (!match) {
    throw new ApiError("Parcel not found", 404);
  }
  return getParcelById(String(match.id));
};

// Get tracking history for a parcel
export const getParcelTracking = async (
  id: string
): Promise<GetParcelTrackingRes> => {
  return apiCall({
    method: "GET",
    url: `/parcels/${id}/tracking`,
  });
};

// Texts sent to the parcel's customer (codes masked server-side)
export const getParcelMessages = async (
  id: string
): Promise<GetCustomerMessagesRes> => {
  return apiCall({
    method: "GET",
    url: `/parcels/${id}/messages`,
  });
};

// Re-text the customer the message for the parcel's current status
export const resendParcelMessage = async (
  id: string
): Promise<ResendCustomerMessageRes> => {
  return apiCall({
    method: "POST",
    url: `/parcels/${id}/messages/resend`,
  });
};

// Update Parcel by ID
export const updateParcel = async (
  id: string,
  data: Partial<ParcelFormData>
) => {
  return apiCall({
    method: "PATCH",
    url: `/parcels/${id}`,
    data,
  });
};

// Assign a courier to a PUDO-flow parcel. Same PATCH as updateParcel, kept
// separate so the payload can only ever be the courier.
export const assignParcelCourier = async (
  id: string,
  data: AssignParcelCourierData,
): Promise<GetParcelRes> => {
  return apiCall({
    method: "PATCH",
    url: `/parcels/${id}`,
    data,
  });
};

// A parcel a courier dropped at a PUDO ("waiting_confirmation") is received by
// the shop. Same PATCH as updateParcel, kept separate so the payload can only
// ever be this one transition.
export const receiveParcelAtPudo = async (
  id: string,
): Promise<GetParcelRes> => {
  return apiCall({
    method: "PATCH",
    url: `/parcels/${id}`,
    data: { status: "PUDO_received" },
  });
};

// Delete Parcel by ID
export const deleteParcel = async (id: string) => {
  return apiCall({
    method: "DELETE",
    url: `/parcels/${id}`,
  });
};
