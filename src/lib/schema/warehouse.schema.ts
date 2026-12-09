import { z } from "zod";

import {
  optionalSaudiPhoneSchema,
  saudiPhoneSchema,
} from "@/lib/validators/phone";

// Staff (admin/supervisor/warehouse_clerk) and courier blueprints only.
// The public `/slots` link (no JWT, customer-facing) is a separate,
// unauthenticated page and is out of scope for this service/hook pair.

// ---- Derived parcel status ----
// Never stored — folded server-side from wh_events on every read/write.
// See docs/warehouse-api.md §1: never cache or compute this client-side.
export type WHParcelStatus =
  | "not_received"
  | "awaiting_scheduling"
  | "scheduled"
  | "needs_rebin"
  // Renamed from the old `ready_for_dispatch` in the UCC model — the box is
  // binned and confirmed, waiting for a courier to be assigned/checked out.
  | "ready_for_delivery"
  // A courier has been assigned (E03) but hasn't checked the box out yet.
  | "assigned"
  // A failed attempt was auto-rebooked into a future slot; the system holds
  // it (retry_hold) until S01 releases it back to ready_for_delivery.
  | "retry_scheduled"
  | "out_for_delivery"
  | "attempt_failed"
  | "delivered"
  // The courier says the box is at a PUDO point; the shop hasn't confirmed.
  // Not terminal — a shop may refuse it, and E07 brings it back.
  | "handed_to_pudo"
  // The shop signed for it. Terminal HERE, not in the business: the PUDO
  // flow owns the last mile from this point via the `parcels` row the
  // handoff created.
  | "at_pudo"
  // ---- Return-to-origin (RTO) leg ----
  // Bound for the merchant. rto_pending awaits an assignment; rto_assigned has
  // a courier; rto_out is on the van; returned_to_origin is terminal.
  | "rto_pending"
  | "rto_assigned"
  | "rto_out"
  | "returned_to_origin"
  // ---- 3PL dispatch flow ----
  // ready_to_dispatch is a fresh dispatch intake; batched is in an open batch;
  // dispatched is handed to the carrier (terminal).
  | "ready_to_dispatch"
  | "batched"
  | "dispatched";

export type WHEventCode =
  | "E01"
  | "T01"
  | "E02"
  // Courier assigned (or unassigned, when courier_id is null). Planning only.
  | "E03"
  | "E04"
  | "E05"
  | "E06"
  | "E07"
  | "E08"
  | "E09"
  // System releases a held retry back to ready_for_delivery.
  | "S01"
  // Return received from a PUDO/customer — starts a new epoch, flow_type=return.
  | "R00"
  // Staff manually sends the parcel to RTO.
  | "R01"
  // Handed back to the merchant (terminal).
  | "R02"
  // Added to a batch (or removed, when batch_id is null).
  | "D01"
  // Handed to the 3PL carrier (terminal).
  | "D02"
  | "X01";

// ---- Legal transition table (mirrors backend transitions.py) ----
// The server is the enforcer; this only drives which buttons the UI enables.
// A status maps to the event codes legal from it. X01 (void) is a meta-event
// and is intentionally not listed for any status.
export const WH_ALLOWED_EVENTS: Record<WHParcelStatus, WHEventCode[]> = {
  not_received: ["E01"],
  awaiting_scheduling: ["T01", "R01"],
  scheduled: ["T01", "E02", "R01"],
  needs_rebin: ["T01", "E02", "R01"],
  ready_for_delivery: ["T01", "E03", "E04", "R01"],
  assigned: ["E03", "E04", "R01"],
  retry_scheduled: ["S01", "R01"],
  out_for_delivery: ["E05", "E06", "E08"],
  attempt_failed: ["E07"],
  handed_to_pudo: ["E07", "E09"],
  delivered: ["R00"],
  at_pudo: ["R00"],
  rto_pending: ["E03", "R02"],
  rto_assigned: ["E03", "E04"],
  rto_out: ["E06", "R02"],
  ready_to_dispatch: ["D01"],
  batched: ["D01", "D02"],
  returned_to_origin: [],
  dispatched: [],
};

/** Whether `code` is a legal next event from `status` (server still enforces). */
export function canEmit(status: WHParcelStatus, code: WHEventCode): boolean {
  return WH_ALLOWED_EVENTS[status]?.includes(code) ?? false;
}

export interface WHAddress {
  line1?: string;
  district?: string;
  city?: string;
  notes?: string;
  // Intake pin — sent as a pair or not at all (the backend 400s on one alone).
  latitude?: number | null;
  longitude?: number | null;
}

export interface WHParcel {
  id: string;
  warehouse_id?: number;
  barcode: string;
  tracking_ref: string | null;
  recipient_name: string;
  recipient_phone: string;
  address: WHAddress;
  zone_id: number | null;
  // The PLANNED last mile, set at intake. Null means home delivery — what
  // every parcel was before this existed. A courier may still divert to a
  // different shop at handover; this is a default, not the outcome.
  destination_pudo_id: number | null;
  experiment_arm: "treatment" | "control";
  created_at: string;

  // Derived fold state — write straight through from the response, never merge.
  status: WHParcelStatus;
  epoch: number;
  attempt_number: number;
  confirmed_slot_id: number | null;
  binned_slot_id: number | null;
  bin_code: string | null;
  customer_interacted: boolean;
  // The shop this box was ACTUALLY handed to, in the current epoch. Distinct
  // from destination_pudo_id above — set only once an E08 has fired, and
  // cleared by E01/E07 like the rest of the epoch-scoped fields.
  pudo_id: number | null;

  // ---- UCC / 3PL fold fields (added with the 2026-09 backend epic) ----
  // Which flow this epoch is running: normal delivery, 3PL dispatch, or a
  // return-to-origin leg. Derived from events, so an R00 parcel reads "return".
  flow_type: "delivery" | "dispatch" | "return" | null;
  // 3PL dispatch: the merchant that sent the box and the carrier it ships with.
  merchant_id: number | null;
  carrier_id: number | null;
  // Where an RTO/dispatch box goes back to (the merchant's address).
  return_address: WHAddress | null;
  // Courier assignment (E03) — planning, distinct from the E04 checkout courier.
  assigned_courier_id: string | null;
  assigned_at: string | null;
  assigned_by: string | null;
  // Failed attempts in this epoch, checked against max_delivery_attempts.
  failed_attempts: number;
  // The operational queue this parcel sits in, or null if it's not in one.
  ucc_bucket:
    | "ready_for_delivery"
    | "retry_delivery"
    | "rto"
    | "ready_to_dispatch"
    | null;
  // Why it's on the RTO leg (max_attempts, window_expired, pudo_return, …).
  return_type: string | null;
  is_rto: boolean;
  // True while a rebooked retry is held before its release window (S01).
  retry_hold: boolean;
  // 3PL: the batch it belongs to, and when it was handed to the carrier.
  batch_id: number | null;
  dispatched_at: string | null;
}

export interface WHEvent {
  id: number;
  code: WHEventCode;
  occurred_at: string;
  slot_id?: number | null;
  reason_code?: string | null;
  notes?: string | null;
  voids_event_id?: number | null;
  // Which shop an E08/E09 names. Null for every other code.
  pudo_id?: number | null;
  // ---- Added with the UCC / 3PL epic ----
  scheduled_date?: string | null; // T01
  return_type?: string | null; // E07/R00/R01
  flow_type?: "delivery" | "dispatch" | "return" | null; // E01
  batch_id?: number | null; // D01/D02
  courier_id?: string | null; // E03/E04
  // Free-form server payload (e.g. R02 photo_url). Shape varies by code.
  payload?: Record<string, unknown> | null;
}

export interface WHWallSlot {
  slot_id: number;
  code: string;
  label_ar: string;
  label_en: string;
  starts_at: string;
  ends_at: string;
  capacity: number;
}

export interface WHWallEntry {
  parcel_id: string;
  barcode: string;
  recipient_name: string;
  zone_id: number | null;
  status: WHParcelStatus;
  attempt_number: number;
  customer_interacted: boolean;
  bin_code: string | null;
  stale_slot?: boolean;
}

export interface WHWallCell {
  // Null for a box received without a zone; the Wall shows it under "No zone".
  zone_id: number | null;
  slot_id: number;
  count: number;
  parcels: WHWallEntry[];
}

export interface GetWallRes {
  status: "success";
  date: string;
  slots: WHWallSlot[];
  cells: WHWallCell[];
  awaiting_scheduling: WHWallEntry[];
  awaiting_count: number;
}

export interface WHZone {
  id: number;
  name: string;
}

export interface GetZonesRes {
  status: "success";
  zones: WHZone[];
}

// ---- Warehouses (the buildings themselves) ----
// A `wh_warehouses` row: a real building, located in a main-flow `city` and
// optionally a `zone`. Note the two unrelated "zone" concepts — `WHWarehouse.
// zone_id` is a main-flow operations zone, while `WHZone` above is a delivery
// -area label used to group the Wall. They are not interchangeable.

export type WHWarehouseStatus = "active" | "inactive" | "suspended";

export interface WHWarehouse {
  id: number;
  name: string;
  code: string;
  address: string;
  coordinates: { latitude: number; longitude: number } | null;
  phone_number: string | null;
  status: WHWarehouseStatus;
  city_id: number;
  zone_id: number | null;
  manager_id: string | null;
  // Per-building override of the global `customer_slot_choice` setting:
  // may this warehouse's customers choose/change their slot via the link?
  // null = follow the global setting.
  customer_slot_choice: boolean | null;
  // What actually applies once a null override falls back to the global.
  customer_slot_choice_effective?: boolean;
  // Resolved server-side so a list doesn't need a second lookup per row.
  city_name: string | null;
  zone_name: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface GetWarehousesRes {
  status: "success";
  message: string;
  warehouses: WHWarehouse[];
}

export interface GetWarehouseRes {
  status: "success";
  message: string;
  warehouse: WHWarehouse;
}

// A roster row. `warehouse_clerk` is Zony's own floor staff, pinned to exactly
// one building; admin/supervisor run every site and never appear here, and
// `responsible` is a partner's PUDO person who is refused outright.
export interface WHWarehouseStaffMember {
  user_id: string;
  username: string;
  email: string;
  phone_number: string;
  role: string | null;
  assigned_at: string;
}

export interface GetWarehouseStaffRes {
  status: "success";
  message: string;
  warehouse_id: number;
  staff: WHWarehouseStaffMember[];
}

// Someone who could be assigned here. `current_warehouse_*` is null for a
// clerk with no building yet, and names another site for one who would be
// MOVED — a person has exactly one warehouse, so assigning empties whichever
// roster they are on now.
export interface WHWarehouseStaffCandidate {
  user_id: string;
  username: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  role: string | null;
  current_warehouse_id: number | null;
  current_warehouse_name: string | null;
}

export interface GetWarehouseStaffCandidatesRes {
  status: "success";
  message: string;
  warehouse_id: number;
  candidates: WHWarehouseStaffCandidate[];
}

export interface AssignWarehouseStaffRes {
  status: "success";
  message: string;
  user_id: string;
  warehouse_id: number;
  previous_warehouse_id: number | null;
  // True when the person already worked at another building. The API moves
  // them rather than erroring — one warehouse per person is a DB constraint.
  moved: boolean;
}

export interface WHSlotCatalogEntry {
  id: number;
  code: string;
  label_ar: string;
  label_en: string;
  starts_at: string;
  ends_at: string;
  capacity: number;
  is_active: boolean;
}

export interface GetSlotsRes {
  status: "success";
  slots: WHSlotCatalogEntry[];
}

// GET /warehouse/slots/available — the (slot, day) pairs staff may schedule
// into at one warehouse, with that warehouse's load for the day. The same
// list the customer link offers. `capacity` is advisory: a full slot can
// still be chosen.
export interface WHAvailableSlot {
  slot_id: number;
  code: string;
  label_ar: string;
  label_en: string;
  date: string;
  starts_at: string;
  ends_at: string;
  booked: number;
  capacity: number | null;
  over_capacity: boolean;
}

export interface GetAvailableSlotsRes {
  status: "success";
  available_slots: WHAvailableSlot[];
}

export interface WHFailureReason {
  reason_code: string;
  name_ar: string;
  name_en: string;
}

export interface GetFailureReasonsRes {
  status: "success";
  reasons: WHFailureReason[];
}

// One box staged for a slot. `destination` is the PLANNED last mile, which
// is what splits the van runs: a shop drop vs the recipient's own door.
export interface WHLoadingEntry {
  parcel_id: string;
  barcode: string;
  // The slot the box is booked into; what tells rows apart under "All slots".
  slot_id: number | null;
  destination: "customer" | "pudo";
  destination_pudo_id: number | null;
  recipient_name: string;
  recipient_phone: string;
  address: WHAddress;
  zone_id: number | null;
  status: WHParcelStatus;
  bin_code: string | null;
  attempt_number: number;
  // Courier assigned via E03. Null until an assignment exists; checkout (E04)
  // is refused server-side while this is null and assignment_required is on.
  assigned_courier_id: string | null;
}

// The Loading screen's "All slots" choice: the manifest for every slot.
export const ALL_SLOTS = "all";

export interface GetLoadingManifestRes {
  status: "success";
  // Null for the all-slots manifest.
  slot_id: number | null;
  warehouse_id: number;
  date: string;
  count: number;
  parcels: WHLoadingEntry[];
}

// A parcel sitting in the return desk's outstanding queue. `needs` is the
// server's statement of the next required action, and gates which button is
// live: out_for_delivery must take an E06 (with a reason code) before an E07
// return will be accepted; only attempt_failed may take the E07.
export interface WHReturnEntry {
  parcel_id: string;
  barcode: string;
  recipient_name: string;
  status: WHParcelStatus;
  last_reason_code: string | null;
  needs: "reason" | "return_scan";
}

// Count-out vs count-back reconciliation for one slot/date. `outstanding` is
// the COUNT; the rows themselves are in `parcels`.
export interface GetReturnReconciliationRes {
  status: "success";
  slot_id: number;
  warehouse_id: number;
  date: string;
  counted_out: number;
  delivered: number;
  outstanding: number;
  parcels: WHReturnEntry[];
}

export interface GetParcelRes {
  status: "success";
  message: string;
  parcel: WHParcel;
}

export interface GetParcelEventsRes {
  status: "success";
  parcel: WHParcel;
  events: WHEvent[];
}

// ---- The warehouse -> PUDO handoff ----
// See CLAUDE.md's "warehouse -> PUDO" section for the two-scan model this
// mirrors: E08 (courier drops it, one-sided claim) then E09 (the shop signs,
// which is what actually moves the box into the PUDO flow).

// One row of a shop's own inbox — GET /warehouse/pudo-handovers. Scoped
// server-side to the caller's own shop for a `responsible`; admin/supervisor
// may see every pending handoff or filter with `?pudo_id=`.
export interface WHPendingHandover {
  parcel_id: string;
  barcode: string;
  recipient_name: string;
  recipient_phone: string;
  address: WHAddress;
  pudo_id: number;
  pudo_name: string | null;
  courier_id: string | null;
  handed_over_at: string | null;
}

export interface GetPendingHandoversRes {
  status: "success";
  message: string;
  count: number;
  handovers: WHPendingHandover[];
}

// The PUDO-flow parcel the acceptance created (or found, if this call is a
// replay of an earlier acceptance). Deliberately does NOT carry
// receiving_code — that goes to the customer by SMS, never to whoever is
// holding the shop's screen.
export interface AcceptedHandoverParcel {
  id: number;
  tracking_number: string;
  status: string;
  pudo_id: number | null;
}

export interface AcceptHandoverRes {
  status: "success";
  message: string;
  created: boolean;
  event: WHEvent;
  parcel_status: WHParcelStatus;
  // Null only if something upstream went wrong — a successful accept always
  // has a bridged parcel to show.
  parcel: AcceptedHandoverParcel | null;
  customer_notified: boolean;
}

// The shared shape returned by every scan mutation (E02/E04/E05/E06/E07/X01).
// `parcel_status` is the single value a mutation hook is allowed to write
// into the cache — it's the just-recomputed fold result, not a guess.
export interface WHScanEventRes {
  status: "success";
  message: string;
  created: boolean;
  event: WHEvent;
  parcel_status: WHParcelStatus;
}

// GET /warehouse/couriers — every active courier, with a per-warehouse count
// of parcels currently assigned to them (assigned + rto_assigned).
export interface WHCourier {
  user_id: string;
  username: string;
  first_name: string | null;
  last_name: string | null;
  phone_number: string | null;
  assigned_count: number;
}

// ---- 3PL dispatch: merchants, carriers, batches ----

export interface WHMerchant {
  id: number;
  name: string;
  phone_number: string | null;
  contact_name: string | null;
  // Defaults every RTO parcel of this merchant.
  return_address: WHAddress | null;
  city_id: number | null;
  is_active: boolean;
}

export interface GetMerchantsRes {
  status: "success";
  message: string;
  merchants: WHMerchant[];
}

export interface WHCarrier {
  id: number;
  // Short operational handle printed on labels.
  code: string;
  name: string;
  contact_phone: string | null;
  is_active: boolean;
}

export interface GetCarriersRes {
  status: "success";
  message: string;
  carriers: WHCarrier[];
}

export type WHBatchState = "open" | "sealed" | "handed_over";

export interface WHBatch {
  id: number;
  warehouse_id: number;
  carrier_id: number;
  code: string | null;
  state: WHBatchState;
  created_by: string | null;
  sealed_at: string | null;
  handed_over_at: string | null;
  handed_over_to: string | null;
  created_at: string;
}

export interface GetBatchesRes {
  status: "success";
  message: string;
  batches: WHBatch[];
}

export interface GetBatchRes {
  status: "success";
  message: string;
  batch: WHBatch;
  parcels: WHParcel[];
}

export interface CreateBatchRes {
  status: "success";
  message: string;
  batch: WHBatch;
}

// POST /batches/:id/handover — partial success is normal; the batch is sealed
// even when some parcels fail, so `failed` must be shown to the operator.
export interface WHBatchHandoverFailure {
  parcel_id: string;
  error: string;
  code: number;
}

export interface HandoverBatchRes {
  status: "success";
  message: string;
  batch: WHBatch;
  handed_over: { parcel_id: string; created: boolean; event_id: number }[];
  failed: WHBatchHandoverFailure[];
  handed_over_count: number;
  failed_count: number;
}

export interface DispatchScanRes {
  status: "success";
  message: string;
  created: boolean;
  parcel: WHParcel;
}

export interface WHMerchantRes {
  status: "success";
  message: string;
  merchant: WHMerchant;
}

export interface WHCarrierRes {
  status: "success";
  message: string;
  carrier: WHCarrier;
}

// GET /warehouse/pudo-returns — boxes uncollected at a PUDO shop, oldest first.
export interface WHPudoReturnEntry {
  parcel_id: string;
  barcode: string;
  recipient_name: string;
  pudo_id: number | null;
  pudo_name: string | null;
  at_pudo_at: string | null;
}

export interface GetPudoReturnsRes {
  status: "success";
  message: string;
  count: number;
  parcels: WHPudoReturnEntry[];
}

// GET /warehouse/parcels — a filtered, paged list of parcels in one building.
export type WHUccBucket =
  "ready_for_delivery" | "retry_delivery" | "rto" | "ready_to_dispatch";

export interface WHParcelListFilters {
  bucket?: WHUccBucket;
  status?: WHParcelStatus[];
  batch_id?: number;
  assigned_courier_id?: string;
  flow_type?: "delivery" | "dispatch" | "return";
  page?: number;
  per_page?: number;
}

export interface GetParcelListRes {
  status: "success";
  message: string;
  parcels: WHParcel[];
  total: number;
  page: number;
  per_page: number;
}

export interface GetCouriersRes {
  status: "success";
  couriers: WHCourier[];
  count: number;
}

// ---- One courier's day: GET /couriers/<user_id>/places (admin/supervisor) ----
// The exact stops the courier's own app gets from /courier/places, across
// BOTH parcel flows (warehouse `wh_*` and the PUDO-flow `parcels`) and every
// warehouse. Stops are grouped by place, not by parcel.

export type CourierStopAction = "pickup" | "deliver";
export type CourierStopPlaceType =
  | "customer"
  | "pudo"
  | "warehouse"
  // Return-to-merchant (rto_out): the merchant who shipped it.
  | "merchant"
  | "unassigned";

export interface CourierStopPlace {
  name: string | null;
  phone_number: string | null;
  address: string | null;
  coordinates: { latitude: number; longitude: number } | null;
}

// Two shapes: a warehouse slot window (`slot_code`) or a home-delivery
// appointment (`date`). Both carry from/to times.
export interface CourierStopWindow {
  slot_code?: string;
  date?: string;
  from_time: string | null;
  to_time: string | null;
}

export type CourierStopParcel =
  | {
      source: "warehouse";
      id: string;
      tracking_ref: string | null;
      barcode: string;
      status: WHParcelStatus;
      recipient_name: string | null;
    }
  | {
      source: "parcels";
      id: number;
      tracking_number: string | null;
      barcode: string | null;
      status: string;
    };

export interface CourierStop {
  action: CourierStopAction;
  place_type: CourierStopPlaceType;
  place: CourierStopPlace | null;
  window: CourierStopWindow | null;
  parcels: CourierStopParcel[];
  parcel_count: number;
}

export interface GetCourierPlacesRes {
  status: "success";
  courier: {
    user_id: string;
    username: string | null;
    first_name: string | null;
    last_name: string | null;
    phone_number: string | null;
    is_active: boolean;
  };
  stops: CourierStop[];
  total_stops: number;
}

// POST /warehouse/assignments/bulk — partial success is normal: each parcel
// lands in `assigned` or `failed`, and the call is 200 even if some fail.
export interface BulkAssignRes {
  status: "success";
  courier_id: string;
  assigned: Array<{
    parcel_id: string;
    event_id: number;
    created: boolean;
    assigned_courier_id: string;
    status: WHParcelStatus;
  }>;
  failed: Array<{ parcel_id: string; error: string; code?: string }>;
  assigned_count: number;
  failed_count: number;
}

// The slot the server picked at intake when `auto_assign_slot` is on (the box
// is binned into it in the same request). Null on a replay, or when no slot
// had room.
export interface WHAssignedSlot {
  slot_id: number;
  code: string;
  label_ar: string;
  label_en: string;
  date: string;
  starts_at: string;
  ends_at: string;
  booked: number;
  capacity: number;
  over_capacity: boolean;
}

// `delivery_code` is shown ONCE, from this response, and never stored. It is
// null on a 200 replay — the code was already issued and only its hash exists.
export interface WHReceivingScanRes {
  status: "success";
  message: string;
  created: boolean;
  parcel: WHParcel;
  assigned_slot: WHAssignedSlot | null;
  delivery_code: string | null;
  // True when the code exists but was withheld from this caller (a clerk at a
  // warehouse with `clerk_can_see_delivery_code` off), as opposed to a replay
  // where only the hash is left.
  delivery_code_hidden?: boolean;
  message_sent: boolean;
  message_channel: string;
  message_status: string;
}

// A rotation: the old code is dead the moment this returns. Same show-once,
// never-store rule as the receiving response.
export interface WHResendCodeRes {
  status: "success";
  message: string;
  // null when withheld from a clerk; see WHReceivingScanRes.
  delivery_code: string | null;
  delivery_code_hidden?: boolean;
  message_sent: boolean;
  message_channel: string;
  message_status: string;
}

// Backend returns settings as a flat `{key: value}` map (see
// WarehouseSettingsService.get_all()), not a list of entries.
export interface GetSettingsRes {
  status: "success";
  message: string;
  settings: Record<string, unknown>;
}

export interface UpdateSettingRes {
  status: "success";
  message: string;
  key: string;
  value: unknown;
}

export interface WHReport {
  range: { start: string; end: string };
  volume_and_success: {
    parcels_received: number;
    parcels_attempted: number;
    first_attempt_success: number;
    first_attempt_success_rate: number | null;
  };
  by_customer_interaction: Array<{
    customer_interacted: 0 | 1;
    parcels_attempted: number;
    first_attempt_success_rate: number | null;
  }>;
  failure_reasons: Array<WHFailureReason & { count: number }>;
  dwell_time: {
    parcels: number;
    avg_minutes: number;
    median_minutes: number;
    p90_minutes: number;
    histogram: Record<string, number>;
  };
  messages: {
    by_channel: Array<{
      channel: string;
      total: number;
      failed: number;
      fallbacks: number;
      responded: number;
    }>;
    overall: Record<string, unknown>;
  };
  // Render next to the interacted/not-interacted split — see API doc §4.1.
  caveat: string;
}

export type GetReportRes = WHReport & { status: "success" };

export interface GetStateDiffRes {
  status: "success";
  drift: unknown[];
}

// ---- Courier ----
export interface WHCourierManifestEntry {
  parcel_id: string;
  barcode: string;
  recipient_name: string;
  recipient_phone: string;
  address: WHAddress;
  zone_id: number | null;
  status: WHParcelStatus;
  bin_code: string | null;
  attempt_number: number;
}

export interface GetCourierManifestRes {
  status: "success";
  slot_id: number;
  date: string;
  count: number;
  parcels: WHCourierManifestEntry[];
}

// ---- Filters ----
export interface WarehouseReportRange {
  start: string; // mandatory, server caps the span at 92 days
  end: string;
}

// ---- Request schemas ----
// Every write endpoint requires client_event_id (8–64 chars, unique-indexed
// server-side). It must be minted once per user action, not per HTTP
// attempt — see useWarehouse.ts for how the mutation hooks enforce that.
const clientEventIdSchema = z
  .string()
  .min(8, "client_event_id must be at least 8 characters")
  .max(64, "client_event_id must be at most 64 characters");

const addressSchema = z.object({
  line1: z.string().optional(),
  district: z.string().optional(),
  city: z.string().optional(),
  notes: z.string().optional(),
});

export const receivingScanSchema = z.object({
  // Which building took the box in. The server resolves this through its
  // access policy rather than trusting it: a `warehouse_clerk` is pinned to
  // one warehouse and a body naming a different one is refused, while an
  // admin/supervisor has nothing to derive it from and must send it. The UI
  // always sends the selected warehouse, which satisfies both.
  warehouse_id: z.number().int().positive(),
  barcode: z.string().min(1, "Barcode is required"),
  tracking_ref: z.string().optional(),
  recipient_name: z.string().min(1, "Recipient name is required"),
  recipient_phone: saudiPhoneSchema,
  address: addressSchema,
  zone_id: z.number().int().positive().optional(),
  // PLANNED last mile — a shop rather than the recipient's own door. Optional;
  // omitting it means home delivery, same as every parcel before this existed.
  destination_pudo_id: z.number().int().positive().optional(),
  experiment_arm: z.enum(["treatment", "control"]).default("treatment"),
  client_event_id: clientEventIdSchema,
});
export type ReceivingScanData = z.infer<typeof receivingScanSchema>;

// Create parcel → "Via warehouse": book a box before it arrives. The server
// records no event, so the parcel is `not_received` until the receiving scan
// of its barcode takes it in (and only then issues the delivery code and
// texts the customer). A blank barcode means the server generates one.
export const preRegisterSchema = z.object({
  warehouse_id: z.number().int().positive(),
  barcode: z.string().max(64).optional(),
  tracking_ref: z.string().max(64).optional(),
  recipient_name: z.string().min(1, "Recipient name is required"),
  recipient_phone: saudiPhoneSchema,
  address: addressSchema,
  // Required here, though the API accepts none: a box booked without a zone
  // has no row on the Wall. Marketplace boxes that arrive with no booking get
  // their zone at Receiving instead.
  zone_id: z.number({ error: "Zone is required" }).int().positive(),
  destination_pudo_id: z.number().int().positive().optional(),
});
export type PreRegisterData = z.infer<typeof preRegisterSchema>;

export interface PreRegisterRes {
  status: "success";
  message: string;
  parcel: WHParcel;
  // True when the server minted the barcode, i.e. the box needs a Zony label.
  barcode_generated: boolean;
}

// ---- Receiving-screen lookup ----
// The receiving form takes one identifier, and which module can answer for it
// depends on what kind it is: a barcode belongs to this module (a box already
// received once, e.g. one coming back after E07), while a tracking reference
// belongs to the main /parcels system, which knows nothing about wh_parcels.
// Both are normalized to the shape below so the form only has one thing to
// apply. This copies text into a new E01 — it creates no link between the two
// modules, and nothing here is persisted as a reference (docs/warehouse-api.md §1).
export type ReceivingLookupMode = "barcode" | "tracking_ref";

export interface ReceivingPrefill {
  source: ReceivingLookupMode;
  barcode: string;
  tracking_ref: string;
  recipient_name: string;
  /** Local 9-digit form (no +966) — what PhoneInput and saudiPhoneSchema expect. */
  recipient_phone: string;
  address: WHAddress;
}

// Both optional server-side: they default to the confirmed slot and that
// slot's code. Binning with no confirmed slot at all is a 409.
export const binParcelSchema = z.object({
  client_event_id: clientEventIdSchema,
  slot_id: z.number().int().positive().optional(),
  bin_code: z.string().max(20).optional(),
  notes: z.string().max(500).optional(),
});
export type BinParcelData = z.infer<typeof binParcelSchema>;

// Staff schedule by hand: T01 + E02 in one call, then the server texts the
// customer the time. The E02 reuses client_event_id + "-bin", hence the
// shorter cap than the other scans.
export const scheduleParcelSchema = z.object({
  client_event_id: z.string().min(8).max(60),
  slot_id: z.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type ScheduleParcelData = z.infer<typeof scheduleParcelSchema>;

export interface WHScheduleParcelRes {
  status: "success";
  message: string;
  created: boolean;
  slot: WHAvailableSlot;
  parcel_status: WHParcelStatus;
  message_sent: boolean;
  message_channel: string | null;
  message_status: string | null;
}

// Checkout (E04). `courier_id` is OPTIONAL as of the UCC epic: when the parcel
// was already assigned (E03), the server takes the courier from the assignment
// and REFUSES a different one (409). It's only used when assignment_required is
// off, and the courier screen must not send it at all (the server 400s).
export const checkoutParcelSchema = z.object({
  client_event_id: clientEventIdSchema,
  courier_id: z.string().uuid("Invalid courier ID").optional(),
  occurred_at: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
});
export type CheckoutParcelData = z.infer<typeof checkoutParcelSchema>;

// E03 — assign a courier before pickup. Required whenever assignment_required
// is on (the default). courier_id is the user id of an active courier.
export const assignParcelSchema = z.object({
  client_event_id: clientEventIdSchema,
  courier_id: z.string().min(1, "Select a courier").max(50),
  occurred_at: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
});
export type AssignParcelData = z.infer<typeof assignParcelSchema>;

// Unassign — DELETE /parcels/:id/assign. A JSON body is required, and it must
// NOT carry courier_id (the server 400s). Status returns to ready_for_delivery
// (or rto_pending on an RTO leg).
export const unassignParcelSchema = z.object({
  client_event_id: clientEventIdSchema,
  occurred_at: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
});
export type UnassignParcelData = z.infer<typeof unassignParcelSchema>;

// Bulk assign — one courier to many parcels. client_event_id is a PREFIX; the
// server derives each parcel's key as `<prefix>:<parcel_id>`, so one mint per
// user action still dedupes correctly across a retry.
export const bulkAssignSchema = z.object({
  client_event_id: clientEventIdSchema,
  courier_id: z.string().min(1, "Select a courier").max(50),
  parcel_ids: z
    .array(z.string().min(1))
    .min(1, "Select at least one parcel")
    .max(100, "At most 100 parcels at a time"),
});
export type BulkAssignData = z.infer<typeof bulkAssignSchema>;

// R01 — staff manually send a parcel to the RTO leg with an explicit reason.
export const sendToRtoSchema = z.object({
  client_event_id: clientEventIdSchema,
  return_type: z.enum([
    "max_attempts",
    "window_expired",
    "pudo_return",
    "customer_return",
    "merchant_recall",
  ]),
  occurred_at: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
});
export type SendToRtoData = z.infer<typeof sendToRtoSchema>;

// R02 — the box is back with the merchant (terminal). photo_url is optional
// proof, stored in the event payload only.
export const returnedToOriginSchema = z.object({
  client_event_id: clientEventIdSchema,
  photo_url: z.string().max(500).optional(),
  occurred_at: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
});
export type ReturnedToOriginData = z.infer<typeof returnedToOriginSchema>;

export const merchantFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  contact_name: z.string().max(120).optional(),
  phone_number: optionalSaudiPhoneSchema.optional(),
  city_id: z.number().int().positive().optional(),
  return_line1: z.string().max(200).optional(),
  return_district: z.string().max(100).optional(),
  return_city: z.string().max(100).optional(),
  is_active: z.boolean(),
});
export type MerchantFormData = z.infer<typeof merchantFormSchema>;

export const carrierFormSchema = z.object({
  code: z.string().trim().min(1, "Code is required").max(20),
  name: z.string().trim().min(1, "Name is required").max(120),
  contact_phone: optionalSaudiPhoneSchema.optional(),
  is_active: z.boolean(),
});
export type CarrierFormData = z.infer<typeof carrierFormSchema>;

// Wire shapes (what the API takes).
export interface MerchantWriteData {
  name?: string;
  contact_name?: string | null;
  phone_number?: string | null;
  city_id?: number | null;
  return_address?: WHAddress | null;
  is_active?: boolean;
}
export interface CarrierWriteData {
  code?: string;
  name?: string;
  contact_phone?: string | null;
  is_active?: boolean;
}

// 3PL intake: no recipient, zone or slot — just who sent it and who ships it.
export const dispatchScanSchema = z.object({
  warehouse_id: z.number().int().positive(),
  client_event_id: clientEventIdSchema,
  barcode: z.string().trim().min(1, "Barcode is required").max(64),
  tracking_ref: z.string().max(64).optional(),
  merchant_id: z.number().int().positive(),
  carrier_id: z.number().int().positive(),
});
export type DispatchScanData = z.infer<typeof dispatchScanSchema>;

export const batchCreateSchema = z.object({
  carrier_id: z.number().int().positive("Select a carrier"),
  code: z.string().max(30).optional(),
});
export type BatchCreateData = z.infer<typeof batchCreateSchema>;

// D01 — batch_id joins/moves the parcel; null takes it out.
export const batchMembershipSchema = z.object({
  client_event_id: clientEventIdSchema,
  batch_id: z.number().int().positive().nullable(),
  occurred_at: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
});
export type BatchMembershipData = z.infer<typeof batchMembershipSchema>;

export const batchHandoverSchema = z.object({
  handed_over_to: z.string().max(120).optional(),
});
export type BatchHandoverData = z.infer<typeof batchHandoverSchema>;

// R00 — an uncollected PUDO box is physically back at the warehouse. No
// return_type: the server stamps pudo_return itself.
export const returnReceivedSchema = z.object({
  client_event_id: clientEventIdSchema,
  occurred_at: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
});
export type ReturnReceivedData = z.infer<typeof returnReceivedSchema>;

export const deliverParcelSchema = z.object({
  client_event_id: clientEventIdSchema,
  delivery_code: z.string().min(1, "Delivery code is required"),
  occurred_at: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
});
export type DeliverParcelData = z.infer<typeof deliverParcelSchema>;

export const failParcelSchema = z.object({
  client_event_id: clientEventIdSchema,
  reason_code: z.string().min(1, "Reason code is required"),
  occurred_at: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
});
export type FailParcelData = z.infer<typeof failParcelSchema>;

export const returnParcelSchema = z.object({
  client_event_id: clientEventIdSchema,
  occurred_at: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
});
export type ReturnParcelData = z.infer<typeof returnParcelSchema>;

// E08 — courier hands the box to a PUDO point. `pudo_id` is optional: the
// parcel's own destination_pudo_id is the default, and sending one overrides
// it for a diversion (the planned shop was shut, the customer asked for a
// different one).
export const handoverParcelSchema = z.object({
  client_event_id: clientEventIdSchema,
  pudo_id: z.number().int().positive().optional(),
  occurred_at: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
});
export type HandoverParcelData = z.infer<typeof handoverParcelSchema>;

// E09 — the shop signs for it. `pudo_id` here is a CHECK, not a choice: the
// server compares it against the shop the courier actually named on the E08
// and refuses a mismatch, so a signature can't be forged for a box that never
// arrived. Leave it unset unless the caller has a specific id to verify.
export const acceptHandoverSchema = z.object({
  client_event_id: clientEventIdSchema,
  pudo_id: z.number().int().positive().optional(),
  occurred_at: z.string().datetime().optional(),
  notes: z.string().max(500).optional(),
});
export type AcceptHandoverData = z.infer<typeof acceptHandoverSchema>;

export const voidEventSchema = z.object({
  client_event_id: clientEventIdSchema,
  voids_event_id: z.number().int().positive(),
  void_reason: z.string().min(1, "Void reason is required"),
});
export type VoidEventData = z.infer<typeof voidEventSchema>;

// ---- Warehouse admin ----

const coordinatesSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const warehouseCreateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  code: z.string().trim().min(1, "Code is required").max(20),
  address: z.string().trim().min(1, "Address is required").max(255),
  coordinates: coordinatesSchema.nullable().optional(),
  phone_number: saudiPhoneSchema.optional().or(z.literal("")),
  // No zod `.default()` here on purpose. A default makes the field optional on
  // input but required on output, which splits the form's value type in two
  // and forces the 3-generic `useForm` dance the receiving form needs. The
  // forms always seed this from `defaultValues`, so the default bought nothing.
  status: z.enum(["active", "inactive", "suspended"]),
  city_id: z.number().int().positive("City is required"),
  zone_id: z.number().int().positive().nullable().optional(),
  manager_id: z.string().nullable().optional(),
  // null = follow the global customer_slot_choice setting.
  customer_slot_choice: z.boolean().nullable().optional(),
});
export type WarehouseCreateData = z.infer<typeof warehouseCreateSchema>;

// PATCH sends only what changed, so every field is optional.
export const warehouseUpdateSchema = warehouseCreateSchema.partial();
export type WarehouseUpdateData = z.infer<typeof warehouseUpdateSchema>;

export const assignWarehouseStaffSchema = z.object({
  user_id: z.string().min(1, "Select a staff member"),
});
export type AssignWarehouseStaffData = z.infer<
  typeof assignWarehouseStaffSchema
>;

export const courierCheckoutSchema = checkoutParcelSchema;
export type CourierCheckoutData = CheckoutParcelData;

export const courierDeliverSchema = deliverParcelSchema;
export type CourierDeliverData = DeliverParcelData;

export const courierFailSchema = failParcelSchema;
export type CourierFailData = FailParcelData;

export const courierReturnSchema = returnParcelSchema;
export type CourierReturnData = ReturnParcelData;
