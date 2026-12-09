"use client";

import { useEffect, useMemo, useRef, useState } from "react";
// Leaflet must load before leaflet-draw: leaflet-draw patches the global `L`
// that Leaflet sets on import, and crashes if it isn't there yet
import L, {
  type DrawEvents,
  type Map as LeafletMap,
  type LatLngTuple,
} from "leaflet";
import "leaflet-draw";
import "leaflet-draw/dist/leaflet.draw.css";
import { MapContainer, Polygon, ZoomControl } from "react-leaflet";
import { Check, Pencil, Pentagon, Trash2, Undo2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/hooks/useTranslation";
import {
  DEFAULT_MAP_CENTER,
  type GeoJSONPoint,
  type GeoJSONPolygon,
  geoJSONToLeaflet,
  polygonFromLatLngs,
} from "@/lib/geo/geojson";
import { LocationSearch } from "./LocationSearch";
import {
  FitToPoints,
  InvalidateSizeOnMount,
  OsmTiles,
  REFERENCE_ZONE_COLOR,
  ZONE_COLOR,
  ZoneNameLabel,
  type ZoneShape,
} from "./shared";

export interface ZonePolygonMapContentProps {
  value: GeoJSONPolygon | null;
  onChange: (polygon: GeoJSONPolygon | null, center: GeoJSONPoint | null) => void;
  // Name of the zone being drawn, shown on its polygon
  label?: string;
  // Other zones, drawn faintly with their names so the new one can be placed
  // next to them rather than over them
  referenceZones?: ZoneShape[];
  color?: string;
  disabled?: boolean;
}

type Mode = "idle" | "drawing" | "editing";

// leaflet-draw only ends a polygon by clicking its first vertex on touch
// devices; let a desktop click near the first vertex close it too
function patchFinishOnFirstVertex(handler: L.Draw.Polygon) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const h = handler as any;
  const original = h._endPoint.bind(h);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  h._endPoint = function (ex: number, ey: number, ev: any) {
    if (this._mouseDownOrigin && this._markers?.length >= 3) {
      if (this._calculateFinishDistance(ev.latlng) <= 20) {
        this._finishShape();
        this._mouseDownOrigin = null;
        return;
      }
    }
    original(ex, ey, ev);
  };
}

// The vertex editor leaflet-draw attaches to every polygon
type EditablePolygon = L.Polygon & { editing?: L.Handler };

// Draws and edits a zone with leaflet-draw's polygon drawer and vertex
// editor, driven by our own buttons rather than leaflet-draw's toolbar
export function ZonePolygonMapContent({
  value,
  onChange,
  label,
  referenceZones = [],
  color = ZONE_COLOR,
  disabled = false,
}: ZonePolygonMapContentProps) {
  const { t, isRTL, currentLanguage } = useTranslation();
  const [map, setMap] = useState<LeafletMap | null>(null);
  const [mode, setMode] = useState<Mode>("idle");
  const [vertexCount, setVertexCount] = useState(0);

  const drawHandlerRef = useRef<L.Draw.Polygon | null>(null);
  const polygonRef = useRef<EditablePolygon | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const pathOptions = useMemo(
    () => ({ color, fillColor: color, fillOpacity: 0.2, weight: 2 }),
    [color],
  );

  const positions = useMemo(
    () => (value ? geoJSONToLeaflet(value.coordinates[0]) : null),
    [value],
  );
  const pointCount = positions ? Math.max(positions.length - 1, 0) : 0;

  // Map-level draw events, subscribed once per map
  useEffect(() => {
    if (!map) return;
    const onCreated = (e: L.LeafletEvent) => {
      const layer = (e as DrawEvents.Created).layer;
      if (!(layer instanceof L.Polygon)) return;
      const { polygon, center } = polygonFromLatLngs(
        layer.getLatLngs()[0] as L.LatLng[],
      );
      onChangeRef.current(polygon, center);
    };
    const onDrawStop = () => {
      setMode((m) => (m === "drawing" ? "idle" : m));
      setVertexCount(0);
    };
    const onDrawVertex = (e: L.LeafletEvent) => {
      setVertexCount((e as DrawEvents.DrawVertex).layers.getLayers().length);
    };
    map.on(L.Draw.Event.CREATED, onCreated);
    map.on(L.Draw.Event.DRAWSTOP, onDrawStop);
    map.on(L.Draw.Event.DRAWVERTEX, onDrawVertex);
    return () => {
      map.off(L.Draw.Event.CREATED, onCreated);
      map.off(L.Draw.Event.DRAWSTOP, onDrawStop);
      map.off(L.Draw.Event.DRAWVERTEX, onDrawVertex);
      drawHandlerRef.current?.disable();
    };
  }, [map]);

  // ── Drawing ─────────────────────────────────────────────────────────────
  const startDrawing = () => {
    if (!map) return;
    const handler = new L.Draw.Polygon(map as L.DrawMap, {
      allowIntersection: false,
      // leaflet-draw 1.0.4's area readout assigns an undeclared variable and
      // throws under strict mode on every vertex — keep it off
      showArea: false,
      shapeOptions: pathOptions,
    });
    patchFinishOnFirstVertex(handler);
    drawHandlerRef.current = handler;
    setVertexCount(0);
    setMode("drawing");
    handler.enable();
  };

  const undoLastPoint = () => drawHandlerRef.current?.deleteLastVertex();
  const finishDrawing = () => drawHandlerRef.current?.completeShape();
  const cancelDrawing = () => drawHandlerRef.current?.disable();

  // ── Moving the drawn polygon's points ───────────────────────────────────
  const startEditing = () => {
    polygonRef.current?.editing?.enable();
    setMode("editing");
  };

  const finishEditing = () => {
    const layer = polygonRef.current;
    layer?.editing?.disable();
    setMode("idle");
    if (layer) {
      const { polygon, center } = polygonFromLatLngs(
        layer.getLatLngs()[0] as L.LatLng[],
      );
      onChange(polygon, center);
    }
  };

  const cancelEditing = () => {
    const layer = polygonRef.current;
    layer?.editing?.disable();
    // Put any dragged points back where they were
    if (layer && positions) layer.setLatLngs(positions);
    setMode("idle");
  };

  const clear = () => {
    polygonRef.current?.editing?.disable();
    setMode("idle");
    onChange(null, null);
  };

  const referenceShapes = useMemo(
    () =>
      referenceZones
        .filter((z) => z.boundaries?.coordinates?.[0]?.length)
        .map((z) => ({
          ...z,
          positions: geoJSONToLeaflet(z.boundaries!.coordinates[0]),
        })),
    [referenceZones],
  );

  // First view: the zone itself, else every other zone, else Riyadh
  const fitPoints: LatLngTuple[] = useMemo(
    () => positions ?? referenceShapes.flatMap((z) => z.positions),
    [positions, referenceShapes],
  );
  const fitKey = positions ? "zone" : `refs-${referenceShapes.length}`;

  const panel =
    "pointer-events-auto rounded-md bg-background/95 shadow-md backdrop-blur";
  const panelButton = `${panel} border`;

  return (
    <div className="relative isolate h-full w-full overflow-hidden rounded-md border">
      <MapContainer
        ref={setMap}
        center={DEFAULT_MAP_CENTER}
        zoom={11}
        zoomControl={false}
        scrollWheelZoom
        className="h-full w-full"
      >
        <OsmTiles />
        <ZoomControl position={isRTL ? "bottomleft" : "bottomright"} />
        <InvalidateSizeOnMount />
        <FitToPoints points={fitPoints} fitKey={fitKey} />

        {referenceShapes.map((z) => (
          <Polygon
            key={z.id}
            positions={z.positions}
            interactive={false}
            pathOptions={{
              color: REFERENCE_ZONE_COLOR,
              fillColor: REFERENCE_ZONE_COLOR,
              fillOpacity: 0.06,
              weight: 1.5,
              dashArray: "6 4",
            }}
          >
            <ZoneNameLabel name={z.name} muted />
          </Polygon>
        ))}

        {positions && (
          <Polygon ref={polygonRef} positions={positions} pathOptions={pathOptions}>
            {label?.trim() && mode !== "editing" && (
              <ZoneNameLabel name={label.trim()} />
            )}
          </Polygon>
        )}
      </MapContainer>

      {/* Overlays sit above Leaflet's panes (z-index up to ~1000) */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-[1100] flex items-start justify-between gap-3">
        {mode !== "idle" ? (
          <div className={`${panel} max-w-md px-3 py-2 text-sm`}>
            {mode === "drawing"
              ? t("zonePicker.drawHint")
              : t("zonePicker.editHint")}
          </div>
        ) : (
          <span />
        )}
        <LocationSearch
          className="pointer-events-auto w-full max-w-xs"
          placeholder={t("zonePicker.search")}
          language={currentLanguage}
          onSelect={(lat, lng) => map?.flyTo([lat, lng], 14)}
        />
      </div>

      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[1100] flex flex-wrap items-end justify-start gap-2">
        {!disabled && mode === "idle" && !positions && (
          <Button
            type="button"
            className="pointer-events-auto shadow-md"
            onClick={startDrawing}
            disabled={!map}
          >
            <Pentagon className="h-4 w-4" />
            {t("zonePicker.draw")}
          </Button>
        )}

        {mode === "drawing" && (
          <>
            <Button
              type="button"
              size="sm"
              className="pointer-events-auto shadow-md"
              onClick={finishDrawing}
              disabled={vertexCount < 3}
            >
              <Check className="h-4 w-4" />
              {t("zonePicker.finish")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className={panelButton}
              onClick={undoLastPoint}
              disabled={vertexCount === 0}
            >
              <Undo2 className="h-4 w-4" />
              {t("zonePicker.undoPoint")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className={panelButton}
              onClick={cancelDrawing}
            >
              <X className="h-4 w-4" />
              {t("forms.actions.cancel")}
            </Button>
          </>
        )}

        {mode === "editing" && (
          <>
            <Button
              type="button"
              size="sm"
              className="pointer-events-auto shadow-md"
              onClick={finishEditing}
            >
              <Check className="h-4 w-4" />
              {t("zonePicker.doneEditing")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className={panelButton}
              onClick={cancelEditing}
            >
              <X className="h-4 w-4" />
              {t("forms.actions.cancel")}
            </Button>
          </>
        )}

        {mode === "idle" && positions && (
          <>
            <span className={`${panel} px-2.5 py-1.5 text-xs font-medium`}>
              {t("zonePicker.vertices", { count: pointCount })}
            </span>
            {!disabled && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className={panelButton}
                  onClick={startEditing}
                >
                  <Pencil className="h-4 w-4" />
                  {t("zonePicker.editPoints")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className={`${panelButton} text-destructive hover:text-destructive`}
                  onClick={clear}
                >
                  <Trash2 className="h-4 w-4" />
                  {t("zonePicker.clear")}
                </Button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default ZonePolygonMapContent;
