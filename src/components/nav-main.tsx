"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ChevronDown, type LucideIcon } from "lucide-react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useTranslation } from "@/lib/hooks/useTranslation";

export interface NavItem {
  title: string;
  url: string;
  icon: LucideIcon;
}

export interface NavSection {
  id: string;
  label: string;
  items: NavItem[];
}

const COLLAPSED_SECTIONS_KEY = "sidebar-collapsed-sections";

/**
 * Which nav url the current pathname belongs to.
 *
 * Longest match wins, so a nested route lights up the page it lives under
 * (`/parcels/create` keeps "Parcels" active) without a shorter sibling stealing
 * it — `/warehouse/courier` must light up its own entry, not the `/warehouse`
 * hub. "/" is exact-only, or it would match everything.
 */
function findActiveUrl(sections: NavSection[], pathname: string): string | undefined {
  return sections
    .flatMap((section) => section.items.map((item) => item.url))
    .filter((url) =>
      url === "/" ? pathname === "/" : pathname === url || pathname.startsWith(`${url}/`),
    )
    .sort((a, b) => b.length - a.length)[0];
}

/**
 * Which sections the user has folded away, remembered across visits.
 *
 * Read after mount rather than in the state initializer: the server render
 * can't see localStorage, so reading it up front would make the first client
 * render disagree with the HTML and trip a hydration mismatch.
 */
function useCollapsedSections() {
  const [collapsed, setCollapsed] = useState<string[]>([]);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(COLLAPSED_SECTIONS_KEY) ?? "[]");
      if (Array.isArray(stored)) setCollapsed(stored.filter((id) => typeof id === "string"));
    } catch {
      // A corrupt value just means every section starts open.
    }
  }, []);

  const setSectionOpen = useCallback((id: string, open: boolean) => {
    setCollapsed((prev) => {
      const next = open ? prev.filter((s) => s !== id) : [...new Set([...prev, id])];
      localStorage.setItem(COLLAPSED_SECTIONS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return { collapsed, setSectionOpen };
}

export function NavMain({ sections }: { sections: NavSection[] }) {
  const pathname = usePathname();
  const { isRTL } = useTranslation();
  const { state, isMobile } = useSidebar();
  const { collapsed, setSectionOpen } = useCollapsedSections();

  const activeUrl = useMemo(() => findActiveUrl(sections, pathname), [sections, pathname]);
  const activeSectionId = sections.find((s) => s.items.some((i) => i.url === activeUrl))?.id;

  // Landing on a page inside a folded section unfolds it, so the highlighted
  // item is never hidden. Folding it again while there sticks until you leave.
  useEffect(() => {
    if (activeSectionId) setSectionOpen(activeSectionId, true);
  }, [activeSectionId, setSectionOpen]);

  // Collapsed to icons, the section headings are hidden and can't be clicked,
  // so a folded section would be unreachable: show every item instead.
  const iconOnly = state === "collapsed" && !isMobile;
  const tooltipSide = isRTL ? "left" : "right";

  return (
    <>
      {sections.map((section) => {
        const open = iconOnly || !collapsed.includes(section.id);
        return (
          <Collapsible
            key={section.id}
            open={open}
            onOpenChange={(next) => setSectionOpen(section.id, next)}
            className="group/section"
          >
            <SidebarGroup className="py-1">
              <SidebarGroupLabel
                asChild
                className="group-data-[collapsible=icon]:pointer-events-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground uppercase tracking-wide"
              >
                <CollapsibleTrigger className="w-full cursor-pointer">
                  {section.label}
                  <ChevronDown className="ms-auto transition-transform group-data-[state=closed]/section:-rotate-90 rtl:group-data-[state=closed]/section:rotate-90" />
                </CollapsibleTrigger>
              </SidebarGroupLabel>
              <CollapsibleContent>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {section.items.map((item) => (
                      <SidebarMenuItem key={item.url}>
                        <SidebarMenuButton
                          asChild
                          isActive={item.url === activeUrl}
                          tooltip={{ children: item.title, side: tooltipSide }}
                        >
                          <Link href={item.url}>
                            <item.icon />
                            <span>{item.title}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </CollapsibleContent>
            </SidebarGroup>
          </Collapsible>
        );
      })}
    </>
  );
}
