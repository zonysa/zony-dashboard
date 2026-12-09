"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ZonePolygonMapContentProps } from "./ZonePolygonMapContent";

// Leaflet touches `window` on import, so the map only ever loads client-side
const ZonePolygonMapContent = dynamic(
  () => import("./ZonePolygonMapContent").then((m) => m.ZonePolygonMapContent),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center rounded-md border bg-muted/40">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    ),
  },
);

interface ZonePolygonPickerProps extends ZonePolygonMapContentProps {
  error?: string;
  className?: string;
}

// Draw (or redraw) a zone's area on the map
export function ZonePolygonPicker({
  error,
  className,
  ...props
}: ZonePolygonPickerProps) {
  return (
    <div
      className={cn(
        "h-[420px] w-full rounded-md",
        error && "ring-2 ring-destructive ring-offset-2",
        className,
      )}
    >
      <ZonePolygonMapContent {...props} />
    </div>
  );
}
