import { UserRole } from "./roles";

// Define all available permissions in the system
export enum Permission {
  // Dashboard
  VIEW_DASHBOARD = "view:dashboard",

  // Supervisors
  VIEW_SUPERVISORS = "view:supervisors",
  CREATE_SUPERVISORS = "create:supervisors",
  EDIT_SUPERVISORS = "edit:supervisors",
  DELETE_SUPERVISORS = "delete:supervisors",

  // Partners
  VIEW_PARTNERS = "view:partners",
  CREATE_PARTNERS = "create:partners",
  EDIT_PARTNERS = "edit:partners",
  DELETE_PARTNERS = "delete:partners",

  // PUDO Points (Branches)
  VIEW_PUDOS = "view:pudos",
  CREATE_PUDOS = "create:pudos",
  EDIT_PUDOS = "edit:pudos",
  DELETE_PUDOS = "delete:pudos",

  // Zones
  VIEW_ZONES = "view:zones",
  CREATE_ZONES = "create:zones",
  EDIT_ZONES = "edit:zones",
  DELETE_ZONES = "delete:zones",

  // Reports & Analytics
  VIEW_REPORTS = "view:reports",
  EXPORT_REPORTS = "export:reports",

  // Parcels
  VIEW_PARCELS = "view:parcels",
  CREATE_PARCELS = "create:parcels",
  EDIT_PARCELS = "edit:parcels",
  DELETE_PARCELS = "delete:parcels",
  TRACK_PARCELS = "track:parcels",
  // Texts sent to a PUDO parcel's customer. Backend: admin + supervisor.
  VIEW_PARCEL_MESSAGES = "view:parcel_messages",
  // Re-text a PUDO parcel's customer their current-status message. Backend: admin + supervisor.
  RESEND_PARCEL_MESSAGES = "resend:parcel_messages",
  ASSIGN_PARCELS = "assign:parcels",
  // Mark a parcel a courier dropped at a PUDO as received there. Backend: admin,
  // supervisor, and the PUDO's own responsible (scoped to their shop).
  RECEIVE_PARCELS = "receive:parcels",
  PRINT_PARCELS = "print:parcels",

  // Clients
  VIEW_CLIENTS = "view:clients",
  CREATE_CLIENTS = "create:clients",
  EDIT_CLIENTS = "edit:clients",
  DELETE_CLIENTS = "delete:clients",

  // Leads (prospective Partners/Clients from the portfolio site)
  VIEW_LEADS = "view:leads",
  EDIT_LEADS = "edit:leads",

  // Tickets
  VIEW_TICKETS = "view:tickets",
  CREATE_TICKETS = "create:tickets",
  EDIT_TICKETS = "edit:tickets",
  DELETE_TICKETS = "delete:tickets",
  ASSIGN_TICKETS = "assign:tickets",

  // Customer Service
  VIEW_CUSTOMER_SERVICE = "view:customer_service",
  MANAGE_CUSTOMER_SERVICE = "manage:customer_service",

  // Courier
  VIEW_COURIER = "view:courier",
  MANAGE_COURIER = "manage:courier",
  VIEW_DELIVERIES = "view:deliveries",
  UPDATE_DELIVERY_STATUS = "update:delivery_status",

  // Warehouse pilot — staff (/warehouse/*: admin, supervisor, warehouse_clerk)
  VIEW_WAREHOUSE = "view:warehouse",
  MANAGE_WAREHOUSE = "manage:warehouse",

  // Warehouse pilot — settings, reports, CSV export, void (admin, supervisor ONLY)
  VIEW_WAREHOUSE_SETTINGS = "view:warehouse_settings",
  EDIT_WAREHOUSE_SETTINGS = "edit:warehouse_settings",
  VIEW_WAREHOUSE_REPORTS = "view:warehouse_reports",
  EXPORT_WAREHOUSE_REPORTS = "export:warehouse_reports",
  VOID_WAREHOUSE_EVENTS = "void:warehouse_events",

  // Warehouse pilot — record a courier's actions (checkout, deliver, fail,
  // return, PUDO drop, RTO handback) on their behalf from the dashboard, via
  // the staff /warehouse/* endpoints. Admin ONLY by product decision; the
  // backend would also accept supervisor and warehouse_clerk.
  ACT_FOR_COURIERS = "act:warehouse_courier",

  // Warehouse pilot — courier interface (/courier/*: courier role)
  VIEW_WAREHOUSE_COURIER = "view:warehouse_courier",
  MANAGE_WAREHOUSE_COURIER = "manage:warehouse_courier",

  // Warehouse -> PUDO handoff inbox (/warehouse/pudo-handovers). Deliberately
  // separate from VIEW_WAREHOUSE/MANAGE_WAREHOUSE: this is a shop signing for
  // a box, not warehouse floor access, so it is held by admin, supervisor AND
  // `responsible` — the one warehouse-adjacent screen that role may open.
  // Mirrors the backend's PUDO_HANDOFF route group, not STAFF.
  VIEW_PUDO_HANDOVERS = "view:pudo_handovers",
  MANAGE_PUDO_HANDOVERS = "manage:pudo_handovers",

  // Profile
  VIEW_PROFILE = "view:profile",
  EDIT_PROFILE = "edit:profile",

  // PUDO responsible person (admin-only credential/detail editing)
  EDIT_PUDO_RESPONSIBLE = "edit:pudo_responsible",
}

// Define permissions for each role
export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  // Admin - Full access (same as supervisor)
  admin: [
    Permission.VIEW_DASHBOARD,
    Permission.VIEW_SUPERVISORS,
    Permission.CREATE_SUPERVISORS,
    Permission.EDIT_SUPERVISORS,
    Permission.DELETE_SUPERVISORS,
    Permission.VIEW_PARTNERS,
    Permission.CREATE_PARTNERS,
    Permission.EDIT_PARTNERS,
    Permission.DELETE_PARTNERS,
    Permission.VIEW_PUDOS,
    Permission.CREATE_PUDOS,
    Permission.EDIT_PUDOS,
    Permission.DELETE_PUDOS,
    Permission.VIEW_ZONES,
    Permission.CREATE_ZONES,
    Permission.EDIT_ZONES,
    Permission.DELETE_ZONES,
    Permission.VIEW_REPORTS,
    Permission.EXPORT_REPORTS,
    Permission.VIEW_PARCELS,
    Permission.CREATE_PARCELS,
    Permission.EDIT_PARCELS,
    Permission.DELETE_PARCELS,
    Permission.TRACK_PARCELS,
    Permission.VIEW_PARCEL_MESSAGES,
    Permission.RESEND_PARCEL_MESSAGES,
    Permission.ASSIGN_PARCELS,
    Permission.RECEIVE_PARCELS,
    Permission.PRINT_PARCELS,
    Permission.VIEW_CLIENTS,
    Permission.CREATE_CLIENTS,
    Permission.EDIT_CLIENTS,
    Permission.DELETE_CLIENTS,
    Permission.VIEW_LEADS,
    Permission.EDIT_LEADS,
    Permission.VIEW_TICKETS,
    Permission.CREATE_TICKETS,
    Permission.EDIT_TICKETS,
    Permission.DELETE_TICKETS,
    Permission.ASSIGN_TICKETS,
    Permission.VIEW_CUSTOMER_SERVICE,
    Permission.MANAGE_CUSTOMER_SERVICE,
    Permission.VIEW_COURIER,
    Permission.MANAGE_COURIER,
    Permission.VIEW_WAREHOUSE,
    Permission.MANAGE_WAREHOUSE,
    Permission.VIEW_WAREHOUSE_SETTINGS,
    Permission.EDIT_WAREHOUSE_SETTINGS,
    Permission.VIEW_WAREHOUSE_REPORTS,
    Permission.EXPORT_WAREHOUSE_REPORTS,
    Permission.VOID_WAREHOUSE_EVENTS,
    Permission.ACT_FOR_COURIERS,
    Permission.VIEW_PUDO_HANDOVERS,
    Permission.MANAGE_PUDO_HANDOVERS,
    Permission.VIEW_PROFILE,
    Permission.EDIT_PROFILE,
    Permission.EDIT_PUDO_RESPONSIBLE,
  ],

  // Representative - Sales and partnerships
  representative: [
    Permission.VIEW_DASHBOARD,
    Permission.VIEW_PUDOS,
    Permission.VIEW_PARCELS,
    Permission.VIEW_REPORTS,
    Permission.VIEW_PROFILE,
    Permission.EDIT_PROFILE,
  ],

  // Responsible - a PARTNER's person, running one PUDO point.
  //
  // No warehouse permissions. They held VIEW_WAREHOUSE/MANAGE_WAREHOUSE once,
  // which put a partner's shop employee on Zony's own warehouse floor. Zony's
  // floor staff are `warehouse_clerk` below; the backend enforces the same
  // split (STAFF_ROLES in app/core/policies/warehouse.py), so re-adding either
  // permission here would produce visible screens that 403 rather than access.
  responsible: [
    Permission.VIEW_DASHBOARD,
    Permission.VIEW_PUDOS,
    Permission.EDIT_PUDOS,
    Permission.VIEW_PARCELS,
    Permission.TRACK_PARCELS,
    Permission.RECEIVE_PARCELS,
    Permission.VIEW_REPORTS,
    // Signing for a box a courier dropped at THEIR shop. Not warehouse access
    // -- see the permission's own comment -- and the backend scopes the list
    // and the accept action to this shop alone regardless of what the UI sends.
    Permission.VIEW_PUDO_HANDOVERS,
    Permission.MANAGE_PUDO_HANDOVERS,
    Permission.VIEW_PROFILE,
    Permission.EDIT_PROFILE,
  ],

  // Warehouse clerk - Zony floor staff, pinned to exactly one building.
  //
  // No *_WAREHOUSE_SETTINGS: those gate the buildings list, the edit form and
  // the staff roster, and a clerk assigning themselves elsewhere would undo
  // the pinning. No PUDO or parcel access either -- that is the partner side.
  //
  // No VIEW_DASHBOARD either: the platform overview at "/" means nothing to
  // someone pinned to one building, so it's hidden from their sidebar and
  // their home is the warehouse hub instead (getHomeRoute in roles.ts).
  warehouse_clerk: [
    Permission.VIEW_WAREHOUSE,
    Permission.MANAGE_WAREHOUSE,
    Permission.VIEW_PROFILE,
    Permission.EDIT_PROFILE,
  ],

  // Supervisor - Operations management (Full access)
  supervisor: [
    Permission.VIEW_DASHBOARD,
    Permission.VIEW_PARTNERS,
    Permission.VIEW_PUDOS,
    Permission.VIEW_ZONES,
    Permission.VIEW_REPORTS,
    Permission.EXPORT_REPORTS,
    Permission.VIEW_PARCELS,
    Permission.CREATE_PARCELS,
    Permission.EDIT_PARCELS,
    Permission.DELETE_PARCELS,
    Permission.TRACK_PARCELS,
    Permission.VIEW_PARCEL_MESSAGES,
    Permission.RESEND_PARCEL_MESSAGES,
    Permission.ASSIGN_PARCELS,
    Permission.RECEIVE_PARCELS,
    Permission.PRINT_PARCELS,
    Permission.VIEW_CLIENTS,
    Permission.VIEW_LEADS,
    Permission.EDIT_LEADS,
    Permission.VIEW_TICKETS,
    Permission.CREATE_TICKETS,
    Permission.EDIT_TICKETS,
    Permission.ASSIGN_TICKETS,
    Permission.VIEW_CUSTOMER_SERVICE,
    Permission.MANAGE_CUSTOMER_SERVICE,
    Permission.VIEW_COURIER,
    Permission.MANAGE_COURIER,
    Permission.VIEW_WAREHOUSE,
    Permission.MANAGE_WAREHOUSE,
    Permission.VIEW_WAREHOUSE_SETTINGS,
    Permission.EDIT_WAREHOUSE_SETTINGS,
    Permission.VIEW_WAREHOUSE_REPORTS,
    Permission.EXPORT_WAREHOUSE_REPORTS,
    Permission.VOID_WAREHOUSE_EVENTS,
    Permission.VIEW_PUDO_HANDOVERS,
    Permission.MANAGE_PUDO_HANDOVERS,
    Permission.VIEW_PROFILE,
    Permission.EDIT_PROFILE,
  ],

  // Customer Service - Support team
  customer_service: [
    Permission.VIEW_DASHBOARD,
    Permission.VIEW_PARCELS,
    Permission.VIEW_PUDOS,
    Permission.TRACK_PARCELS,
    // Permission.VIEW_CUSTOMER,
    Permission.VIEW_LEADS,
    Permission.VIEW_TICKETS,
    Permission.CREATE_TICKETS,
    Permission.EDIT_TICKETS,
    Permission.VIEW_PROFILE,
    Permission.EDIT_PROFILE,
  ],

  // Courier - Delivery personnel
  courier: [
    Permission.VIEW_DASHBOARD,
    Permission.VIEW_PARCELS,
    Permission.TRACK_PARCELS,
    Permission.VIEW_DELIVERIES,
    Permission.UPDATE_DELIVERY_STATUS,
    Permission.VIEW_WAREHOUSE_COURIER,
    Permission.MANAGE_WAREHOUSE_COURIER,
    Permission.VIEW_PROFILE,
    Permission.EDIT_PROFILE,
  ],

  // Customer - End users
  customer: [
    Permission.VIEW_DASHBOARD,
    Permission.VIEW_PARCELS,
    Permission.CREATE_PARCELS,
    Permission.TRACK_PARCELS,
    Permission.PRINT_PARCELS,
    Permission.VIEW_TICKETS,
    Permission.CREATE_TICKETS,
    Permission.VIEW_PROFILE,
    Permission.EDIT_PROFILE,
  ],
};

// Helper function to get all permissions for a role
export function getRolePermissions(role: string): Permission[] {
  const normalizedRole = role.toLowerCase().trim().replace(/\s+/g, "_");
  return (
    ROLE_PERMISSIONS[normalizedRole as UserRole] || ROLE_PERMISSIONS.customer
  );
}

// Helper function to check if a role has a specific permission
export function hasPermission(role: string, permission: Permission): boolean {
  const permissions = getRolePermissions(role);
  return permissions.includes(permission);
}

// Helper function to check if a role has any of the given permissions
export function hasAnyPermission(
  role: string,
  permissions: Permission[]
): boolean {
  return permissions.some((permission) => hasPermission(role, permission));
}

// Helper function to check if a role has all of the given permissions
export function hasAllPermissions(
  role: string,
  permissions: Permission[]
): boolean {
  return permissions.every((permission) => hasPermission(role, permission));
}
