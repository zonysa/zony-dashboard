"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import DataItem from "@/components/ui/DataItem";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useGetParcelByTrackingNumber,
  useGetParcelMessages,
  useGetParcelTracking,
  useResendParcelMessage,
} from "@/lib/hooks/useParcel";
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
import {
  ArrowRight,
  Box,
  Clock,
  MessageSquare,
  Package,
  Printer,
  Send,
  Store,
  Truck,
  User,
} from "lucide-react";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { useTranslation } from "@/lib/hooks/useTranslation";
import { Can } from "@/components/auth/Can";
import { Permission } from "@/lib/rbac/permissions";
import { PageContainer } from "@/components/PageContainer";
import { ParcelTrackingTimeline } from "@/components/parcels/ParcelTrackingTimeline";
import { CustomerMessages } from "@/components/parcels/CustomerMessages";
import { usePermissions } from "@/lib/hooks/usePermissions";
import { ReceiveParcelButton } from "@/components/parcels/ReceiveParcelButton";
import { AssignCourierButton } from "@/components/parcels/AssignCourierButton";
import { AssignParcelCourierDialog } from "@/components/parcels/AssignParcelCourierDialog";
import { pudoAssignAvailability } from "@/lib/parcels/courierAssignment";

// Helper function to format date
const formatDate = (dateString: string | null) => {
  if (!dateString) return "N/A";
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

// Helper function to format datetime
const formatDateTime = (dateString: string | null) => {
  if (!dateString) return "N/A";
  const date = new Date(dateString);
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function Page() {
  const params = useParams();
  const trackingNumber = (params.trackingNumber as string) || "";

  const { t, isRTL } = useTranslation();
  const { data: parcel } = useGetParcelByTrackingNumber(trackingNumber);
  const parcelData = parcel?.parcel;
  const parcelId = parcelData?.id ? String(parcelData.id) : "";
  const {
    data: tracking,
    isLoading: isTrackingLoading,
    isError: isTrackingError,
  } = useGetParcelTracking(parcelId, !!parcelId);
  // Gate the fetch, not just the tab: the endpoint 403s for other roles.
  const { hasPermission, hasRole } = usePermissions();
  const canViewMessages = hasPermission(Permission.VIEW_PARCEL_MESSAGES);
  const {
    data: messages,
    isLoading: isMessagesLoading,
    isError: isMessagesError,
  } = useGetParcelMessages(parcelId, !!parcelId && canViewMessages);
  const resendMessage = useResendParcelMessage(parcelId);
  const [assignCourierOpen, setAssignCourierOpen] = useState(false);

  // Handle missing tracking number after all hooks are called
  if (!trackingNumber) {
    notFound();
  }

  return (
    <PageContainer size="xl" className="flex flex-col gap-6 py-10">
      <div className="flex w-full items-center justify-between px-6">
        <h1 className="text-lg font-semibold">
          {parcelData?.tracking_number || t("detailPages.tabs.parcelInfo")}
        </h1>
        <Can do={Permission.PRINT_PARCELS}>
          <Button asChild variant="outline">
            <Link href={`/parcels/${trackingNumber}/waybill`}>
              <Printer className="h-4 w-4" />
              {t("waybill.printWaybill")}
            </Link>
          </Button>
        </Can>
      </div>
      {/* Radix Tabs defaults to dir="ltr" and sets it as an attribute, which
          the global RTL CSS honours — so pass the page direction explicitly. */}
      <Tabs defaultValue="info" dir={isRTL ? "rtl" : "ltr"} className="w-full">
        <TabsList className="flex justify-start bg-transparent px-6 gap-2">
          <div className="w-full flex justify-start bg-gray-50 px-2 py-2 gap-2 rounded-[10px] overflow-x-auto">
            <TabsTrigger value="info">{t("detailPages.tabs.parcelInfo")}</TabsTrigger>
            <Can do={Permission.TRACK_PARCELS}>
              <TabsTrigger value="tracking">{t("detailPages.tabs.parcelTracking")}</TabsTrigger>
            </Can>
            <Can do={Permission.VIEW_PARCEL_MESSAGES}>
              <TabsTrigger value="messages">{t("detailPages.tabs.customerMessages")}</TabsTrigger>
            </Can>
          </div>
        </TabsList>
        <TabsContent value="info" className=" py-10">
          <div className="flex flex-col gap-6">
            {/* Tracking Information Card */}
            <Card className="flex flex-col sm:flex-row border-0 border-b px-6 rounded-none shadow-none">
              <DataItem
                isHeading={true}
                label={t("detailPages.sections.trackingInformation")}
                value={t("detailPages.sections.trackingInformationDescription")}
                icon={Package}
              />
              <CardContent className="flex-1 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <DataItem
                    label={t("detailPages.labels.trackingNumber")}
                    value={parcelData?.tracking_number || "N/A"}
                  />
                  <DataItem
                    label={t("detailPages.labels.barcode")}
                    value={parcelData?.barcode || "N/A"}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <DataItem
                    label={t("detailPages.labels.client")}
                    value={parcelData?.client_name || "N/A"}
                  />
                  <DataItem
                    label={t("detailPages.labels.deliveryMethod")}
                    value={parcelData?.delivery_method?.replace(/_/g, " ") || "N/A"}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <DataItem
                    label={t("detailPages.labels.shipmentDate")}
                    value={formatDate(parcelData?.created_at || null)}
                  />
                  <DataItem
                    label={t("detailPages.labels.receivingCode")}
                    value={parcelData?.receiving_code || "N/A"}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Delivery Timeline Card */}
            <Card className="flex flex-col sm:flex-row border-0 border-b px-6 rounded-none shadow-none">
              <DataItem
                isHeading={true}
                label={t("detailPages.sections.deliveryTimeline")}
                value={t("detailPages.sections.deliveryTimelineDescription")}
                icon={Clock}
              />
              <CardContent className="flex-1 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <DataItem
                    label={t("detailPages.labels.currentStatus")}
                    value={parcelData?.status?.replace(/_/g, " ") || "N/A"}
                  />
                  <DataItem
                    label={t("detailPages.labels.pickupPeriod")}
                    value={parcelData?.pickup_period ? `${parcelData.pickup_period} days` : "N/A"}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <DataItem
                    label={t("detailPages.labels.receivingDate")}
                    value={formatDateTime(parcelData?.receiving_date || null)}
                  />
                  <DataItem
                    label={t("detailPages.labels.deliveringDate")}
                    value={formatDateTime(parcelData?.delivering_date || null)}
                  />
                </div>

                {parcelData?.delivery_address && (
                  <>
                    <DataItem
                      label={t("detailPages.labels.deliveryAddress")}
                      value={parcelData.delivery_address.short_address || "N/A"}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <DataItem
                        label={t("detailPages.labels.deliveryDate")}
                        value={formatDate(parcelData.delivery_address.date)}
                      />
                      <DataItem
                        label={t("detailPages.labels.deliveryTime")}
                        value={`${parcelData.delivery_address.from_time} - ${parcelData.delivery_address.to_time}`}
                      />
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Parcel Content Card */}
            {parcelData?.content && (
              <Card className="flex flex-col sm:flex-row border-0 border-b px-6 rounded-none shadow-none">
                <DataItem
                  isHeading={true}
                  label={t("detailPages.sections.parcelContent")}
                  value={t("detailPages.sections.parcelContentDescription")}
                  icon={Box}
                />
                <CardContent className="flex-1 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <DataItem
                      label={t("detailPages.labels.description")}
                      value={parcelData.content.description || "N/A"}
                    />
                    <DataItem
                      label={t("detailPages.labels.size")}
                      value={
                        parcelData.content.size
                          ? t(`forms.options.parcelSize.${parcelData.content.size}`)
                          : "N/A"
                      }
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <DataItem
                      label={t("detailPages.labels.quantity")}
                      value={
                        parcelData.content.quantity != null
                          ? String(parcelData.content.quantity)
                          : "N/A"
                      }
                    />
                    <DataItem
                      label={t("detailPages.labels.weight")}
                      value={
                        parcelData.content.weight != null
                          ? `${parcelData.content.weight} kg`
                          : "N/A"
                      }
                    />
                  </div>
                  {parcelData.content.dimensions && (
                    <DataItem
                      label={t("detailPages.labels.dimensions")}
                      value={`${parcelData.content.dimensions.length} x ${parcelData.content.dimensions.width} x ${parcelData.content.dimensions.height} ${parcelData.content.dimensions.unit || "cm"}`}
                    />
                  )}
                </CardContent>
              </Card>
            )}

            {/* Sender Card */}
            <Card className="flex flex-col sm:flex-row border-0 border-b px-6 rounded-none shadow-none">
              <DataItem
                isHeading={true}
                label={t("detailPages.sections.sender")}
                value={t("detailPages.sections.senderDescription")}
                icon={Store}
              />
              <CardContent className="flex-1 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <DataItem
                    label={t("detailPages.labels.senderName")}
                    value={parcelData?.client_name || "N/A"}
                    valueClassName="text-primary"
                  />
                  <DataItem
                    label={t("detailPages.labels.senderPhoneNumber")}
                    value={parcelData?.sender?.personal.phone_number || "N/A"}
                  />
                </div>
                {parcelData?.sender?.location && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <DataItem
                      label={t("detailPages.labels.address")}
                      value={parcelData.sender.location.address || "N/A"}
                    />
                    <DataItem
                      label={t("detailPages.labels.city")}
                      value={parcelData.sender.location.city || "N/A"}
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Receiver Card */}
            <Card className="flex flex-col sm:flex-row border-0 border-b px-6 rounded-none shadow-none">
              <DataItem
                isHeading={true}
                label={t("detailPages.sections.receiver")}
                value={t("detailPages.sections.receiverDescription")}
                icon={User}
              />
              <CardContent className="flex-1 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <DataItem
                    label={t("detailPages.labels.receiverName")}
                    value={parcelData?.customer_name || "N/A"}
                    valueClassName="text-primary"
                  />
                  <DataItem
                    label={t("detailPages.labels.receiverPhoneNumber")}
                    value={parcelData?.customer_phone_number || "N/A"}
                  />
                </div>
                {parcelData?.receiver?.location && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <DataItem
                      label={t("detailPages.labels.address")}
                      value={parcelData.receiver.location.address || "N/A"}
                    />
                    <DataItem
                      label={t("detailPages.labels.city")}
                      value={parcelData.receiver.location.city || "N/A"}
                    />
                  </div>
                )}
                {parcelData?.customer_id && (
                  <DataItem
                    label={t("detailPages.labels.customerId")}
                    value={parcelData.customer_id}
                  />
                )}
              </CardContent>
            </Card>

            {/* Courier Card */}
            <Card className="flex flex-col sm:flex-row border-0 border-b px-6 rounded-none shadow-none">
              <DataItem
                isHeading={true}
                label={t("detailPages.sections.courier")}
                value={t("detailPages.sections.courierDescription")}
                icon={Truck}
              />
              <CardContent className="flex-1 space-y-3">
                {parcelData && (
                  <Can
                    do={[
                      Permission.ASSIGN_PARCELS,
                      Permission.MANAGE_WAREHOUSE,
                    ]}
                  >
                    <div className="flex justify-end">
                      <AssignCourierButton
                        availability={pudoAssignAvailability(
                          parcelData.status,
                          parcelData.courier_id,
                          {
                            isAdmin: hasRole("admin"),
                            canAssign: hasPermission(Permission.ASSIGN_PARCELS),
                          },
                        )}
                        onClick={() => setAssignCourierOpen(true)}
                      />
                    </div>
                  </Can>
                )}
                {parcelData?.courier_name ||
                parcelData?.courier_phone_number ||
                parcelData?.courier_email ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <DataItem
                      label={t("detailPages.labels.courierName")}
                      value={parcelData?.courier_name || "N/A"}
                    />
                    <DataItem
                      label={t("detailPages.labels.courierPhoneNumber")}
                      value={parcelData?.courier_phone_number || "N/A"}
                    />
                    <DataItem
                      label={t("detailPages.labels.courierEmail")}
                      value={parcelData?.courier_email || "N/A"}
                    />
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground py-4">
                    {t("detailPages.messages.noCourierAssigned")}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* PUDO Card */}
            {parcelData?.pudo_id && (
              <Card className="flex flex-col sm:flex-row sm:items-center px-6 border-0 border-b rounded-none shadow-none">
                <DataItem
                  isHeading={true}
                  label={t("detailPages.sections.pickupPoint")}
                  value={t("detailPages.sections.pickupPointDescription")}
                  icon={Store}
                  iconClassName="text-primary"
                />
                <CardContent className="flex-1">
                  <div className="px-4 py-4">
                    <div className="flex flex-col gap-4">
                      <div className="text-center text-gray-600 text-sm">
                        {t("detailPages.messages.needMoreTime")}
                      </div>
                      <div className="text-center text-gray-500 text-xs">
                        {t("detailPages.messages.extendReceiptTime")}
                      </div>
                    </div>
                  </div>
                </CardContent>
                <Link
                  href={`/pudos/${parcelData.pudo_id}`}
                  className="w-full sm:w-1/4 bg-primary hover:bg-primary/80 py-2 text-center text-white rounded-md text-sm font-medium transition-colors"
                >
                  {t("detailPages.buttons.viewPickupPoint")}
                </Link>
              </Card>
            )}
            {/* Receive at PUDO: the courier dropped it, the shop confirms */}
            {parcelData?.status === "waiting_confirmation" && (
              <Can do={Permission.RECEIVE_PARCELS}>
                <Card className="flex flex-col sm:flex-row sm:items-center px-6 border-0 border-b rounded-none shadow-none">
                  <DataItem
                    isHeading={true}
                    label={t("parcelReceive.title")}
                    value={t("parcelReceive.description")}
                    icon={Store}
                    iconClassName="text-primary"
                  />
                  <CardContent className="flex-1 flex justify-end">
                    <ReceiveParcelButton parcelId={parcelId} />
                  </CardContent>
                </Card>
              </Can>
            )}
            {/* Extension Request Card */}
            <Card className="flex flex-col sm:flex-row sm:items-center px-6 border-0 border-b rounded-none shadow-none">
              <DataItem
                isHeading={true}
                label={t("detailPages.sections.extensionRequest")}
                value={t("detailPages.sections.extensionRequestDescription")}
                icon={ArrowRight}
                iconClassName="text-primary"
              />
              <CardContent className="flex-1">
                <div className="px-4 py-4">
                  <div className="flex flex-col gap-4">
                    <div className="text-center text-gray-600 text-sm">
                      {t("detailPages.messages.needMoreTime")}
                    </div>
                    <div className="text-center text-gray-500 text-xs">
                      {t("detailPages.messages.extendReceiptTime")}
                    </div>
                  </div>
                </div>
              </CardContent>
              <Button className="w-full sm:w-1/4 bg-primary hover:bg-primary/80 py-2 text-white rounded-md text-sm font-medium transition-colors">
                {t("detailPages.buttons.extensionRequest")}
              </Button>
            </Card>
          </div>
        </TabsContent>
        <Can do={Permission.TRACK_PARCELS}>
          <TabsContent value="tracking" className="py-10 px-6">
            <Card className="flex flex-col sm:flex-row border-0 border-b px-6 rounded-none shadow-none">
              <DataItem
                isHeading={true}
                label={t("parcelTracking.title")}
                value={t("parcelTracking.subtitle")}
                icon={Clock}
              />
              <CardContent className="flex-1">
                <ParcelTrackingTimeline
                  events={tracking?.events ?? []}
                  isLoading={isTrackingLoading}
                  isError={isTrackingError}
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Can>
        <Can do={Permission.VIEW_PARCEL_MESSAGES}>
          <TabsContent value="messages" className="py-10 px-6">
            <Card className="flex flex-col sm:flex-row border-0 border-b px-6 rounded-none shadow-none">
              <DataItem
                isHeading={true}
                label={t("customerMessages.title")}
                value={t("customerMessages.subtitle")}
                icon={MessageSquare}
              />
              <CardContent className="min-w-0 flex-1 space-y-4">
                <Can do={Permission.RESEND_PARCEL_MESSAGES}>
                  <div className="flex justify-end">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!parcelId || resendMessage.isPending}
                        >
                          <Send className="h-4 w-4" />
                          {t("customerMessages.resend.button")}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>
                            {t("customerMessages.resend.confirmTitle")}
                          </AlertDialogTitle>
                          <AlertDialogDescription>
                            {t("customerMessages.resend.confirmDescription", {
                              status: parcelData?.status
                                ? t(`customerMessages.purposes.${parcelData.status}`, {
                                    defaultValue: parcelData.status.replace(/_/g, " "),
                                  })
                                : "",
                            })}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>
                            {t("customerMessages.resend.cancel")}
                          </AlertDialogCancel>
                          <AlertDialogAction onClick={() => resendMessage.mutate()}>
                            {t("customerMessages.resend.confirm")}
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </Can>
                <CustomerMessages
                  messages={messages?.messages ?? []}
                  isLoading={isMessagesLoading}
                  isError={isMessagesError}
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Can>
      </Tabs>
      {parcelData && assignCourierOpen && (
        <AssignParcelCourierDialog
          parcelId={String(parcelData.id)}
          barcode={parcelData.barcode}
          currentCourierId={parcelData.courier_id}
          onClose={() => setAssignCourierOpen(false)}
        />
      )}
    </PageContainer>
  );
}
