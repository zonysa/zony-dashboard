"use client";

import { useMemo } from "react";
import { MapContainer, Marker, Polygon, Popup } from "react-leaflet";
import L, { type LatLngTuple } from "leaflet";
import { DEFAULT_MAP_CENTER, geoJSONToLeaflet } from "@/lib/geo/geojson";
import {
  FitToPoints,
  InvalidateSizeOnMount,
  OsmTiles,
  ZONE_COLOR,
  ZoneNameLabel,
  type ZoneShape,
} from "./shared";

// Default marker images come from the CDN (bundlers break Leaflet's
// relative icon URLs)
interface IconDefaultPrototype extends L.Icon.Default {
  _getIconUrl?: string;
}
delete (L.Icon.Default.prototype as IconDefaultPrototype)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

export interface ZoneMarker {
  lat: number;
  lng: number;
  popup?: string;
}

export interface ZonePolygonViewerContentProps {
  zone: ZoneShape;
  markers?: ZoneMarker[];
  color?: string;
}

// Read-only map of one zone: its polygon labelled with its name, plus any
// points of interest (e.g. its PUDOs)
export function ZonePolygonViewerContent({
  zone,
  markers = [],
  color = ZONE_COLOR,
}: ZonePolygonViewerContentProps) {
  const positions = useMemo(
    () =>
      zone.boundaries?.coordinates?.[0]?.length
        ? geoJSONToLeaflet(zone.boundaries.coordinates[0])
        : null,
    [zone.boundaries],
  );

  const validMarkers = useMemo(
    () =>
      markers.filter(
        (m) => Number.isFinite(m.lat) && Number.isFinite(m.lng),
      ),
    [markers],
  );

  const fitPoints: LatLngTuple[] = useMemo(
    () => [
      ...(positions ?? []),
      ...validMarkers.map((m): LatLngTuple => [m.lat, m.lng]),
    ],
    [positions, validMarkers],
  );

  return (
    <div className="isolate h-full w-full overflow-hidden rounded-md border">
      <MapContainer
        center={DEFAULT_MAP_CENTER}
        zoom={11}
        scrollWheelZoom
        className="h-full w-full"
      >
        <OsmTiles />
        <InvalidateSizeOnMount />
        <FitToPoints
          points={fitPoints}
          fitKey={`${zone.id}-${fitPoints.length}`}
        />
        {positions && (
          <Polygon
            positions={positions}
            pathOptions={{ color, fillColor: color, fillOpacity: 0.2, weight: 2 }}
          >
            <ZoneNameLabel name={zone.name} />
          </Polygon>
        )}
        {validMarkers.map((m, i) => (
          <Marker key={`${m.lat}-${m.lng}-${i}`} position={[m.lat, m.lng]}>
            {m.popup && (
              <Popup>
                <div className="p-1">{m.popup}</div>
              </Popup>
            )}
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}

export default ZonePolygonViewerContent;
