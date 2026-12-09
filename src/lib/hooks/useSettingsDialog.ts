"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export const SETTINGS_SECTIONS = [
  "language",
  "kpis",
  "business-types",
  "warehouse",
  "content",
] as const;

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

/** The query param that opens the settings dialog over whatever page is showing. */
export const SETTINGS_PARAM = "settings";

export function isSettingsSection(value: unknown): value is SettingsSection {
  return SETTINGS_SECTIONS.includes(value as SettingsSection);
}

/** A link to `pathname` with the settings dialog open on `section`. */
export function settingsHref(pathname: string, section: SettingsSection = "language") {
  return `${pathname}?${SETTINGS_PARAM}=${section}`;
}

// Whether the dialog's current history entry was pushed by `openSettings`. If
// so, closing goes back — the entry disappears and the browser's back button
// isn't left pointing at the open dialog. If the dialog came from a pasted URL,
// a link or a refresh, there's no entry of ours to pop, so closing replaces.
let pushedByOpen = false;

/**
 * Opens, switches and closes the settings dialog.
 *
 * Its state lives in the URL (`?settings=<section>`) rather than in a store, so
 * the browser's back button closes it, a refresh keeps it open, and a link can
 * point at one section. The other query params on the page (feed filters etc.)
 * are kept untouched.
 *
 * The actions read `window.location` at call time instead of subscribing to
 * `useSearchParams`, so components that only open the dialog (the sidebar)
 * don't need a Suspense boundary. Read the current section with
 * `useSettingsSection`.
 */
export function useSettingsDialog() {
  const router = useRouter();
  const pathname = usePathname();

  const hrefWith = useCallback(
    (section: SettingsSection | null) => {
      const params = new URLSearchParams(window.location.search);
      if (section) params.set(SETTINGS_PARAM, section);
      else params.delete(SETTINGS_PARAM);
      const query = params.toString();
      return query ? `${pathname}?${query}` : pathname;
    },
    [pathname],
  );

  const openSettings = useCallback(
    (section: SettingsSection = "language") => {
      pushedByOpen = true;
      router.push(hrefWith(section), { scroll: false });
    },
    [router, hrefWith],
  );

  const selectSection = useCallback(
    (section: SettingsSection) => {
      router.replace(hrefWith(section), { scroll: false });
    },
    [router, hrefWith],
  );

  const closeSettings = useCallback(() => {
    if (pushedByOpen) {
      pushedByOpen = false;
      router.back();
    } else {
      router.replace(hrefWith(null), { scroll: false });
    }
  }, [router, hrefWith]);

  return { openSettings, selectSection, closeSettings };
}

/**
 * The section named in the URL, or null when the dialog is closed. An
 * unrecognised value still opens the dialog, on the first section.
 *
 * Uses `useSearchParams`, so render the caller inside a Suspense boundary.
 */
export function useSettingsSection(): SettingsSection | null {
  const raw = useSearchParams().get(SETTINGS_PARAM);
  if (raw === null) return null;
  return isSettingsSection(raw) ? raw : "language";
}

/** Forget an in-app open once the dialog has closed some other way (back button). */
export function resetSettingsHistory() {
  pushedByOpen = false;
}
