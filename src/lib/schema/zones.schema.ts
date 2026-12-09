import z from "zod";
import type { ListStats } from "./api.types";
import type { GeoJSONPoint, GeoJSONPolygon } from "@/lib/geo/geojson";

export const ZONE_STATUS = {
  ACTIVE: "active",
  INACTIVE: "inactive",
  PENDING: "pending",
  SUSPENDED: "suspended",
} as const;

export type ZoneStatus = (typeof ZONE_STATUS)[keyof typeof ZONE_STATUS];
export interface ZoneDetails {
  id: number;
  name: string;
  status: ZoneStatus;
  city_id: number;
  city_name: string;
  // Drawn service area, GeoJSON [lng, lat]; null for zones created before
  // zones were drawn on the map
  boundaries: GeoJSONPolygon | null;
  center: GeoJSONPoint | null;
  district_names?: string[];
  total_pudos?: number;
  total_parcels?: number;
  supervisor_name: string;
  rating?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateZoneReq {
  name: string;
  status: ZoneStatus;
  city_id: number;
  boundaries: GeoJSONPolygon;
  center: GeoJSONPoint;
}

// Create Zone Response
export interface CreateZoneRes {
  message: string;
  status: "success" | "error";
  zone: ZoneDetails;
}

// Get Zones Response
export interface GetZonesRes {
  message: string;
  status: "success" | "error";
  zones: ZoneDetails[];
  current_page: number;
  next_page: number | null;
  prev_page: number | null;
  total_zones: number;
  total_pages: number;
  stats?: ListStats;
}

export interface GetZoneRes {
  message: string;
  status: string;
  zone: ZoneDetails;
}

// Query Paramaters
export interface GetZonesFilter {
  zoneId?: number;
  cityId?: number;
  districtId?: number;
  page?: number;
  limit?: number;
  // Page size the backend actually reads (`per_page`, default 20)
  perPage?: number;
  search?: string;
  status?: string;
}

// Schema
const positionSchema = z.tuple([
  z.number().min(-180).max(180), // lng
  z.number().min(-90).max(90), // lat
]);

// A closed ring of at least 3 distinct points (4 positions)
export const polygonSchema = z.object({
  type: z.literal("Polygon"),
  coordinates: z.array(z.array(positionSchema).min(4)).length(1),
});

export const pointSchema = z.object({
  type: z.literal("Point"),
  coordinates: positionSchema,
});

export const ZoneSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "forms.errors.zoneNameRequired")
      .max(30, "forms.errors.zoneNameTooLong"),
    status: z.enum(["active", "inactive"]).optional(),
    city_id: z
      .number({ message: "forms.errors.zoneCityRequired" })
      .int()
      .positive("forms.errors.zoneCityRequired"),
    boundaries: polygonSchema.nullable().refine((v) => v !== null, {
      message: "forms.errors.zonePolygonRequired",
    }),
    center: pointSchema.nullable().optional(),
    districts: z
      .array(
        z.object({
          label: z.string(),
          value: z.string(),
        })
      )
      .optional(),
  })
  .strict();

export type ZoneFormData = z.input<typeof ZoneSchema>;
