"use client";

import { useEffect, useRef } from "react";
import { TileLayer, Tooltip, useMap } from "react-leaflet";
import L, { type LatLngTuple } from "leaflet";
import type { GeoJSONPolygon } from "@/lib/geo/geojson";

// A zone as the maps need it: its name is what's shown on the polygon
export interface ZoneShape {
  id: number;
  name: string;
  boundaries: GeoJSONPolygon | null;
}

export const ZONE_COLOR = "#2563eb";
export const REFERENCE_ZONE_COLOR = "#64748b";

export function OsmTiles() {
  return (
    <TileLayer
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      maxZoom={19}
    />
  );
}

// The zone's name, written on the middle of its polygon. Styled by
// `.zone-name-label` in globals.css.
export function ZoneNameLabel({
  name,
  muted = false,
}: {
  name: string;
  muted?: boolean;
}) {
  return (
    <Tooltip
      permanent
      direction="center"
      interactive={false}
      className={muted ? "zone-name-label zone-name-label--muted" : "zone-name-label"}
    >
      {name}
    </Tooltip>
  );
}

// Fits the map to the given points once per `fitKey` (so redrawing or
// editing a shape doesn't keep yanking the view around)
export function FitToPoints({
  points,
  fitKey,
  maxZoom = 15,
}: {
  points: LatLngTuple[];
  fitKey: string;
  maxZoom?: number;
}) {
  const map = useMap();
  const fittedKey = useRef<string | null>(null);

  useEffect(() => {
    if (!points.length || fittedKey.current === fitKey) return;
    fittedKey.current = fitKey;
    map.fitBounds(L.latLngBounds(points), { padding: [32, 32], maxZoom });
  }, [map, points, fitKey, maxZoom]);

  return null;
}

// Leaflet measures its container on mount; inside a dialog that opens with
// an animation the size is wrong at that moment, leaving grey tiles
export function InvalidateSizeOnMount() {
  const map = useMap();
  useEffect(() => {
    const id = setTimeout(() => map.invalidateSize(), 200);
    return () => clearTimeout(id);
  }, [map]);
  return null;
}
