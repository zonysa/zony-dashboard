"use client";

import Link from "next/link";
import { Pentagon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ZoneRef {
  id: number;
  name: string;
}

interface ZoneLinksProps {
  zones?: ZoneRef[] | null;
  // Show this many, then "+N"
  max?: number;
  className?: string;
}

// A staff member's (or anything's) zones, by name, each linking to the zone
export function ZoneLinks({ zones, max = 2, className }: ZoneLinksProps) {
  if (!zones?.length) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }
  const shown = zones.slice(0, max);
  const rest = zones.length - shown.length;

  return (
    <div
      className={cn("flex flex-wrap items-center gap-1", className)}
      title={zones.map((z) => z.name).join("، ")}
    >
      {shown.map((z) => (
        <Link
          key={z.id}
          href={`/zones/${z.id}`}
          // Keep the click from also triggering a table row's own handler
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 rounded-full border bg-background px-2 py-0.5 text-xs font-medium hover:border-primary hover:text-primary"
        >
          <Pentagon className="h-3 w-3 text-primary" />
          {z.name}
        </Link>
      ))}
      {rest > 0 && (
        <span className="text-xs text-muted-foreground">+{rest}</span>
      )}
    </div>
  );
}
