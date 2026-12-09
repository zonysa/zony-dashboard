"use client";

import { Suspense } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { SettingsDialog } from "@/components/settings/SettingsDialog";
import Header from "@/components/Header";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { RoutePermissionGuard } from "@/components/auth/RoutePermissionGuard";
import { useTranslation } from "@/lib/hooks/useTranslation";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isRTL } = useTranslation();
  return (
    <ProtectedRoute>
      <RoutePermissionGuard>
        <SidebarProvider>
          <AppSidebar side={isRTL ? "right" : "left"} />
          <SidebarInset>
            <Header />
            <div className="w-full">{children}</div>
          </SidebarInset>
          {/* Opened from anywhere via ?settings=<section>; reads search
              params, hence its own Suspense boundary. */}
          <Suspense fallback={null}>
            <SettingsDialog />
          </Suspense>
        </SidebarProvider>
      </RoutePermissionGuard>
    </ProtectedRoute>
  );
}
