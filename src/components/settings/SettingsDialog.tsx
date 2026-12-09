"use client";

import { useEffect, useRef } from "react";
import {
  BarChart3,
  Briefcase,
  FileText,
  Globe,
  Warehouse,
  X,
  type LucideIcon,
} from "lucide-react";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Permission } from "@/lib/rbac/permissions";
import { usePermissions } from "@/lib/hooks/usePermissions";
import { useTranslation } from "@/lib/hooks/useTranslation";
import {
  resetSettingsHistory,
  useSettingsDialog,
  useSettingsSection,
  type SettingsSection,
} from "@/lib/hooks/useSettingsDialog";

import { LanguageSettings } from "./LanguageSettings";
import { KpiSettings } from "./KpiSettings";
import { BusinessTypesSettings } from "./BusinessTypesSettings";
import { WarehouseSettings } from "./WarehouseSettings";
import { ContentSettings } from "./ContentSettings";

interface SectionConfig {
  id: SettingsSection;
  icon: LucideIcon;
  label: string;
  title: string;
  description: string;
  visible: boolean;
  Component: React.ComponentType;
}

/**
 * Settings, as a dialog that fills the viewport but for a margin on every
 * side, so it reads as a layer over the page you were on rather than a page
 * of its own. Open, switch and close it with `useSettingsDialog`.
 *
 * Uses `useSearchParams` (via useSettingsSection): render inside Suspense.
 */
export function SettingsDialog() {
  const { t, isRTL } = useTranslation();
  const { hasPermission, hasAnyRole } = usePermissions();
  const requested = useSettingsSection();
  const { selectSection, closeSettings } = useSettingsDialog();
  const contentRef = useRef<HTMLDivElement>(null);

  // Closed by the browser's back button rather than our close action: forget
  // that we pushed the entry, or the next close would go back a page too far.
  useEffect(() => {
    if (requested === null) resetSettingsHistory();
  }, [requested]);

  // Same gating the old /settings hub applied to each card.
  const allSections: SectionConfig[] = [
    {
      id: "language",
      icon: Globe,
      label: t("settings.nav.language"),
      title: t("settings.languagePreferences"),
      description: t("settings.languageDescription"),
      visible: true,
      Component: LanguageSettings,
    },
    {
      id: "kpis",
      icon: BarChart3,
      label: t("settings.nav.kpis"),
      title: t("settings.kpi.title"),
      description: t("settings.kpi.description"),
      visible: true,
      Component: KpiSettings,
    },
    {
      id: "business-types",
      icon: Briefcase,
      label: t("settings.nav.businessTypes"),
      title: t("settings.businessTypes.title"),
      description: t("settings.businessTypes.description"),
      visible: hasAnyRole(["admin"]),
      Component: BusinessTypesSettings,
    },
    {
      id: "warehouse",
      icon: Warehouse,
      label: t("settings.nav.warehouse"),
      title: t("settings.warehouse.title"),
      description: t("settings.warehouse.description"),
      visible: hasPermission(Permission.VIEW_WAREHOUSE_SETTINGS),
      Component: WarehouseSettings,
    },
    {
      id: "content",
      icon: FileText,
      label: t("settings.nav.content"),
      title: t("settings.content.title"),
      description: t("settings.content.description"),
      visible: hasAnyRole(["admin"]),
      Component: ContentSettings,
    },
  ];
  const sections = allSections.filter((section) => section.visible);

  // A link to a section this role can't see lands on the first one it can.
  const current = sections.find((s) => s.id === requested) ?? sections[0];
  const Current = current.Component;

  return (
    <Dialog open={requested !== null} onOpenChange={(open) => !open && closeSettings()}>
      <DialogContent
        ref={contentRef}
        dir={isRTL ? "rtl" : "ltr"}
        // The stock close button sits in the corner, under the sticky section
        // header once that scrolls; ours lives in the header row instead.
        showCloseButton={false}
        // Radix focuses the first focusable element — the first nav item —
        // which paints a focus ring on it as if the user had tabbed there.
        // Focus the dialog itself: still inside the trap, nothing highlighted.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          contentRef.current?.focus();
        }}
        // Pinned to every edge with a margin instead of centred at a max width.
        // `inset-*` also clears the base top/left centring (tailwind-merge
        // treats it as conflicting with them).
        className="inset-3 flex w-auto outline-none max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:inset-6 sm:max-w-none lg:inset-8"
      >
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <aside className="shrink-0 border-b bg-muted/40 p-3 md:w-60 md:border-b-0 md:border-e md:p-4">
            <DialogTitle className="px-2 pb-3 text-lg">{t("settings.title")}</DialogTitle>
            <nav
              aria-label={t("settings.title")}
              className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible"
            >
              {sections.map((section) => {
                const active = section.id === current.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => selectSection(section.id)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-start text-sm font-medium transition-colors",
                      "focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px]",
                      active
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-foreground/80 hover:bg-accent hover:text-accent-foreground",
                    )}
                  >
                    <section.icon
                      className={cn("size-4 shrink-0", !active && "text-primary/70")}
                    />
                    {section.label}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Keyed by section so switching starts the pane at the top. */}
          <section key={current.id} className="min-h-0 flex-1 overflow-y-auto">
            <header className="bg-background/95 supports-[backdrop-filter]:bg-background/80 sticky top-0 z-10 flex items-start justify-between gap-4 border-b px-6 py-4 backdrop-blur">
              <div className="min-w-0">
                <h2 className="text-lg font-semibold">{current.title}</h2>
                <DialogDescription>{current.description}</DialogDescription>
              </div>
              <DialogClose asChild>
                <Button variant="ghost" size="icon" className="-me-2 shrink-0" aria-label={t("common.close")}>
                  <X className="size-5" />
                </Button>
              </DialogClose>
            </header>
            <div className="p-4 sm:p-6">
              <Current />
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
