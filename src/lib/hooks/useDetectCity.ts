import { useCallback } from "react";
import { useGetCities } from "@/lib/hooks/useCity";
import { useGeocodeCoordinates } from "@/lib/hooks/useNationalAddress";
import { useReverseGeocodeOsm } from "@/lib/hooks/useOsmGeocode";
import { findCity, osmCityCandidates } from "@/lib/geo/matchCity";
import type { CityDetails } from "@/lib/schema/city.schema";

// Works out which of our cities a point lies in: the National Address
// lookup first, then OpenStreetMap (English and Arabic) when that finds no
// city we know. Resolves to null when neither does.
export function useDetectCity() {
  const { data: cities } = useGetCities();
  const geocodeNationalAddress = useGeocodeCoordinates();
  const reverseGeocodeOsm = useReverseGeocodeOsm();

  const cityList = cities?.cities;
  const { mutateAsync: geocodeNA } = geocodeNationalAddress;
  const { mutateAsync: geocodeOsm } = reverseGeocodeOsm;

  const detect = useCallback(
    async (lat: number, lng: number): Promise<CityDetails | null> => {
      try {
        const res = await geocodeNA({ lat, long: lng });
        const city = findCity(cityList, res.address?.city);
        if (city) return city;
      } catch {
        // Outside National Address coverage — fall through to OSM
      }
      try {
        const { en, ar } = await geocodeOsm({ lat, lng });
        const city = osmCityCandidates(en, ar)
          .map((name) => findCity(cityList, name))
          .find(Boolean);
        return city ?? null;
      } catch {
        return null;
      }
    },
    [cityList, geocodeNA, geocodeOsm],
  );

  return {
    detect,
    isDetecting: geocodeNationalAddress.isPending || reverseGeocodeOsm.isPending,
    // Detection can only match once the city list has loaded
    isReady: !!cityList,
  };
}
