import { z } from "zod";
import { passwordSchema, registerSchema } from "./auth.schema";
import type { ListStats } from "./api.types";

export const ResponsibleSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  phone_number: z.string().min(6),
});

// Get Branches
export interface GetBranchesRes {
  pudos: Branch[];
  stats?: ListStats;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Get Branch
export interface GetBranchRes {
  message: string;
  pudo: Branch;
  status: string;
}

// Filter Options
export interface BranchFilterOptions {
  city?: string;
  district?: string;
  zone?: string;
  supervisor?: string;
  status?: string;
  page?: number;
  limit?: number;
  search?: string;
}

// Operating Hours Interface
export interface OperatingHours {
  [key: string]: {
    enabled: boolean;
    from: string;
    to: string;
    breakHour?: string;
  };
}

const CoordinatesSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

const OperatingDaySchema = z.object({
  breakHour: z.string(),
  enabled: z.boolean(),
  from: z.string(),
  to: z.string(),
});

const OperatingHoursSchema = z.object({
  friday: OperatingDaySchema,
  monday: OperatingDaySchema,
  saturday: OperatingDaySchema,
  sunday: OperatingDaySchema,
  thursday: OperatingDaySchema,
  tuesday: OperatingDaySchema,
  wednesday: OperatingDaySchema,
});

export const branchSchema = z.object({
  activated_at: z.string().nullable(),
  address: z.string(),
  city_id: z.number().int(),
  city_name: z.string(),
  coordinates: CoordinatesSchema,
  created_at: z.string(),
  cumulative_active_days: z.number().int(),
  district_id: z.number().int(),
  district_name: z.string(),
  gallery: z.array(z.any()),
  id: z.number().int(),
  last_receive: z.string().nullable(),
  municipal_license: z.string(),
  name: z.string(),
  oprating_hours: OperatingHoursSchema,
  partner_name: z.string(),
  point_usage_percentage: z.number(),
  responsible: ResponsibleSchema,
  status: z.string(),
  supervisor_names: z.array(z.string()),
  total_parcels: z.number().int(),
  updated_at: z.string(),
  zone_id: z.number().int(),
  zone_name: z.string().nullable().optional(),
});

// Enum Schemas
export const branchStatusSchema = z.enum([
  "Active",
  "Inactive",
  "Pending",
  "Under Review",
]);

export const establishmentTypeSchema = z.enum([
  "retail",
  "pharmacy",
  "gas_station",
  "restaurant",
  "grocery",
  "convenience_store",
  "logistics_hub",
  "other",
]);

// Responsible Person Schema
export const responsibleSchema = registerSchema.extend({
  identityDocument: z.instanceof(File).optional(),
});

// Step 2: Branch/PUDO Information Schema
export const branchInfoSchema = z.object({
  branchName: z.string().min(1, "Branch name is required"),
  city: z.string().min(1, "City is required"),
  district: z.string().min(1, "District is required"),
  zone: z.string().min(1, "Zone is required"),
  coordinates: z.string(),
  location: z.string().optional(),
  address: z.string().min(1, "Address is required"),
  password: passwordSchema,
  branchPhotos: z.array(z.file()).optional(),
  municipalLicense: z.instanceof(File).optional(),
  partner: z.number(),
  responsible: z.string(),
});

// Step 2: Operating Hours Schema
export const operatingHoursSchema = z.object({
  sameHoursEveryday: z.boolean().default(false).optional(),
  twentyFourSeven: z.boolean().default(false).optional(),
  operatingHours: z
    .record(
      z.string(),
      z.object({
        enabled: z.boolean(),
        from: z.string(),
        to: z.string(),
        breakHour: z.string().optional(),
      }),
    )
    .optional(),
  termsAccepted: z.boolean().optional(),
  confirmDetails: z.boolean().optional(),
});

// Combined Schemas
export const createBranchSchema = branchInfoSchema.and(operatingHoursSchema);

// Step-level "required fields present" checks used to gate progression (submit)
// and to drive live UI state (e.g. disabling the Next button). Kept as simple
// presence checks - rather than parsing with branchInfoSchema - because city/
// district/zone are stored as numbers on the form but typed as strings in the
// schema, so a strict parse would never pass.
export function isBranchInfoStepValid(data: Partial<CreateBranch>): boolean {
  return Boolean(
    data.branchName && data.city && data.district && data.zone && data.address,
  );
}

export function isOperatingHoursStepValid(data: Partial<CreateBranch>): boolean {
  if (data.twentyFourSeven) return true;

  const operatingHours = data.operatingHours;
  if (!operatingHours) return false;

  const days = [
    "saturday",
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
  ];

  return days.some((day) => {
    const dayHours = operatingHours[day];
    return dayHours && dayHours.enabled !== false;
  });
}

// Query Schema for listing branches
export const branchesQuerySchema = z.object({
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(50),
  search: z.string().optional(),
  filters: z
    .object({
      city: z.string().optional(),
      district: z.string().optional(),
      establishment_type: z.string().optional(),
      status: z.string().optional(),
    })
    .optional(),
});

// API Request type for creating a branch
export interface CreateBranchRequest {
  name: string;
  address: string;
  gallery: string[];
  oprating_hours: OperatingHours | undefined;
  municipal_license: string;
  password: string;
  coordinates: Record<string, unknown>;
  partner_id: number;
  city_id: number | string;
  district_id: number | string;
  // null clears it — a PUDO's zone is optional.
  zone_id: number | string | null;
  responsible_id: string;
}

// PATCH /pudos/{id}: any create field, plus the status (which the create
// request leaves to the backend default).
export const PUDO_STATUSES = ["active", "inactive", "suspended"] as const;
export type PudoStatus = (typeof PUDO_STATUSES)[number];

export type UpdateBranchRequest = Partial<CreateBranchRequest> & {
  status?: PudoStatus;
};

// Exported Types

export type Branch = z.infer<typeof branchSchema>;
export type CreateBranch = z.infer<typeof createBranchSchema>;
export type BranchInfoData = z.infer<typeof branchInfoSchema>;
export type ResponsibleData = z.infer<typeof responsibleSchema>;
export type OperatingHoursData = z.infer<typeof operatingHoursSchema>;
export type BranchesQuery = z.infer<typeof branchesQuerySchema>;
