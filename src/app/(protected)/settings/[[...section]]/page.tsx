"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

import { useAuthStore } from "@/lib/stores/auth-store";
import { getHomeRoute } from "@/lib/rbac/roles";
import { isSettingsSection, settingsHref } from "@/lib/hooks/useSettingsDialog";

/**
 * Settings is a dialog now (see SettingsDialog), not a set of pages. This keeps
 * the old URLs — bookmarks, `/settings/warehouse` links — working by opening
 * the dialog on the matching section over the user's home page.
 */
export default function SettingsRedirect() {
  const router = useRouter();
  const params = useParams<{ section?: string[] }>();
  const role = useAuthStore((state) => state.user?.role);

  const requested = params.section?.[0];
  const section = isSettingsSection(requested) ? requested : "language";

  useEffect(() => {
    router.replace(settingsHref(getHomeRoute(role), section));
  }, [router, role, section]);

  return null;
}
