"use client";

import { useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Copy, Download, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import DataItem from "@/components/ui/DataItem";
import { useTranslation } from "@/lib/hooks/useTranslation";

// The QR encodes the PUDO id only, so the scanner app resolves everything else.
export function PudoQrCard({ pudoId, name }: { pudoId: string; name?: string }) {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const download = () => {
    const url = canvasRef.current?.toDataURL("image/png");
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = `pudo-${name || pudoId}-qr.png`.replace(/\s+/g, "-");
    a.click();
  };

  const copy = () => {
    canvasRef.current?.toBlob(async (blob) => {
      try {
        if (!blob) throw new Error("no image");
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob }),
        ]);
        toast.success(t("detailPages.messages.qrCopied"));
      } catch {
        toast.error(t("detailPages.messages.qrCopyFailed"));
      }
    }, "image/png");
  };

  return (
    <Card className="flex flex-col sm:flex-row border-0 border-b rounded-none shadow-none px-6">
      <DataItem
        isHeading={true}
        label={t("detailPages.messages.qrTitle")}
        value={t("detailPages.messages.qrDescription")}
        icon={QrCode}
        iconClassName="text-black"
      />
      <CardContent className="w-full sm:w-2/4 flex-1 flex flex-col items-start gap-3">
        {/* Drawn at 512px for a sharp download, shown smaller. */}
        <QRCodeCanvas
          ref={canvasRef}
          value={pudoId}
          size={512}
          marginSize={2}
          level="M"
          style={{ width: 192, height: 192 }}
        />
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={copy}>
            <Copy className="size-4" />
            {t("detailPages.messages.qrCopy")}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={download}>
            <Download className="size-4" />
            {t("detailPages.messages.qrDownload")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
