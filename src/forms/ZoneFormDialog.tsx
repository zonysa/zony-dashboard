"use client";

import {
  Dispatch,
  SetStateAction,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  MapPin,
  Pentagon,
  Sparkles,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ZonePolygonPicker, type ZoneShape } from "@/components/map/zone";
import { DistrictChecklist } from "@/components/zone/DistrictChecklist";
import { CityCombobox } from "@/components/zone/CityCombobox";
import { useCreateZone, useGetZones, useUpdateZone } from "@/lib/hooks/useZone";
import { useGetCities } from "@/lib/hooks/useCity";
import { useGetDistricts } from "@/lib/hooks/useDistrict";
import { useDetectCity } from "@/lib/hooks/useDetectCity";
import { useTranslation } from "@/lib/hooks/useTranslation";
import {
  ZoneDetails,
  ZoneFormData,
  ZoneSchema,
} from "@/lib/schema/zones.schema";
import type { CityDetails } from "@/lib/schema/city.schema";
import {
  isValidPolygon,
  type GeoJSONPoint,
  type GeoJSONPolygon,
} from "@/lib/geo/geojson";
import { cn } from "@/lib/utils";

type ZoneFormDialogProps = {
  open: boolean;
  onOpenChange: Dispatch<SetStateAction<boolean>> | ((open: boolean) => void);
  // Edit this zone; without it the dialog creates a new one
  zone?: ZoneDetails;
};

// Two steps, so the map gets the whole dialog while drawing:
// 1. draw the area (the city is detected from it meanwhile)
// 2. name it, confirm the city, pick districts
type Step = "area" | "details";

// How the city field got its value: detected from the drawn area, or
// picked by hand (which a later redraw must not overwrite)
type CityMode = "auto" | "manual";
type DetectStatus = "idle" | "detecting" | "detected" | "failed";

const DETECT_DEBOUNCE_MS = 400;

function defaultsFor(zone?: ZoneDetails): ZoneFormData {
  return {
    name: zone?.name ?? "",
    city_id: zone?.city_id ?? 0,
    boundaries: zone?.boundaries ?? null,
    center: zone?.center ?? null,
    districts: [],
  };
}

export function ZoneFormDialog({
  open,
  onOpenChange,
  zone,
}: ZoneFormDialogProps) {
  const { t, isRTL } = useTranslation();
  const isEdit = !!zone;

  const form = useForm<ZoneFormData>({
    resolver: zodResolver(ZoneSchema),
    defaultValues: defaultsFor(zone),
    mode: "onChange",
  });
  const { control, setValue, getValues } = form;

  const [step, setStep] = useState<Step>("area");
  const [cityMode, setCityMode] = useState<CityMode>("auto");
  const [detectStatus, setDetectStatus] = useState<DetectStatus>("idle");
  const [detectedCity, setDetectedCity] = useState<CityDetails | null>(null);
  const cityModeRef = useRef<CityMode>("auto");
  cityModeRef.current = cityMode;

  // Start from the zone's saved values (or blank) each time it opens — but
  // not on a background refetch of the zone while it's open, which would
  // wipe what's being drawn
  const zoneRef = useRef(zone);
  zoneRef.current = zone;
  useEffect(() => {
    if (!open) return;
    form.reset(defaultsFor(zoneRef.current));
    setStep("area");
    setCityMode("auto");
    setDetectStatus("idle");
    setDetectedCity(null);
  }, [open, form]);

  const name = useWatch({ control, name: "name" });
  const cityId = useWatch({ control, name: "city_id" });
  const boundaries = useWatch({ control, name: "boundaries" });
  const hasArea = isValidPolygon(boundaries);

  const { data: cities } = useGetCities();
  // The whole city's list (a big city has ~200 districts), only once the
  // city is known
  const { data: districts, isLoading: districtsLoading } = useGetDistricts(
    cityId || undefined,
    { per_page: 1000 },
    { enabled: open && !isEdit && !!cityId },
  );
  const { data: zonesData } = useGetZones({ perPage: 200 }, { enabled: open });
  const { detect } = useDetectCity();

  const createZone = useCreateZone();
  const updateZone = useUpdateZone(zone ? String(zone.id) : "");
  const isPending = createZone.isPending || updateZone.isPending;

  // Every other zone, drawn faintly behind the one being drawn
  const referenceZones: ZoneShape[] = useMemo(
    () =>
      (zonesData?.zones ?? [])
        .filter((z) => z.id !== zone?.id && z.boundaries)
        .map((z) => ({ id: z.id, name: z.name, boundaries: z.boundaries })),
    [zonesData, zone?.id],
  );

  const selectedCity: Pick<CityDetails, "id" | "name"> | undefined =
    cities?.cities.find((c) => c.id === cityId) ??
    (zone && zone.city_id === cityId
      ? { id: zone.city_id, name: zone.city_name }
      : undefined);

  // Districts belong to a city, so a change of city drops the picked ones
  const applyCity = (id: number) => {
    if (getValues("city_id") !== id) {
      setValue("districts", []);
    }
    setValue("city_id", id, { shouldValidate: true, shouldDirty: true });
  };

  // ── City detection from the drawn area ────────────────────────────────
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestRef = useRef(0);

  useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    },
    [],
  );

  const detectCityFor = (center: GeoJSONPoint) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const request = ++requestRef.current;
    setDetectStatus("detecting");
    debounceRef.current = setTimeout(async () => {
      const [lng, lat] = center.coordinates;
      const city = await detect(lat, lng);
      // A newer drawing superseded this lookup
      if (request !== requestRef.current) return;
      setDetectedCity(city);
      setDetectStatus(city ? "detected" : "failed");
      if (city?.id != null && cityModeRef.current === "auto") {
        applyCity(city.id);
      }
    }, DETECT_DEBOUNCE_MS);
  };

  const handlePolygonChange = (
    polygon: GeoJSONPolygon | null,
    center: GeoJSONPoint | null,
  ) => {
    setValue("boundaries", polygon, {
      shouldValidate: true,
      shouldDirty: true,
    });
    setValue("center", center, { shouldDirty: true });
    if (center) {
      detectCityFor(center);
    } else {
      // Cleared: drop any lookup still in flight
      requestRef.current++;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      setDetectStatus("idle");
    }
  };

  // ── Submit ────────────────────────────────────────────────────────────
  async function onSubmit(data: ZoneFormData) {
    if (!data.boundaries) return;
    const trimmedName = data.name.trim();
    const center = data.center ?? undefined;
    try {
      if (isEdit) {
        await updateZone.mutateAsync({
          zone: {
            // The API checks name uniqueness against every zone, this one
            // included — only send the name when it actually changed
            ...(trimmedName !== zone.name ? { name: trimmedName } : {}),
            city_id: data.city_id,
            boundaries: data.boundaries,
            ...(center ? { center } : {}),
          },
        });
      } else {
        await createZone.mutateAsync({
          zone: {
            name: trimmedName,
            status: "active",
            city_id: data.city_id,
            boundaries: data.boundaries,
            center: center!,
          },
          districtIds: (data.districts ?? [])
            .map((d) => Number(d.value))
            .filter(Boolean),
        });
      }
      onOpenChange(false);
    } catch {
      // The mutation's onError already shows the error toast
    }
  }

  const { isValid, isDirty } = form.formState;
  const showCitySelect = cityMode === "manual" || detectStatus === "failed";
  const NextIcon = isRTL ? ArrowLeft : ArrowRight;
  const BackIcon = isRTL ? ArrowRight : ArrowLeft;

  // The detected city, as a one-line status shown under the map
  const cityStatus =
    detectStatus === "detecting" ? (
      <span className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t("zonePicker.detectingCity")}
      </span>
    ) : detectStatus === "failed" && !selectedCity ? (
      <span className="text-amber-600">{t("zonePicker.cityNotDetected")}</span>
    ) : selectedCity && hasArea ? (
      <span className="flex min-w-0 items-center gap-2">
        <MapPin className="h-4 w-4 shrink-0 text-primary" />
        <span className="truncate font-medium">{selectedCity.name}</span>
        {detectStatus === "detected" && cityMode === "auto" && (
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            <Sparkles className="h-3 w-3" />
            {t("zonePicker.autoDetected")}
          </span>
        )}
      </span>
    ) : (
      <span className="text-muted-foreground">
        {t("zonePicker.drawToContinue")}
      </span>
    );

  const steps: { id: Step; label: string }[] = [
    { id: "area", label: t("zonePicker.stepArea") },
    { id: "details", label: t("zonePicker.stepDetails") },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "max-h-[94vh] w-[96vw] overflow-y-auto transition-[max-width]",
          step === "area"
            ? "sm:max-w-6xl"
            : isEdit
              ? "sm:max-w-xl"
              : "sm:max-w-4xl",
        )}
      >
        <DialogHeader>
          <DialogTitle>
            {isEdit
              ? t("dialogs.editZone.title")
              : t("dialogs.createZone.title")}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? t("dialogs.editZone.description")
              : t("dialogs.createZone.description")}
          </DialogDescription>
          <ol className="flex items-center gap-2 pt-2 text-sm">
            {steps.map((s, i) => {
              const active = s.id === step;
              const done = s.id === "area" && step === "details";
              return (
                <li key={s.id} className="flex items-center gap-2">
                  {i > 0 && <span className="h-px w-6 bg-border" />}
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold",
                      active &&
                        "border-primary bg-primary text-primary-foreground",
                      done && "border-primary text-primary",
                      !active && !done && "text-muted-foreground",
                    )}
                  >
                    {i + 1}
                  </span>
                  <span
                    className={cn(
                      active ? "font-medium" : "text-muted-foreground",
                    )}
                  >
                    {s.label}
                  </span>
                </li>
              );
            })}
          </ol>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            {step === "area" ? (
              <>
                <ZonePolygonPicker
                  value={boundaries ?? null}
                  onChange={handlePolygonChange}
                  label={name}
                  referenceZones={referenceZones}
                  disabled={isPending}
                  className="h-[62vh] min-h-[360px]"
                />
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 text-sm">{cityStatus}</div>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => onOpenChange(false)}
                    >
                      {t("forms.actions.cancel")}
                    </Button>
                    <Button
                      type="button"
                      onClick={() => setStep("details")}
                      disabled={!hasArea}
                    >
                      {t("zonePicker.next")}
                      <NextIcon className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div
                  className={cn(
                    "grid gap-5",
                    !isEdit && "md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]",
                  )}
                >
                  <div className="flex flex-col gap-4">
                    {/* The drawn area, with a way back to change it */}
                    <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/40 px-3 py-2 text-sm">
                      <span className="flex items-center gap-2">
                        <Pentagon className="h-4 w-4 text-primary" />
                        {t("zonePicker.areaSummary")}:{" "}
                        {t("zonePicker.vertices", {
                          count: Math.max(
                            (boundaries?.coordinates[0]?.length ?? 1) - 1,
                            0,
                          ),
                        })}
                      </span>
                      <button
                        type="button"
                        className="text-xs font-medium text-primary hover:underline"
                        onClick={() => setStep("area")}
                        disabled={isPending}
                      >
                        {t("zonePicker.redraw")}
                      </button>
                    </div>

                    {/* Name */}
                    <FormField
                      control={control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel htmlFor="zone-name">
                            {t("forms.fields.zoneName")}
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              id="zone-name"
                              maxLength={30}
                              autoFocus
                              placeholder={t(
                                "forms.placeholders.enterZoneName",
                              )}
                              disabled={isPending}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* City: detected from the area, or picked by hand */}
                    <FormField
                      control={control}
                      name="city_id"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t("forms.fields.city")}</FormLabel>
                          {showCitySelect ? (
                            <>
                              <CityCombobox
                                cities={cities?.cities ?? []}
                                value={field.value || undefined}
                                onChange={(city) => {
                                  if (city.id == null) return;
                                  setCityMode("manual");
                                  applyCity(city.id);
                                }}
                                disabled={isPending}
                              />
                              {detectStatus === "failed" && (
                                <p className="text-xs text-amber-600">
                                  {t("zonePicker.cityNotDetected")}
                                </p>
                              )}
                              {detectedCity?.id != null &&
                                detectedCity.id !== field.value && (
                                  <button
                                    type="button"
                                    className="self-start text-xs font-medium text-primary hover:underline"
                                    onClick={() => {
                                      setCityMode("auto");
                                      applyCity(detectedCity.id!);
                                    }}
                                  >
                                    {t("zonePicker.useDetected")} (
                                    {detectedCity.name})
                                  </button>
                                )}
                            </>
                          ) : (
                            <div className="flex min-h-9 items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
                              {cityStatus}
                              <button
                                type="button"
                                className="shrink-0 text-xs font-medium text-primary hover:underline disabled:opacity-50"
                                onClick={() => setCityMode("manual")}
                                disabled={isPending}
                              >
                                {t("zonePicker.changeCity")}
                              </button>
                            </div>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {/* Districts: only when creating — an existing zone's districts
                    are managed on its Districts tab */}
                  {!isEdit && (
                    <FormField
                      control={control}
                      name="districts"
                      render={({ field }) => (
                        <FormItem className="flex min-h-0 flex-col">
                          <FormLabel>
                            {t("forms.fields.districts")}{" "}
                            <span className="font-normal text-muted-foreground">
                              ({t("zonePicker.optional")})
                            </span>
                          </FormLabel>
                          {cityId ? (
                            <DistrictChecklist
                              districts={districts?.districts ?? []}
                              isLoading={districtsLoading}
                              value={(field.value ?? []).map((d) =>
                                Number(d.value),
                              )}
                              onChange={(ids) => {
                                const names = new Map(
                                  (districts?.districts ?? []).map((d) => [
                                    d.id,
                                    d.name,
                                  ]),
                                );
                                field.onChange(
                                  ids.map((id) => ({
                                    value: String(id),
                                    label: names.get(id) ?? String(id),
                                  })),
                                );
                              }}
                              disabled={isPending}
                              className="h-[340px]"
                            />
                          ) : (
                            <p className="rounded-md border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">
                              {t("forms.placeholders.selectCityFirst")}
                            </p>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </div>

                <DialogFooter className="gap-2 pt-2 sm:justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep("area")}
                    disabled={isPending}
                  >
                    <BackIcon className="h-4 w-4" />
                    {t("zonePicker.back")}
                  </Button>
                  <Button
                    type="submit"
                    disabled={
                      isPending ||
                      !isValid ||
                      !isDirty ||
                      detectStatus === "detecting"
                    }
                  >
                    {isPending && <Spinner />}
                    {t("forms.actions.save")}
                  </Button>
                </DialogFooter>
              </>
            )}
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
