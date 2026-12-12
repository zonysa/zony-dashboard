"use client";

import { PackageCheck } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useReceiveParcelAtPudo } from "@/lib/hooks/useParcel";
import { useTranslation } from "@/lib/hooks/useTranslation";

// The shop confirms a courier's drop. Texting the customer their receiving
// code is a side effect of the status change, so it asks first.
export function ReceiveParcelButton({ parcelId }: { parcelId: string }) {
  const { t } = useTranslation();
  const receive = useReceiveParcelAtPudo();

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" disabled={receive.isPending}>
          <PackageCheck className="size-4" />
          {t("parcelReceive.button")}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("parcelReceive.confirmTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("parcelReceive.confirmDescription")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("parcelReceive.cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={() => receive.mutate(parcelId)}>
            {t("parcelReceive.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
