import type { LatLng, LatLngTuple } from "leaflet";

// GeoJSON as stored on zones by the backend: positions are [lng, lat]
// (GeoJSON order), whereas Leaflet works in [lat, lng] — convert only at
// the rendering edge with the helpers below.
export type Position = [number, number];

export interface GeoJSONPolygon {
  type: "Polygon";
  coordinates: Position[][];
}

export interface GeoJSONPoint {
  type: "Point";
  coordinates: Position;
}

// Riyadh, used when there's nothing to fit the map to yet
export const DEFAULT_MAP_CENTER: LatLngTuple = [24.7136, 46.6753];

export function leafletToGeoJSON(latlngs: LatLng[]): Position[] {
  return latlngs.map((ll) => [ll.lng, ll.lat]);
}

export function geoJSONToLeaflet(ring: Position[]): LatLngTuple[] {
  return ring.map(([lng, lat]) => [lat, lng]);
}

// Repeats the first position at the end, as GeoJSON rings must be closed
export function closeRing(ring: Position[]): Position[] {
  if (ring.length < 3) return ring;
  const [first, last] = [ring[0], ring[ring.length - 1]];
  return first[0] === last[0] && first[1] === last[1] ? ring : [...ring, first];
}

// A usable zone needs at least 3 distinct points (4 positions once closed)
export function isValidPolygon(polygon?: GeoJSONPolygon | null): boolean {
  const ring = polygon?.coordinates?.[0];
  return !!ring && closeRing(ring).length >= 4;
}

// Vertex average of the ring (closing point excluded) — good enough to
// label a zone and to look up which city it sits in
export function polygonCenter(ring: Position[]): GeoJSONPoint {
  const closed = closeRing(ring);
  const points = closed.length > 1 ? closed.slice(0, -1) : closed;
  const [sumLng, sumLat] = points.reduce(
    ([lng, lat], [x, y]) => [lng + x, lat + y],
    [0, 0],
  );
  const n = points.length || 1;
  return { type: "Point", coordinates: [sumLng / n, sumLat / n] };
}

// Builds the stored polygon + centre from the vertices Leaflet drew
export function polygonFromLatLngs(latlngs: LatLng[]): {
  polygon: GeoJSONPolygon;
  center: GeoJSONPoint;
} {
  const ring = closeRing(leafletToGeoJSON(latlngs));
  return {
    polygon: { type: "Polygon", coordinates: [ring] },
    center: polygonCenter(ring),
  };
}
