"use client";

import { Direction } from "radix-ui";
import { useLanguage } from "@/lib/stores/user-preferences-store";

interface HtmlWrapperProps {
  children: React.ReactNode;
}

export function HtmlWrapper({ children }: HtmlWrapperProps) {
  const language = useLanguage();
  const isRTL = language === "ar";
  const fontClass = isRTL ? "font-cairo" : "font-poppins";
  const dir = isRTL ? "rtl" : "ltr";

  return (
    <html
      lang={language}
      dir={dir}
      className={fontClass}
      suppressHydrationWarning
    >
      {/* Radix primitives (Select, DropdownMenu, …) don't read the html dir
          attribute — they default to "ltr" and stamp dir="ltr" on their own
          elements unless a DirectionProvider tells them otherwise */}
      <Direction.Provider dir={dir}>{children}</Direction.Provider>
    </html>
  );
}
