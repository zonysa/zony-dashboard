"use client";

import type { ListStats } from "@/lib/schema/api.types";
import { useGetCities } from "@/lib/hooks/useCity";
import { useGetDistricts } from "@/lib/hooks/useDistrict";
import { useGetZones } from "@/lib/hooks/useZone";

export interface FilterOption {
  label: string;
  value: string;
}

// A city / zone / district as the lists return it
type Named = { id?: number; name: string };

interface Selection {
  // The applied filter values, in whatever form `valueBy` produces
  city?: string;
  zone?: string;
}

interface Options {
  // What an option's value is: the name (what the staff and PUDO lists filter
  // by) or the id (the zones list)
  valueBy?: "name" | "id";
  // Skip the lookups this page doesn't filter by
  zones?: boolean;
  districts?: boolean;
}

/**
 * Options for a list page's City → Zone → District filters. Each level is
 * scoped to the one above it once that's applied, and the lists are fetched
 * whole rather than the API's default first page.
 */
export function useLocationFilterOptions(
  selection: Selection = {},
  { valueBy = "name", zones = true, districts = true }: Options = {},
) {
  const valueOf = (item: Named) =>
    valueBy === "id" ? String(item.id) : item.name;
  const pick = <T extends Named>(
    list: T[] | undefined,
    value?: string,
  ) => (value ? list?.find((item) => valueOf(item) === value) : undefined);

  const { data: citiesRes } = useGetCities({ per_page: 200 });
  const city = pick(citiesRes?.cities, selection.city);

  const { data: zonesRes } = useGetZones(
    { cityId: city?.id, perPage: 500 },
    { enabled: zones },
  );
  const zone = pick(zonesRes?.zones, selection.zone);

  const { data: districtsRes } = useGetDistricts(
    city?.id,
    { per_page: 1000 },
    { enabled: districts },
  );
  // A chosen zone narrows the districts to the ones it covers
  const districtList = zone
    ? districtsRes?.districts.filter((d) => d.zone_id === zone.id)
    : districtsRes?.districts;

  const toOptions = (list?: Named[]): FilterOption[] =>
    (list ?? [])
      .filter((item) => item.id != null)
      .map((item) => ({ label: item.name, value: valueOf(item) }));

  return {
    cityOptions: toOptions(citiesRes?.cities),
    zoneOptions: toOptions(zonesRes?.zones),
    districtOptions: toOptions(districtList),
  };
}

/**
 * The next filter state for a list page whose table just applied
 * `applied` (the table sends every active filter at once, and `{}` on
 * Clear). Keeps the page's own keys (search, paging, the page's role), and
 * drops a zone/district picked under a city that's no longer selected.
 */
export function nextLocationFilters<T extends object>(
  prev: T,
  applied: Record<string, string>,
  keys: readonly string[],
): T {
  const next: Record<string, unknown> = { ...(prev as Record<string, unknown>) };
  for (const key of keys) next[key] = applied[key] || undefined;
  const prevCity = (prev as Record<string, unknown>).city;
  if (next.city !== prevCity) {
    if (keys.includes("zone") && next.zone === (prev as Record<string, unknown>).zone)
      next.zone = undefined;
    if (
      keys.includes("district") &&
      next.district === (prev as Record<string, unknown>).district
    )
      next.district = undefined;
  }
  return next as T;
}

/**
 * A Status filter's options: every status the list's stat cards counted
 * (all rows in the user's scope, not just the page shown), labelled.
 */
export function statusFilterOptions(
  stats: ListStats | undefined,
  label: (status: string) => string,
): FilterOption[] {
  return Object.keys(stats?.by_status ?? {})
    .sort()
    .map((status) => ({ value: status, label: label(status) }));
}
