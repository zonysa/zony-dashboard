"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ZonePolygonViewerContentProps } from "./ZonePolygonViewerContent";

const ZonePolygonViewerContent = dynamic(
  () =>
    import("./ZonePolygonViewerContent").then(
      (m) => m.ZonePolygonViewerContent,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center rounded-md border bg-muted/40">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    ),
  },
);

export function ZonePolygonViewer({
  className,
  ...props
}: ZonePolygonViewerContentProps & { className?: string }) {
  return (
    <div className={cn("h-[400px] w-full", className)}>
      <ZonePolygonViewerContent {...props} />
    </div>
  );
}
