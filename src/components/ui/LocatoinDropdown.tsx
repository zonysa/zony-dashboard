import { useState } from "react";
import { Building2, ChevronDown, MapPin, Pentagon } from "lucide-react";
import { ZoneFormDialog } from "@/forms/ZoneFormDialog";
import { CreateCity } from "@/forms/CreateCityDialog";
import { CreateDistrict } from "@/forms/CreateDistrictDialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTranslation } from "@/lib/hooks/useTranslation";

// The Zones page's header action: "New zone" straight away (the common
// case), with new city / district one click further in the attached menu
export function LocationDropDown() {
  const { t } = useTranslation();
  const [openCreateZone, setOpenCreateZone] = useState(false);
  const [openCreateCity, setOpenCreateCity] = useState(false);
  const [openCreateDistrict, setOpenCreateDistrict] = useState(false);

  return (
    <>
      <div className="inline-flex rounded-md shadow-xs">
        <Button
          size="sm"
          className="rounded-e-none"
          onClick={() => setOpenCreateZone(true)}
        >
          <Pentagon className="h-4 w-4" />
          {t("forms.actions.newZone")}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              className="rounded-s-none border-s border-primary-foreground/25 px-2"
              aria-label={t("buttons.moreCreateOptions")}
            >
              <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-44">
            <DropdownMenuItem onSelect={() => setOpenCreateZone(true)}>
              <Pentagon className="h-4 w-4" />
              {t("forms.actions.newZone")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setOpenCreateCity(true)}>
              <Building2 className="h-4 w-4" />
              {t("forms.actions.newCity")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setOpenCreateDistrict(true)}>
              <MapPin className="h-4 w-4" />
              {t("forms.actions.newDistrict")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ZoneFormDialog open={openCreateZone} onOpenChange={setOpenCreateZone} />
      <CreateCity open={openCreateCity} onOpenChange={setOpenCreateCity} />
      <CreateDistrict
        open={openCreateDistrict}
        onOpenChange={setOpenCreateDistrict}
      />
    </>
  );
}
