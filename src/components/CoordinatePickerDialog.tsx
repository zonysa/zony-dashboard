"use client";

import React, { useState, useCallback, useEffect, useRef } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMapEvents,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed, Loader2, MapPin, Search, Store } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/lib/hooks/useTranslation";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { useGetBranches } from "@/lib/hooks/useBranch";
import { Branch } from "@/lib/schema/branch.schema";
import { cn } from "@/lib/utils";

// Fix for default marker icon in react-leaflet
interface IconDefaultPrototype extends L.Icon.Default {
  _getIconUrl?: string;
}
delete (L.Icon.Default.prototype as IconDefaultPrototype)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

const purpleMarkerIcon = L.divIcon({
  html: `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 24 24" fill="#49159B" stroke="#ffffff" stroke-width="1"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/><circle cx="12" cy="9" r="2.8" fill="#ffffff"/></svg>`,
  className: "",
  iconSize: [30, 30],
  iconAnchor: [15, 30],
  popupAnchor: [0, -28],
});

// PUDOs get a round shop badge (lucide "store" glyph) with a small pointer,
// so pickup points read differently from the plain location pin. The one
// currently picked is bigger and filled with the brand purple.
const STORE_GLYPH =
  '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/>';

const makePudoIcon = (
  size: number,
  { bg, accent, glyphColor }: { bg: string; accent: string; glyphColor: string }
) => {
  const pointer = Math.round(size / 4);
  const glyph = Math.round(size * 0.55);
  return L.divIcon({
    html: `<div style="position:relative;width:${size}px;height:${size + pointer}px">
      <div style="position:relative;z-index:1;width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:2.5px solid ${accent};box-shadow:0 2px 8px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;box-sizing:border-box">
        <svg xmlns="http://www.w3.org/2000/svg" width="${glyph}" height="${glyph}" viewBox="0 0 24 24" fill="none" stroke="${glyphColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${STORE_GLYPH}</svg>
      </div>
      <div style="position:absolute;left:50%;bottom:0;transform:translateX(-50%);width:0;height:0;border-left:${pointer / 1.4}px solid transparent;border-right:${pointer / 1.4}px solid transparent;border-top:${pointer + 2}px solid ${accent}"></div>
    </div>`,
    className: "",
    iconSize: [size, size + pointer],
    iconAnchor: [size / 2, size + pointer],
    popupAnchor: [0, -(size + pointer) + 2],
  });
};

// Unselected: white badge with a purple shop glyph; selected: bigger, filled
const pudoIcon = makePudoIcon(42, {
  bg: "#ffffff",
  accent: "#49159B",
  glyphColor: "#49159B",
});
const selectedPudoIcon = makePudoIcon(52, {
  bg: "#49159B",
  accent: "#ffffff",
  glyphColor: "#ffffff",
});

interface CoordinatePickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** `meta.label` is a human-readable name for the pick when the dialog
   *  knows one (a PUDO's name/address or a search result); undefined for a
   *  raw map click or geolocation, which the caller can reverse-geocode.
   *  `meta.cityId`/`cityName` are set when a PUDO was picked. */
  onCoordinatesSelect: (
    lat: number,
    lng: number,
    pudoId?: number,
    meta?: CoordinatePickMeta
  ) => void;
  initialCoordinates?: { lat: number; lng: number };
  /** Show existing PUDO pickup points as markers on the map */
  showPudos?: boolean;
  /** PUDO already picked, highlighted again when the dialog reopens */
  initialPudoId?: number;
}

export interface CoordinatePickMeta {
  label?: string;
  /** The picked PUDO's street address */
  address?: string;
  cityId?: number;
  cityName?: string;
}

const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

const toMinutes = (hhmm?: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

type PudoOpenState =
  | { kind: "open"; until: string }
  | { kind: "closed"; opensAt?: string }
  | { kind: "closedToday" };

// Today's open/closed state from a PUDO's weekly hours, in the browser's
// local time. Handles overnight shifts (to < from). Null when the hours are
// missing or unparseable, so the row just omits the line.
const getPudoOpenState = (
  hours: Branch["oprating_hours"] | undefined,
  now: Date
): PudoOpenState | null => {
  const today = hours?.[WEEKDAYS[now.getDay()]];
  if (!today) return null;
  if (!today.enabled) return { kind: "closedToday" };
  const from = toMinutes(today.from);
  const to = toMinutes(today.to);
  if (from == null || to == null) return null;
  const cur = now.getHours() * 60 + now.getMinutes();
  const open = from <= to ? cur >= from && cur < to : cur >= from || cur < to;
  if (open) return { kind: "open", until: today.to };
  return { kind: "closed", opensAt: cur < from ? today.from : undefined };
};

interface SearchResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

interface LocationMarkerProps {
  position: { lat: number; lng: number } | null;
  setPosition: (position: { lat: number; lng: number }) => void;
}

const LocationMarker: React.FC<LocationMarkerProps> = ({
  position,
  setPosition,
}) => {
  useMapEvents({
    click(e) {
      setPosition({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });

  return position === null ? null : (
    <Marker position={position} icon={purpleMarkerIcon} />
  );
};

// Flies the map to a target set by search, PUDO selection, or geolocation.
// When the target is a PUDO, its popup is opened once the map arrives
// (opening it mid-flight would make Leaflet auto-pan and fight the fly).
const FlyTo: React.FC<{
  target: { lat: number; lng: number; id: number; pudoId?: number } | null;
  markersRef: React.RefObject<Map<number, L.Marker>>;
}> = ({ target, markersRef }) => {
  const map = useMap();

  useEffect(() => {
    if (!target) return;
    map.closePopup();
    const openPopup = () => {
      if (target.pudoId != null) {
        markersRef.current?.get(target.pudoId)?.openPopup();
      }
    };
    map.once("moveend", openPopup);
    map.flyTo([target.lat, target.lng], 15);
    return () => {
      map.off("moveend", openPopup);
    };
  }, [target, map, markersRef]);

  return null;
};

export const CoordinatePickerDialog: React.FC<CoordinatePickerDialogProps> = ({
  open,
  onOpenChange,
  onCoordinatesSelect,
  initialCoordinates,
  showPudos = false,
  initialPudoId,
}) => {
  const { t, currentLanguage } = useTranslation();
  // Default to Baghdad, Iraq coordinates
  const defaultCenter = { lat: 24.7136, lng: 46.6753 };
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(
    initialCoordinates || null
  );
  // Set only when the current `position` came from picking a PUDO in the
  // sidebar; any manual pin drop, search result, or geolocation pick clears
  // it, since those no longer point at that PUDO's exact location.
  const [selectedPudoId, setSelectedPudoId] = useState<number | null>(null);
  // Readable name for the current `position` when known (search result),
  // cleared by manual pin drops / geolocation
  const [placeLabel, setPlaceLabel] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  // Bump `id` so re-selecting the same place still triggers a fly
  const [flyTarget, setFlyTarget] = useState<{
    lat: number;
    lng: number;
    id: number;
    pudoId?: number;
  } | null>(null);
  const flyIdRef = useRef(0);
  // Leaflet marker instances by PUDO id, so the selected one's popup can be
  // opened from the sidebar
  const pudoMarkersRef = useRef<Map<number, L.Marker>>(new Map());
  const pudoItemsRef = useRef<Map<number, HTMLButtonElement>>(new Map());
  const debouncedQuery = useDebounce(searchQuery.trim());

  const { data: branchesData } = useGetBranches(
    { limit: 100 },
    open && showPudos
  );
  // Fixed per dialog open — good enough for an open/closed hint
  const [now, setNow] = useState(() => new Date());
  // Each time the dialog opens, start from what the form currently holds —
  // the pick may have been cleared or changed since it last closed
  useEffect(() => {
    if (!open) return;
    setNow(new Date());
    setPosition(initialCoordinates ?? null);
    setSelectedPudoId(initialCoordinates ? (initialPudoId ?? null) : null);
    setPlaceLabel(null);
    // Only on open: initialCoordinates is a fresh object every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const renderOpenState = (pudo: Branch) => {
    const state = getPudoOpenState(pudo.oprating_hours, now);
    if (!state) return null;
    const isOpen = state.kind === "open";
    const text =
      state.kind === "open"
        ? `${t("dialogs.coordinatePicker.openNow")} · ${t("dialogs.coordinatePicker.until", { time: state.until })}`
        : state.kind === "closed"
          ? state.opensAt
            ? `${t("dialogs.coordinatePicker.closedNow")} · ${t("dialogs.coordinatePicker.opensAt", { time: state.opensAt })}`
            : t("dialogs.coordinatePicker.closedNow")
          : t("dialogs.coordinatePicker.closedToday");
    return (
      <span
        className={cn(
          "flex items-center gap-1.5 text-xs",
          isOpen ? "text-emerald-600" : "text-muted-foreground"
        )}
      >
        <span
          className={cn(
            "h-1.5 w-1.5 shrink-0 rounded-full",
            isOpen ? "bg-emerald-500" : "bg-muted-foreground/50"
          )}
        />
        {text}
      </span>
    );
  };

  const pudos = (branchesData?.pudos || []).filter(
    (pudo: Branch) =>
      pudo.coordinates?.latitude != null && pudo.coordinates?.longitude != null
  );

  // Geocode the debounced query via OpenStreetMap Nominatim
  useEffect(() => {
    if (!debouncedQuery) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);

    fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=6&accept-language=${currentLanguage}&q=${encodeURIComponent(debouncedQuery)}`,
      { signal: controller.signal }
    )
      .then((res) => (res.ok ? res.json() : []))
      .then((results: SearchResult[]) => {
        setSearchResults(results);
        setIsSearching(false);
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setSearchResults([]);
          setIsSearching(false);
        }
      });

    return () => controller.abort();
  }, [debouncedQuery, currentLanguage]);

  const flyAndSelect = useCallback((lat: number, lng: number, pudoId?: number, label?: string) => {
    setPosition({ lat, lng });
    setSelectedPudoId(pudoId ?? null);
    setPlaceLabel(label ?? null);
    flyIdRef.current += 1;
    setFlyTarget({ lat, lng, id: flyIdRef.current, pudoId });
  }, []);

  const handleResultClick = useCallback(
    (result: SearchResult) => {
      flyAndSelect(
        parseFloat(result.lat),
        parseFloat(result.lon),
        undefined,
        result.display_name
      );
    },
    [flyAndSelect]
  );

  const handlePudoClick = useCallback(
    (pudo: Branch) => {
      flyAndSelect(pudo.coordinates.latitude, pudo.coordinates.longitude, pudo.id);
    },
    [flyAndSelect]
  );

  // Picking a PUDO straight from its map marker: select it and bring its
  // sidebar row into view (Leaflet opens the popup itself on click)
  const handlePudoMarkerClick = useCallback((pudo: Branch) => {
    setPosition({
      lat: pudo.coordinates.latitude,
      lng: pudo.coordinates.longitude,
    });
    setSelectedPudoId(pudo.id);
    setPlaceLabel(null);
    pudoItemsRef.current
      .get(pudo.id)
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);

  const handleManualPosition = useCallback(
    (pos: { lat: number; lng: number }) => {
      setPosition(pos);
      setSelectedPudoId(null);
      setPlaceLabel(null);
    },
    []
  );

  const handleCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      toast.error(t("dialogs.coordinatePicker.locationError"));
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        flyAndSelect(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setIsLocating(false);
        toast.error(t("dialogs.coordinatePicker.locationError"));
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [flyAndSelect, t]);

  const handleSubmit = useCallback(() => {
    if (position) {
      const pudo =
        selectedPudoId != null
          ? pudos.find((p: Branch) => p.id === selectedPudoId)
          : undefined;
      const label = pudo
        ? [pudo.name, pudo.address].filter(Boolean).join(" — ")
        : placeLabel ?? undefined;
      onCoordinatesSelect(
        position.lat,
        position.lng,
        selectedPudoId ?? undefined,
        {
          label,
          address: pudo?.address,
          cityId: pudo?.city_id,
          cityName: pudo?.city_name,
        }
      );
      onOpenChange(false);
    }
  }, [position, selectedPudoId, placeLabel, pudos, onCoordinatesSelect, onOpenChange]);

  const handleCancel = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[min(960px,calc(100%-2rem))] max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle>{t("dialogs.coordinatePicker.title")}</DialogTitle>
          <DialogDescription>
            {t("dialogs.coordinatePicker.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] gap-4">
          {/* Sidebar: search + pickup points + manual input */}
          <div className="flex flex-col gap-3 md:h-[460px]">
            <div className="relative">
              <Search className="absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
              <Input
                className="ps-8"
                placeholder={t("dialogs.coordinatePicker.searchPlaceholder")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {isSearching && (
                <Loader2 className="absolute end-2.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
              )}
            </div>

            <div className="flex-1 min-h-[120px] overflow-y-auto rounded-md border">
              {debouncedQuery && (
                <div className="border-b">
                  <div className="px-3 py-2 text-xs font-medium text-muted-foreground">
                    {t("dialogs.coordinatePicker.searchResults")}
                  </div>
                  {searchResults.length === 0 && !isSearching ? (
                    <div className="px-3 pb-3 text-sm text-muted-foreground">
                      {t("dialogs.coordinatePicker.noResults")}
                    </div>
                  ) : (
                    searchResults.map((result) => (
                      <button
                        key={result.place_id}
                        type="button"
                        className="flex w-full items-start gap-2 px-3 py-2 text-start text-sm hover:bg-accent"
                        onClick={() => handleResultClick(result)}
                      >
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <span className="line-clamp-2">
                          {result.display_name}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}

              {showPudos && pudos.length > 0 && (
                <div>
                  <div className="px-3 py-2 text-xs font-medium text-muted-foreground">
                    {t("dialogs.coordinatePicker.pickupPoints")}
                  </div>
                  <div className="border-t border-foreground/15">
                  {pudos.map((pudo: Branch) => {
                    const isSelected = selectedPudoId === pudo.id;
                    return (
                    <button
                      key={pudo.id}
                      ref={(el) => {
                        if (el) pudoItemsRef.current.set(pudo.id, el);
                        else pudoItemsRef.current.delete(pudo.id);
                      }}
                      type="button"
                      aria-pressed={isSelected}
                      className={cn(
                        "flex w-full items-start gap-3 border-b border-s-2 border-b-foreground/15 border-s-transparent px-3 last:border-b-0 py-2.5 text-start text-sm transition-colors hover:bg-accent",
                        isSelected &&
                          "border-s-primary bg-primary/10 hover:bg-primary/15"
                      )}
                      onClick={() => handlePudoClick(pudo)}
                    >
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
                          isSelected
                            ? "bg-primary text-primary-foreground"
                            : "bg-primary/10 text-primary"
                        )}
                      >
                        <Store className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1 space-y-0.5">
                        <span className="block truncate font-medium">{pudo.name}</span>
                        <span className="block text-xs text-muted-foreground line-clamp-1">
                          {pudo.address}
                        </span>
                        {renderOpenState(pudo)}
                      </span>
                    </button>
                    );
                  })}
                  </div>
                </div>
              )}
            </div>

            {position && (
              <div className="text-xs text-muted-foreground">
                {t("dialogs.coordinatePicker.selected")}:{" "}
                {position.lat.toFixed(6)}, {position.lng.toFixed(6)}
              </div>
            )}
          </div>

          {/* Map */}
          <div className="relative h-[320px] md:h-[460px] w-full rounded-md border overflow-hidden">
            <MapContainer
              center={position || defaultCenter}
              zoom={13}
              style={{ height: "100%", width: "100%" }}
              scrollWheelZoom={true}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <LocationMarker
                // The selected PUDO's own (highlighted) marker already shows
                // the pick; a second pin on top would hide it and its popup
                position={selectedPudoId != null ? null : position}
                setPosition={handleManualPosition}
              />
              <FlyTo target={flyTarget} markersRef={pudoMarkersRef} />
              {showPudos &&
                pudos.map((pudo: Branch) => (
                  <Marker
                    key={pudo.id}
                    position={[
                      pudo.coordinates.latitude,
                      pudo.coordinates.longitude,
                    ]}
                    icon={
                      selectedPudoId === pudo.id
                        ? selectedPudoIcon
                        : pudoIcon
                    }
                    zIndexOffset={selectedPudoId === pudo.id ? 1000 : 0}
                    ref={(marker) => {
                      if (marker) pudoMarkersRef.current.set(pudo.id, marker);
                      else pudoMarkersRef.current.delete(pudo.id);
                    }}
                    eventHandlers={{ click: () => handlePudoMarkerClick(pudo) }}
                  >
                    <Popup maxWidth={320} minWidth={220}>
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-sm font-semibold leading-snug text-foreground">
                          <Store className="h-3.5 w-3.5 shrink-0 text-primary" />
                          {pudo.name}
                        </div>
                        <div className="text-xs leading-snug text-muted-foreground">
                          {pudo.address}
                        </div>
                        {(pudo.district_name || pudo.city_name) && (
                          <div className="text-xs leading-snug text-muted-foreground">
                            {[pudo.district_name, pudo.city_name]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        )}
                        {renderOpenState(pudo)}
                      </div>
                    </Popup>
                  </Marker>
                ))}
            </MapContainer>

            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="absolute bottom-3 end-3 z-[1000] shadow-md"
              title={t("dialogs.coordinatePicker.useCurrentLocation")}
              onClick={handleCurrentLocation}
              disabled={isLocating}
            >
              {isLocating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LocateFixed className="h-4 w-4 text-primary" />
              )}
            </Button>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={handleCancel}>
            {t("forms.actions.cancel")}
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={!position}>
            {t("dialogs.coordinatePicker.confirmLocation")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
