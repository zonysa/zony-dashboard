// Reverse geocoding via OpenStreetMap Nominatim — the free fallback used
// when the National Address (SPL) lookup can't resolve a picked map point
// (no address registered there, or the SPL key isn't configured).

export interface OsmReverseResult {
  display_name?: string;
  address?: {
    road?: string;
    neighbourhood?: string;
    suburb?: string;
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
  };
}

export const reverseGeocodeOsm = async (
  lat: number,
  lng: number,
  language: string,
): Promise<OsmReverseResult> => {
  const params = new URLSearchParams({
    format: "json",
    lat: String(lat),
    lon: String(lng),
    zoom: "18",
    addressdetails: "1",
    "accept-language": language,
  });
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
  );
  if (!res.ok) throw new Error(`Reverse geocoding failed (${res.status})`);
  return res.json();
};
