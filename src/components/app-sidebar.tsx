"use client";

import * as React from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  Bike,
  Boxes,
  Building,
  Building2,
  Container,
  FileChartColumn,
  Handshake,
  Headset,
  Inbox,
  LayoutDashboard,
  LayoutGrid,
  ListRestart,
  Map,
  Package,
  PackageCheck,
  PackageX,
  Send,
  Settings,
  Store,
  Ticket,
  Truck,
  Undo2,
  UserCog,
  UserRound,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

import { NavMain, type NavSection } from "@/components/nav-main";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuthStore } from "@/lib/stores/auth-store";
import { useSettingsDialog } from "@/lib/hooks/useSettingsDialog";
import { Permission } from "@/lib/rbac/permissions";
import { useTranslation } from "@/lib/hooks/useTranslation";

interface NavItemConfig {
  title: string;
  url: string;
  icon: LucideIcon;
  permission: Permission;
}

interface NavSectionConfig {
  id: string;
  label: string;
  items: NavItemConfig[];
}

function AppSidebarContent() {
  const { t, isRTL } = useTranslation();
  const hasPermission = useAuthStore((state) => state.hasPermission);
  const { state } = useSidebar();
  const { openSettings } = useSettingsDialog();

  // Every item carries its own permission and a section with nothing left is
  // dropped, so each role sees only what it can open — e.g. a `responsible`
  // holds VIEW_PUDO_HANDOVERS but not VIEW_WAREHOUSE, and gets a Warehouse
  // section with that one entry rather than a hub it can't load.
  const sections: NavSectionConfig[] = [
    {
      id: "operations",
      label: t("nav.sections.operations"),
      items: [
        { title: t("overview.title"), url: "/", icon: LayoutDashboard, permission: Permission.VIEW_DASHBOARD },
        { title: t("parcels.title"), url: "/parcels", icon: Package, permission: Permission.VIEW_PARCELS },
        { title: t("couriers.title"), url: "/courier", icon: Truck, permission: Permission.VIEW_COURIER },
      ],
    },
    {
      id: "warehouse",
      label: t("nav.sections.warehouse"),
      items: [
        { title: t("warehouse.nav.overview"), url: "/warehouse", icon: Warehouse, permission: Permission.VIEW_WAREHOUSE },
        { title: t("warehouse.nav.receiving"), url: "/warehouse/receiving", icon: ArrowDownToLine, permission: Permission.VIEW_WAREHOUSE },
        { title: t("warehouse.nav.wall"), url: "/warehouse/wall", icon: LayoutGrid, permission: Permission.VIEW_WAREHOUSE },
        { title: t("warehouse.nav.loading"), url: "/warehouse/loading", icon: ArrowUpFromLine, permission: Permission.VIEW_WAREHOUSE },
        { title: t("warehouse.nav.return"), url: "/warehouse/return", icon: Undo2, permission: Permission.VIEW_WAREHOUSE },
        { title: t("warehouse.nav.returnsQueue"), url: "/warehouse/returns-queue", icon: ListRestart, permission: Permission.VIEW_WAREHOUSE },
        { title: t("warehouse.nav.courierActions"), url: "/warehouse/courier-actions", icon: UserCog, permission: Permission.ACT_FOR_COURIERS },
        { title: t("warehouseCourierNav.title"), url: "/warehouse/courier", icon: Bike, permission: Permission.VIEW_WAREHOUSE_COURIER },
        { title: t("warehousePudoHandovers.navTitle"), url: "/warehouse/pudo-handovers", icon: PackageCheck, permission: Permission.VIEW_PUDO_HANDOVERS },
        { title: t("warehouse.nav.pudoReturns"), url: "/warehouse/pudo-returns", icon: PackageX, permission: Permission.VIEW_WAREHOUSE },
        { title: t("warehouse.nav.dispatch"), url: "/warehouse/dispatch", icon: Send, permission: Permission.VIEW_WAREHOUSE },
        { title: t("warehouse.nav.batches"), url: "/warehouse/batches", icon: Boxes, permission: Permission.VIEW_WAREHOUSE },
        { title: t("warehouse.nav.merchants"), url: "/warehouse/merchants", icon: Building2, permission: Permission.VIEW_WAREHOUSE },
        { title: t("warehouse.nav.carriers"), url: "/warehouse/carriers", icon: Container, permission: Permission.VIEW_WAREHOUSE },
        { title: t("warehouse.nav.report"), url: "/warehouse/report", icon: FileChartColumn, permission: Permission.VIEW_WAREHOUSE_REPORTS },
        { title: t("warehouse.nav.warehouses"), url: "/warehouse/warehouses", icon: Building, permission: Permission.VIEW_WAREHOUSE_SETTINGS },
      ],
    },
    {
      id: "network",
      label: t("nav.sections.network"),
      items: [
        { title: t("partners.title"), url: "/partners", icon: UserRound, permission: Permission.VIEW_PARTNERS },
        { title: t("pudos.title"), url: "/pudos", icon: Store, permission: Permission.VIEW_PUDOS },
        { title: t("zones.title"), url: "/zones", icon: Map, permission: Permission.VIEW_ZONES },
      ],
    },
    {
      id: "customers",
      label: t("nav.sections.customers"),
      items: [
        { title: t("clients.title"), url: "/clients", icon: Handshake, permission: Permission.VIEW_CLIENTS },
        { title: t("leads.title"), url: "/leads", icon: Inbox, permission: Permission.VIEW_LEADS },
        { title: t("tickets.title"), url: "/tickets", icon: Ticket, permission: Permission.VIEW_TICKETS },
        { title: t("customerService.title"), url: "/customer-service", icon: Headset, permission: Permission.VIEW_CUSTOMER_SERVICE },
      ],
    },
    {
      id: "admin",
      label: t("nav.sections.admin"),
      items: [
        { title: t("supervisors.title"), url: "/supervisors", icon: Users, permission: Permission.VIEW_SUPERVISORS },
        { title: t("reportsAnalytics.title"), url: "/reports-analytics", icon: BarChart3, permission: Permission.VIEW_REPORTS },
      ],
    },
  ];

  // Not memoized: `sections` is rebuilt every render (it closes over `t`), so
  // a memo keyed on it would never hit.
  const visibleSections: NavSection[] = sections
    .map((section) => ({
      id: section.id,
      label: section.label,
      items: section.items
        .filter((item) => hasPermission(item.permission))
        .map(({ title, url, icon }) => ({ title, url, icon })),
    }))
    .filter((section) => section.items.length > 0);

  return (
    <>
      <SidebarHeader className="relative z-10 ps-4 pe-3 pt-3 pb-2 shadow-[0_4px_6px_-4px_rgba(0,0,0,0.12)]">
        {state === "expanded" ? (
          <Image src="/icons/zony-logo.png" alt="Logo" width={74} height={36} />
        ) : (
          <Image src="/icons/mini-logo.png" alt="Logo" width={46} height={46} />
        )}
      </SidebarHeader>
      <SidebarContent className="sidebar-scroll">
        <NavMain sections={visibleSections} />
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            {/* Settings opens as a dialog over the current page, not a route. */}
            <SidebarMenuButton
              onClick={() => openSettings()}
              tooltip={{ children: t("settings.title"), side: isRTL ? "left" : "right" }}
            >
              <Settings />
              <span>{t("settings.title")}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </>
  );
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  // On mobile the sidebar is a sheet over the page: once a link takes you
  // somewhere, it should get out of the way instead of covering what you
  // navigated to. This lives here, not in AppSidebarContent, because the
  // sheet only mounts its content while open — an effect in there would run
  // on every open and shut the sheet straight away.
  React.useEffect(() => {
    setOpenMobile(false);
  }, [pathname, setOpenMobile]);

  return (
    <Sidebar collapsible="icon" {...props}>
      <AppSidebarContent />
    </Sidebar>
  );
}
