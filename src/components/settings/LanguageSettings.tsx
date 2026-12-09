"use client";

import { toast } from "sonner";

import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { languageNames, languages, type Language } from "@/lib/i18n/config";
import { useTranslation } from "@/lib/hooks/useTranslation";
import { useLanguage, useSetLanguage } from "@/lib/stores/user-preferences-store";

/**
 * Applies on change, like the header's language toggle — the old page made you
 * press Edit, pick, then Save for what is a single choice.
 */
export function LanguageSettings() {
  const { t, isRTL } = useTranslation();
  const language = useLanguage();
  const setLanguage = useSetLanguage();

  const handleChange = (value: string) => {
    if (value === language) return;
    setLanguage(value as Language);
    toast.success(t("settings.languageUpdated"));
  };

  return (
    <Card className="gap-4 px-6">
      <CardContent className="flex flex-col gap-2 px-0 sm:max-w-xs">
        <Label htmlFor="settings-language">{t("settings.language")}</Label>
        <Select value={language} onValueChange={handleChange} dir={isRTL ? "rtl" : "ltr"}>
          <SelectTrigger id="settings-language" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {languages.map((lng) => (
              <SelectItem key={lng} value={lng}>
                {languageNames[lng]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground">
          {language === "ar" ? t("settings.rtlNote") : t("settings.ltrNote")}
        </p>
      </CardContent>
    </Card>
  );
}
