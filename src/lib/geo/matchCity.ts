import type { CityDetails } from "@/lib/schema/city.schema";
import type { OsmReverseResult } from "@/lib/services/osmGeocode.service";

// Geocoders name a city differently from our list ("Riyadh Region",
// "منطقة الرياض", "Al-Riyadh"…), so compare names with the administrative
// words, the article and separators stripped
export function normalizeCityName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\b(region|province|governorate)\b/g, "")
    .replace(/(منطقة|محافظة)\s*/g, "")
    .trim()
    .replace(/^(al[\s-]+|ar[\s-]+|ال)/, "")
    .replace(/[\s\-'’]/g, "");
}

export function findCity(
  cities: CityDetails[] | undefined,
  name?: string | null,
): CityDetails | undefined {
  if (!name || !cities) return undefined;
  const target = normalizeCityName(name);
  return cities.find((c) => normalizeCityName(c.name) === target);
}

// The place names in an OpenStreetMap reverse lookup that could be our city,
// most specific first, across both languages
export function osmCityCandidates(
  ...results: (OsmReverseResult | null | undefined)[]
): (string | undefined)[] {
  return results.flatMap((r) => [
    r?.address?.city,
    r?.address?.town,
    r?.address?.village,
    r?.address?.county,
    r?.address?.state,
  ]);
}
