import { useMutation } from "@tanstack/react-query";
import {
  OsmReverseResult,
  reverseGeocodeOsm,
} from "@/lib/services/osmGeocode.service";

// Looks the point up in English and Arabic at once, since our city names
// may be stored in either language
export function useReverseGeocodeOsm() {
  return useMutation<
    { en: OsmReverseResult | null; ar: OsmReverseResult | null },
    Error,
    { lat: number; lng: number }
  >({
    mutationFn: async ({ lat, lng }) => {
      const [en, ar] = await Promise.allSettled([
        reverseGeocodeOsm(lat, lng, "en"),
        reverseGeocodeOsm(lat, lng, "ar"),
      ]);
      return {
        en: en.status === "fulfilled" ? en.value : null,
        ar: ar.status === "fulfilled" ? ar.value : null,
      };
    },
  });
}
