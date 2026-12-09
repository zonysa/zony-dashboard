"use client";

import React, { useState } from "react";
import { MapPin, X } from "lucide-react";
import dynamic from "next/dynamic";
import { UseFormReturn, useWatch } from "react-hook-form";
import type { CoordinatePickMeta } from "@/components/CoordinatePickerDialog";

const CoordinatePickerDialog = dynamic(
  () =>
    import("@/components/CoordinatePickerDialog").then(
      (mod) => mod.CoordinatePickerDialog,
    ),
  { ssr: false },
);

import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useGetCities } from "@/lib/hooks/useCity";
import { useGetZones } from "@/lib/hooks/useZone";
import {
  useGeocodeCoordinates,
  useResolveShortAddress,
} from "@/lib/hooks/useNationalAddress";
import { useReverseGeocodeOsm } from "@/lib/hooks/useOsmGeocode";
import { CityDetails } from "@/lib/schema/city.schema";
import { ZoneDetails } from "@/lib/schema/zones.schema";
import { ResolvedNationalAddress } from "@/lib/schema/nationalAddress.schema";
import { useTranslation } from "@/lib/hooks/useTranslation";
import { CreateParcelFormData } from "@/lib/schema/parcel.schema";
import { cn } from "@/lib/utils";
import { findCity as findCityByName, osmCityCandidates } from "@/lib/geo/matchCity";

interface PartySectionProps {
  form: UseFormReturn<CreateParcelFormData>;
  prefix: "sender" | "receiver";
  /** Customers don't manage operational zones, so hide the field for them. */
  hideZone?: boolean;
}

export const PartySection: React.FC<PartySectionProps> = ({
  form,
  prefix,
  hideZone = false,
}) => {
  const { t, isRTL } = useTranslation();
  const {
    control,
    setValue,
    formState: { errors },
  } = form;

  const [selectedCityId, setSelectedCityId] = useState<number | null>(null);
  const [showCoordinatePicker, setShowCoordinatePicker] = useState(false);
  // What the map button shows for the picked point: the PUDO / search
  // result name, or the reverse-geocoded address — never raw coordinates
  const [pickedPlaceLabel, setPickedPlaceLabel] = useState<string | null>(
    null,
  );
  const [nationalAddressError, setNationalAddressError] = useState<
    string | null
  >(null);

  const { data: cities } = useGetCities();
  const { data: zones } = useGetZones({ cityId: selectedCityId ?? undefined });
  const resolveShortAddress = useResolveShortAddress();
  const geocodeCoordinates = useGeocodeCoordinates();
  const reverseGeocodeOsm = useReverseGeocodeOsm();

  const latitude = useWatch({ control, name: `${prefix}.location.latitude` });
  const longitude = useWatch({
    control,
    name: `${prefix}.location.longitude`,
  });
  const shortAddress = useWatch({
    control,
    name: `${prefix}.location.short_address`,
  });

  const findCity = (name?: string | null) =>
    findCityByName(cities?.cities, name);

  // Selects a city in the form; a change of city resets the zone, since
  // zones are scoped to their city
  const selectCity = (city: CityDetails) => {
    if (form.getValues(`${prefix}.location.city`) !== city.name) {
      setValue(`${prefix}.location.zone`, "");
    }
    setValue(`${prefix}.location.city`, city.name, { shouldValidate: true });
    if (city.id != null) setSelectedCityId(city.id);
  };

  // Fills in whatever the National Address API resolved — never clobbers
  // fields the resolution didn't return (e.g. it keeps zone untouched,
  // since gov "district" doesn't map to our operational zones).
  const applyResolvedAddress = (
    resolved: ResolvedNationalAddress,
    {
      keepCoordinates = false,
      keepCity = false,
    }: { keepCoordinates?: boolean; keepCity?: boolean } = {},
  ): { cityMatched: boolean } => {
    let cityMatched = false;
    if (resolved.short_address) {
      setValue(`${prefix}.location.short_address`, resolved.short_address, {
        shouldValidate: true,
      });
    }
    if (resolved.address) {
      setValue(`${prefix}.location.address`, resolved.address, {
        shouldValidate: true,
      });
    }
    if (resolved.city && !keepCity) {
      const matchedCity = findCity(resolved.city);
      if (matchedCity) {
        selectCity(matchedCity);
        cityMatched = true;
      }
    }
    if (resolved.district) {
      setValue(`${prefix}.location.district`, resolved.district);
    }
    if (resolved.postal_code) {
      setValue(`${prefix}.location.postal_code`, resolved.postal_code);
    }
    if (resolved.building_number) {
      setValue(`${prefix}.location.building_number`, resolved.building_number);
    }
    if (resolved.additional_number) {
      setValue(
        `${prefix}.location.additional_number`,
        resolved.additional_number,
      );
    }
    if (
      !keepCoordinates &&
      resolved.latitude != null &&
      resolved.longitude != null
    ) {
      setValue(`${prefix}.location.latitude`, resolved.latitude, {
        shouldValidate: true,
      });
      setValue(`${prefix}.location.longitude`, resolved.longitude, {
        shouldValidate: true,
      });
    }
    return { cityMatched };
  };

  const handleShortAddressBlur = () => {
    const value = shortAddress?.trim().toUpperCase();
    if (!value || value.length !== 8) {
      setNationalAddressError(null);
      return;
    }

    resolveShortAddress.mutate(
      { shortAddress: value },
      {
        onSuccess: (res) => {
          setNationalAddressError(null);
          applyResolvedAddress(res.address);
        },
        onError: () => {
          setNationalAddressError(t("forms.errors.nationalAddressNotFound"));
        },
      },
    );
  };

  const handleCoordinatesSelect = (
    lat: number,
    lng: number,
    pudoId?: number,
    meta?: CoordinatePickMeta,
  ) => {
    const label = meta?.label;
    setPickedPlaceLabel(label ?? null);
    // A picked PUDO already knows its city — use it directly
    const pudoCity =
      cities?.cities.find((c: CityDetails) => c.id === meta?.cityId) ??
      findCity(meta?.cityName);
    if (pudoCity) selectCity(pudoCity);
    // A picked PUDO is where the parcel goes — use its address unless one
    // was already typed in
    if (
      meta?.address &&
      !String(form.getValues(`${prefix}.location.address`) ?? "").trim()
    ) {
      setValue(`${prefix}.location.address`, meta.address, {
        shouldValidate: true,
      });
    }
    setValue(`${prefix}.location.latitude`, lat, { shouldValidate: true });
    setValue(`${prefix}.location.longitude`, lng, { shouldValidate: true });
    // pudo_id is a single top-level field representing the receiver's
    // pickup point — only the receiver's picker can set it. Picking a
    // plain (non-PUDO) location for the receiver clears it back out.
    if (prefix === "receiver") {
      setValue("pudo_id", pudoId, { shouldValidate: true });
    }
    setShowCoordinatePicker(false);

    // Map-pin fallback: reverse-geocode the picked point into a National
    // Address. If it can't be resolved, OpenStreetMap fills in the city and
    // the button label instead.
    const needsCity = !pudoCity;
    geocodeCoordinates.mutate(
      { lat, long: lng },
      {
        onSuccess: (res) => {
          setNationalAddressError(null);
          // A picked PUDO's coordinates are the shop's own — don't let the
          // National Address snap them elsewhere
          const { cityMatched } = applyResolvedAddress(res.address, {
            keepCoordinates: pudoId != null,
            keepCity: !needsCity,
          });
          const resolvedLabel = [res.address.address, res.address.city]
            .filter(Boolean)
            .join("، ");
          if (!label && resolvedLabel) setPickedPlaceLabel(resolvedLabel);
          if (needsCity && !cityMatched) {
            fillFromOsm(lat, lng, { setLabel: !label && !resolvedLabel });
          }
        },
        onError: () => {
          if (needsCity || !label) {
            fillFromOsm(lat, lng, { setLabel: !label, setCity: needsCity });
          }
        },
      },
    );
  };

  // OpenStreetMap fallback: match the city (trying the city/town/state names
  // in English and Arabic) and, if asked, label the button with the street
  const fillFromOsm = (
    lat: number,
    lng: number,
    { setLabel = false, setCity = true }: { setLabel?: boolean; setCity?: boolean },
  ) => {
    reverseGeocodeOsm.mutate(
      { lat, lng },
      {
        onSuccess: ({ en, ar }) => {
          if (setCity) {
            const city = osmCityCandidates(en, ar).map(findCity).find(Boolean);
            if (city) selectCity(city);
          }
          if (setLabel) {
            const r = isRTL ? (ar ?? en) : (en ?? ar);
            const a = r?.address;
            const parts = [
              a?.road,
              a?.neighbourhood ?? a?.suburb,
              a?.city ?? a?.town ?? a?.village,
            ].filter(Boolean);
            const text = parts.length
              ? parts.join(isRTL ? "، " : ", ")
              : r?.display_name?.split(",").slice(0, 3).join(",");
            if (text) setPickedPlaceLabel(text);
          }
        },
      },
    );
  };

  // Clears only the map pick (and the receiver's PUDO); the typed address
  // and city stay as they are
  const handleClearCoordinates = () => {
    setValue(`${prefix}.location.latitude`, undefined as unknown as number, {
      shouldDirty: true,
    });
    setValue(`${prefix}.location.longitude`, undefined as unknown as number, {
      shouldDirty: true,
    });
    if (prefix === "receiver") {
      setValue("pudo_id", undefined, { shouldDirty: true });
    }
    setPickedPlaceLabel(null);
  };

  const hasCoordinates = latitude != null && longitude != null;
  const mapButtonLabel = pickedPlaceLabel
    ? pickedPlaceLabel
    : geocodeCoordinates.isPending
      ? t("forms.actions.findingAddress")
      : reverseGeocodeOsm.isPending
        ? t("forms.actions.findingAddress")
      : hasCoordinates
        ? t("forms.fields.locationSelected")
        : t("forms.actions.pickFromMap");

  const coordinatesRequiredError =
    errors[prefix]?.location?.latitude || errors[prefix]?.location?.longitude;

  return (
    <div className="space-y-4">
      <FormField
        control={control}
        name={`${prefix}.location.short_address`}
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              {t("forms.fields.nationalAddress")} {t("forms.fields.optional")}
            </FormLabel>
            <div className="flex gap-2">
              <FormControl className="flex-1">
                <Input
                  {...field}
                  maxLength={8}
                  onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                  onBlur={() => {
                    field.onBlur();
                    handleShortAddressBlur();
                  }}
                  placeholder={t("forms.placeholders.enterNationalAddressCode")}
                  aria-invalid={!!nationalAddressError}
                />
              </FormControl>
              <Button
                type="button"
                variant="outline"
                disabled={resolveShortAddress.isPending}
                onClick={handleShortAddressBlur}
              >
                {resolveShortAddress.isPending
                  ? t("forms.actions.verifying")
                  : t("forms.actions.verify")}
              </Button>
            </div>
            {nationalAddressError ? (
              <p className="text-sm text-destructive">
                {nationalAddressError}
              </p>
            ) : (
              <FormMessage />
            )}
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name={`${prefix}.location.address`}
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              {t("forms.fields.address")} <span className="text-destructive">*</span>
            </FormLabel>
            <p className="text-xs text-muted-foreground">
              {t("forms.descriptions.addressDescription")}
            </p>
            <FormControl>
              <Input
                {...field}
                placeholder={t("forms.placeholders.enterAddress")}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField
          control={control}
          name={`${prefix}.location.city`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t("forms.fields.city")} <span className="text-destructive">*</span>
              </FormLabel>
              <Select
                onValueChange={(value) => {
                  const city = cities?.cities.find(
                    (c: CityDetails) => String(c.id) === value,
                  );
                  setSelectedCityId(Number(value));
                  field.onChange(city?.name ?? value);
                  setValue(`${prefix}.location.zone`, "");
                }}
                value={
                  cities?.cities.find(
                    (c: CityDetails) => c.name === field.value,
                  )?.id !== undefined
                    ? String(
                        cities?.cities.find(
                          (c: CityDetails) => c.name === field.value,
                        )?.id,
                      )
                    : undefined
                }
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue
                      placeholder={t("forms.placeholders.selectCity")}
                    />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {cities?.cities.map((city: CityDetails) => (
                    <SelectItem key={city.id} value={String(city.id)}>
                      {city.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        {!hideZone && (
        <FormField
          control={control}
          name={`${prefix}.location.zone`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t("forms.fields.zone")} {t("forms.fields.optional")}
              </FormLabel>
              <Select
                onValueChange={(value) => {
                  const zone = zones?.zones?.find(
                    (z: ZoneDetails) => String(z.id) === value,
                  );
                  field.onChange(zone?.name ?? value);
                }}
                value={
                  zones?.zones?.find((z: ZoneDetails) => z.name === field.value)
                    ?.id !== undefined
                    ? String(
                        zones?.zones?.find(
                          (z: ZoneDetails) => z.name === field.value,
                        )?.id,
                      )
                    : undefined
                }
                disabled={!selectedCityId}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue
                      placeholder={t("forms.placeholders.selectZone")}
                    />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {zones?.zones?.map((zone: ZoneDetails) => (
                    <SelectItem key={zone.id} value={String(zone.id)}>
                      {zone.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        )}
      </div>

      <FormItem>
        <FormLabel>
          {t("forms.fields.chooseFromMap")} <span className="text-destructive">*</span>
        </FormLabel>
        <div className="relative">
          <Button
            type="button"
            variant="outline"
            className={cn(
              "w-full justify-start gap-2 font-normal",
              hasCoordinates && "pe-10",
              coordinatesRequiredError && "border-destructive text-destructive",
            )}
            onClick={() => setShowCoordinatePicker(true)}
          >
            <MapPin className="h-4 w-4 shrink-0" />
            <span
              className={cn(
                "truncate",
                !pickedPlaceLabel && !hasCoordinates && "text-muted-foreground/60",
              )}
            >
              {mapButtonLabel}
            </span>
          </Button>
          {hasCoordinates && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute end-1 top-1/2 h-7 w-7 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={t("forms.actions.clearLocation")}
              title={t("forms.actions.clearLocation")}
              onClick={handleClearCoordinates}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
        {coordinatesRequiredError && (
          <p className="text-sm text-destructive">
            {t("forms.errors.coordinatesRequired")}
          </p>
        )}
      </FormItem>

      <CoordinatePickerDialog
        open={showCoordinatePicker}
        onOpenChange={setShowCoordinatePicker}
        onCoordinatesSelect={handleCoordinatesSelect}
        showPudos
        initialPudoId={
          prefix === "receiver" ? form.getValues("pudo_id") : undefined
        }
        initialCoordinates={
          latitude != null && longitude != null
            ? { lat: Number(latitude), lng: Number(longitude) }
            : undefined
        }
      />
    </div>
  );
};
