import z from "zod";
import { optionalSaudiPhoneSchema } from "@/lib/validators/phone";
import type { ListStats } from "./api.types";
import { optionalUsernameSchema } from "./auth.schema";

// User details type
export type UserDetails = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  username: string;
  phone_number: string;
  avatar: string | null;
  birth_date: string | null;
  city: string | null;
  country: string | null;
  gender: string | null;
  identity: string | null;
  is_active: boolean;
  last_login: string;
  created_at: string;
  updated_at: string;
  role?: string;
  // Zones a supervisor / courier / customer-service user is assigned to
  zones?: { id: number; name: string }[];
  zone?: string | null;
  zone_id?: number | null;
  district?: string | null;
  district_id?: number | null;
};

// Admin-provisioned user creation (bypasses the public OTP-verified
// self-registration flow; the account is active immediately)
export type CreateUserRequest = {
  first_name: string;
  last_name: string;
  // Optional on the backend; omit rather than send "".
  username?: string;
  email: string;
  phone_number?: string;
  password: string;
  role_id: number;
};

// Get single user response
export type GetUserRes = {
  message: string;
  user: UserDetails;
  status: "success" | "error";
};

// Get users list response
export type GetUsersRes = {
  current_page: number;
  message: string;
  next_page: number | null;
  prev_page: number | null;
  status: "success" | "error";
  total_pages: number;
  total_users: number;
  users: UserDetails[];
  stats?: ListStats;
};

export type GetSupervisorsRes = Omit<GetUsersRes, "users" | "total_users"> & {
  supervisors: UserDetails[];
  total_supervisors: number;
};
export type GetCouriersRes = Omit<GetUsersRes, "users" | "total_users"> & {
  couriers: UserDetails[];
  total_couriers: number;
};
export type GetCustomerServicesRes = Omit<
  GetUsersRes,
  "users" | "total_users"
> & {
  customer_service: UserDetails[];
  total_customer_service: number;
};

// Available user types for selection
export type AvailableUser = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
};

export type GetAvailableResponsiblesRes = {
  message: string;
  status: "success" | "error";
  users: AvailableUser[];
};

export type GetAvailableRepresentativesRes = {
  message: string;
  status: "success" | "error";
  users: AvailableUser[];
};

// Filter options
export interface userFilterOptions {
  is_active?: boolean;
  role_id: number;
  city?: string;
  district?: string;
  zone?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}

// Form schema for creating/updating users
export const userSchema = z.object({
  email: z.string().email("Invalid email address"),
  first_name: z.string().min(1, "First name is required"),
  last_name: z.string().min(1, "Last name is required"),
  username: z.string().min(3, "Username must be at least 3 characters"),
  phone_number: z.string().min(1, "Phone number is required"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .optional(),
  avatar: z.string().url().optional().nullable(),
  birth_date: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  country: z.string().optional().nullable(),
  gender: z.enum(["male", "female", "other"]).optional().nullable(),
  identity: z.string().optional().nullable(),
  is_active: z.boolean().default(true),
});

export type UserFormData = z.infer<typeof userSchema>;

// Admin editing a staff account (e.g. a warehouse clerk from a building's
// roster). Same field rules as CreateUserSheet, except the password: blank
// keeps the current one, anything else replaces it. No `is_active`: PATCH
// /users rejects it as an unknown field.
export const editStaffUserSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required"),
  last_name: z.string().trim().min(1, "Last name is required"),
  username: optionalUsernameSchema,
  email: z.string().trim().email("Please enter a valid email address"),
  phone_number: optionalSaudiPhoneSchema,
  password: z.union([
    z.literal(""),
    z.string().min(8, "Password must be at least 8 characters"),
  ]),
});

export type EditStaffUserFormInput = z.input<typeof editStaffUserSchema>;
export type EditStaffUserFormData = z.output<typeof editStaffUserSchema>;

// Table type (for displaying in DataTable)
export type UserTable = UserDetails;
