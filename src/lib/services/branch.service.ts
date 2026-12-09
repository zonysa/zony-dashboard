import {
  BranchFilterOptions,
  CreateBranch,
  CreateBranchRequest,
  GetBranchesRes,
  GetBranchRes,
  UpdateBranchRequest,
} from "../schema/branch.schema";
import { getParcelsRes } from "../schema/parcel.schema";
import { apiCall } from "./apiClient";

// Create Partner
export const createBranch = async (
  data: CreateBranch | CreateBranchRequest,
) => {
  return apiCall({
    method: "POST",
    url: "/pudos",
    data,
  });
};

// Get Partners
export const getBranches = async (
  filters: BranchFilterOptions,
): Promise<GetBranchesRes> => {
  const params = new URLSearchParams();

  if (filters?.city) params.append("city", filters.city);
  if (filters?.zone) params.append("zone", filters.zone);
  if (filters?.district) params.append("district", filters.district);
  if (filters?.status) params.append("status", filters.status);
  if (filters?.supervisor) params.append("supervisor", filters.supervisor);
  if (filters?.page) params.append("page", filters.page.toString());
  if (filters?.limit) params.append("per_page", filters.limit.toString());
  if (filters?.search) params.append("search", filters.search);

  return apiCall({
    method: "GET",
    url: `/pudos${params.toString() ? `?${params.toString()}` : ""}`,
  });
};

// Get Partner By Id
export const getBranchById = async (id: string): Promise<GetBranchRes> => {
  return apiCall({
    method: "GET",
    url: `/pudos/${id}`,
  });
};

// Get Branch Parcels
export const getBranchParcels = async (id: string): Promise<getParcelsRes> => {
  return apiCall({
    method: "GET",
    url: `/pudos/${id}/parcels`,
  });
};

// Get Branch KPIs
export const getBranchKPIs = async (id: string) => {
  return apiCall({
    method: "GET",
    url: `/pudos/${id}/kpis`,
  });
};

// Update Parcel by ID
export const updaetBranch = async (
  id: string,
  data: UpdateBranchRequest,
) => {
  return apiCall({
    method: "PATCH",
    url: `/pudos/${id}`,
    data,
  });
};

// Delete Branch by ID
export const deleteBranch = async (id: string) => {
  return apiCall({
    method: "DELETE",
    url: `/pudos/${id}`,
  });
};
