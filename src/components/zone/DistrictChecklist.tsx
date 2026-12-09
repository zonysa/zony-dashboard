"use client";

import { useMemo, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/hooks/useTranslation";
import type { DistrictDetails } from "@/lib/schema/district.schema";

const MAX_CHIPS = 8;

// Search that forgives the usual Arabic spelling variants (hamza forms,
// taa marbuta, alif maqsura, diacritics, tatweel) and letter case
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .trim();
}

interface DistrictChecklistProps {
  districts: DistrictDetails[];
  value: number[];
  onChange: (ids: number[]) => void;
  // The zone being edited: its own districts don't count as "taken"
  zoneId?: number;
  isLoading?: boolean;
  disabled?: boolean;
  className?: string;
}

// Pick a zone's districts from its city's full list: search, tick, and see
// at a glance which ones already belong to another zone
export function DistrictChecklist({
  districts,
  value,
  onChange,
  zoneId,
  isLoading = false,
  disabled = false,
  className,
}: DistrictChecklistProps) {
  const { t, currentLanguage } = useTranslation();
  const [query, setQuery] = useState("");
  const [onlySelected, setOnlySelected] = useState(false);

  const selected = useMemo(() => new Set(value), [value]);
  const isTaken = (d: DistrictDetails) =>
    d.zone_id != null && d.zone_id !== zoneId;

  // Free districts first, then alphabetical
  const sorted = useMemo(
    () =>
      [...districts]
        .filter((d) => d.id != null)
        .sort(
          (a, b) =>
            Number(isTaken(a)) - Number(isTaken(b)) ||
            a.name.localeCompare(b.name, currentLanguage),
        ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [districts, zoneId, currentLanguage],
  );

  // With nothing selected the filter would show an empty list — it lapses
  const filterSelected = onlySelected && value.length > 0;

  const visible = useMemo(() => {
    const q = normalize(query);
    return sorted.filter(
      (d) =>
        (!q || normalize(d.name).includes(q)) &&
        (!filterSelected || selected.has(d.id!)),
    );
  }, [sorted, query, filterSelected, selected]);

  // Chips help with a handful of picks; past that the count says enough
  const showChips = value.length > 0 && value.length <= MAX_CHIPS;

  const byId = useMemo(
    () => new Map(sorted.map((d) => [d.id!, d])),
    [sorted],
  );

  const toggle = (id: number, on: boolean) =>
    onChange(on ? [...value, id] : value.filter((v) => v !== id));

  // "Select all" leaves districts that belong to another zone alone, so a
  // bulk tick never moves them by accident
  const selectAllFree = () => {
    const ids = new Set(value);
    visible.forEach((d) => !isTaken(d) && ids.add(d.id!));
    onChange([...ids]);
  };

  return (
    <div className={cn("flex min-h-0 flex-col rounded-md border", className)}>
      <div className="flex flex-col gap-2 border-b p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            placeholder={t("zonePicker.searchDistricts")}
            className="h-8 ps-8"
            disabled={disabled || isLoading}
          />
        </div>
        <div className="flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            className={cn(
              "rounded-full border px-2 py-0.5 transition-colors disabled:opacity-60",
              filterSelected
                ? "border-primary bg-primary/10 text-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
            onClick={() => setOnlySelected(!filterSelected)}
            disabled={value.length === 0}
            aria-pressed={filterSelected}
            title={t("zonePicker.showSelectedOnly")}
          >
            {t("zonePicker.districtsSelected", {
              selected: value.length,
              total: sorted.length,
            })}
          </button>
          <span className="flex gap-3">
            <button
              type="button"
              className="font-medium text-primary hover:underline disabled:opacity-50"
              onClick={selectAllFree}
              disabled={disabled || visible.length === 0}
            >
              {t("zonePicker.selectAllFree")}
            </button>
            <button
              type="button"
              className="font-medium text-muted-foreground hover:text-foreground hover:underline disabled:opacity-50"
              onClick={() => onChange([])}
              disabled={disabled || value.length === 0}
            >
              {t("zonePicker.clear")}
            </button>
          </span>
        </div>
        {showChips && (
          <div className="flex flex-wrap gap-1">
            {value.map((id) => (
              <span
                key={id}
                className="flex items-center gap-1 rounded-full bg-primary/10 py-0.5 ps-2 pe-1 text-xs text-primary"
              >
                {byId.get(id)?.name ?? id}
                <button
                  type="button"
                  onClick={() => toggle(id, false)}
                  disabled={disabled}
                  className="rounded-full p-0.5 hover:bg-primary/20"
                  aria-label={t("zonePicker.clear")}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-1">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
          </div>
        ) : visible.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {t("forms.placeholders.noDistrictsFound")}
          </p>
        ) : (
          <ul>
            {visible.map((d) => {
              const id = d.id!;
              const checked = selected.has(id);
              return (
                <li key={id}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-center gap-2.5 rounded px-2 py-1.5 text-sm hover:bg-accent",
                      checked && "bg-primary/5",
                      disabled && "cursor-not-allowed opacity-60",
                    )}
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(v) => toggle(id, v === true)}
                      disabled={disabled}
                    />
                    <span className="min-w-0 flex-1 truncate">{d.name}</span>
                    {isTaken(d) && (
                      <span
                        className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-800"
                        title={t("zonePicker.districtMoves")}
                      >
                        {d.zone_name ?? `#${d.zone_id}`}
                      </span>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
