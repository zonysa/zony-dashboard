"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { branchColumns } from "@/components/tables/columns/branches-columns";
import { DataTable } from "@/components/tables/data-table";
import { DollarSign, User } from "lucide-react";
import DataItem from "@/components/ui/DataItem";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import {
  useGetPartner,
  useGetPartnerBranches,
  useUpdatePartner,
} from "@/lib/hooks/usePartner";
import { useTranslation } from "@/lib/hooks/useTranslation";
import { PageContainer } from "@/components/PageContainer";
import {
  CreatePartnerRequest,
  PartnerDetails,
  partnerStatusSchema,
} from "@/lib/schema/partner.schema";

// The codes the partner create form stores in bank_name
// (src/forms/partners/BankAccountStep.tsx), labelled by partners.banks.*.
const BANK_CODES = [
  "snb",
  "rajhi",
  "riyad",
  "bsf",
  "sabb",
  "anb",
  "alinma",
  "albilad",
  "aljazira",
  "sib",
  "other",
] as const;

// The backend's limits on PATCH /partners/{id} (app/core/schemas/partner.py).
const LIMITS = {
  name: { min: 2, max: 50 },
  bank_holder_name: { max: 50 },
  bank_account_number: { max: 20 },
  IBAN: { max: 34 },
};

const formFromPartner = (p?: PartnerDetails) => ({
  name: p?.name ?? "",
  status: p?.status ?? "",
  bankName: p?.bank_name ?? "",
  bankHolderName: p?.bank_holder_name ?? "",
  accountNumber: p?.bank_account_number ?? "",
  iban: p?.IBAN ?? "",
  payoutPerParcel: p?.payout_per_parcel?.toString() ?? "",
});

type FormData = ReturnType<typeof formFromPartner>;
type Section = "partnerInfo" | "paymentInfo" | "financial";

function PartnerDetailsPage() {
  const { t, isRTL } = useTranslation();

  const params = useParams();
  const partnerId = params.id as string;

  const { data: partnerRes } = useGetPartner(partnerId);
  const partner = partnerRes?.partner;
  const { data: branches } = useGetPartnerBranches(partnerId);
  const updatePartnerMutation = useUpdatePartner();

  const filterConfigs = [
    {
      key: "city",
      label: t("table.city"),
      placeholder: t("table.allCities"),
    },
    {
      key: "zone",
      label: t("table.zone"),
      placeholder: t("table.allZones"),
    },
    {
      key: "district",
      label: t("table.district"),
      placeholder: t("table.allDistricts"),
    },
    {
      key: "status",
      label: t("table.status"),
      placeholder: t("table.allStatus"),
    },
  ];

  const [editStates, setEditStates] = useState<Record<Section, boolean>>({
    partnerInfo: false,
    paymentInfo: false,
    financial: false,
  });

  const [formData, setFormData] = useState<FormData>(formFromPartner());

  // Fill the form once the partner loads (and again after a save refetches).
  useEffect(() => {
    if (partner) setFormData(formFromPartner(partner));
  }, [partner]);

  const openEdit = (section: Section) =>
    setEditStates((prev) => ({ ...prev, [section]: true }));
  const closeEdit = (section: Section) =>
    setEditStates((prev) => ({ ...prev, [section]: false }));

  const updateFormData = (field: keyof FormData, value: string) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  const tooLong = (value: string, max: number) => value.length > max;

  const handleSave = (section: Section) => {
    if (!partner) return;
    const data: Partial<CreatePartnerRequest> = {};
    // Only changed fields are sent: the backend's uniqueness checks (name,
    // bank holder, account number, IBAN) don't exclude this partner on
    // update, so resending an unchanged value is rejected as "in use".
    const changed = <K extends keyof CreatePartnerRequest>(
      key: K,
      value: CreatePartnerRequest[K],
    ) => {
      if (value !== partner[key as keyof PartnerDetails]) data[key] = value;
    };

    if (section === "partnerInfo") {
      const name = formData.name.trim();
      if (name.length < LIMITS.name.min || name.length > LIMITS.name.max) {
        toast.error(
          t("detailPages.messages.nameLength", {
            min: LIMITS.name.min,
            max: LIMITS.name.max,
          }),
        );
        return;
      }
      changed("name", name);
      if (formData.status) {
        changed(
          "status",
          formData.status as CreatePartnerRequest["status"],
        );
      }
    }

    if (section === "paymentInfo") {
      const holder = formData.bankHolderName.trim();
      const account = formData.accountNumber.trim();
      const iban = formData.iban.replace(/\s/g, "").toUpperCase();
      if (
        tooLong(holder, LIMITS.bank_holder_name.max) ||
        tooLong(account, LIMITS.bank_account_number.max) ||
        tooLong(iban, LIMITS.IBAN.max)
      ) {
        toast.error(t("detailPages.messages.bankFieldsTooLong"));
        return;
      }
      changed("bank_name", formData.bankName);
      changed("bank_holder_name", holder);
      changed("bank_account_number", account);
      changed("IBAN", iban);
    }

    if (section === "financial") {
      const payout = Number(formData.payoutPerParcel);
      if (!Number.isInteger(payout) || payout < 0) {
        toast.error(t("detailPages.messages.payoutInvalid"));
        return;
      }
      changed("payout_per_parcel", payout);
    }

    if (Object.keys(data).length === 0) {
      closeEdit(section);
      return;
    }
    updatePartnerMutation.mutate(
      { id: partnerId, data },
      { onSuccess: () => closeEdit(section) },
    );
  };

  const handleCancel = (section: Section) => {
    if (partner) setFormData(formFromPartner(partner));
    closeEdit(section);
  };

  const bankLabel = (code: string) =>
    code ? t(`partners.banks.${code}`, { defaultValue: code }) : "N/A";

  // A bank saved outside the list (e.g. a full name from an older form) is
  // kept as an option so the select doesn't come up blank.
  const bankOptions = [
    ...BANK_CODES.map((code) => ({ value: code, label: bankLabel(code) })),
    ...(partner?.bank_name &&
    !(BANK_CODES as readonly string[]).includes(partner.bank_name)
      ? [{ value: partner.bank_name, label: partner.bank_name }]
      : []),
  ];

  const statusOptions = partnerStatusSchema.options.map((status) => ({
    value: status,
    label: t(`status.${status.toLowerCase()}`, { defaultValue: status }),
  }));

  const sectionButtons = (section: Section) => (
    <div className="flex gap-2">
      {editStates[section] ? (
        <>
          <Button
            onClick={() => handleSave(section)}
            variant="default"
            disabled={updatePartnerMutation.isPending}
          >
            {t("detailPages.buttons.saveChanges")}
          </Button>
          <Button onClick={() => handleCancel(section)} variant="outline">
            {t("detailPages.buttons.cancel")}
          </Button>
        </>
      ) : (
        <Button onClick={() => openEdit(section)} variant="outline">
          {t("detailPages.buttons.edit")}
        </Button>
      )}
    </div>
  );

  return (
    <PageContainer size="xl" className="flex flex-col gap-6 py-10">
      {/* Radix Tabs defaults to dir="ltr" and sets it as an attribute, which
          the global RTL CSS honours — so pass the page direction explicitly. */}
      <Tabs
        defaultValue="info"
        dir={isRTL ? "rtl" : "ltr"}
        className="w-full gap-6"
      >
        <TabsList className="px-6 bg-transparent">
          <div className="w-full flex justify-start bg-gray-50 px-2 py-2 gap-2 rounded-[10px] overflow-x-auto">
            <TabsTrigger value="info">
              {t("detailPages.tabs.partnerInfo")}
            </TabsTrigger>
            <TabsTrigger value="pudos">
              {t("detailPages.tabs.pudos")}
            </TabsTrigger>
          </div>
        </TabsList>

        <TabsContent className="w-full" value="info">
          {/* Partner Info */}
          <Card className="flex flex-col sm:flex-row border-0 border-b rounded-none shadow-none px-6">
            <DataItem
              isHeading={true}
              label={t("detailPages.sections.partnerInfo")}
              value={t("detailPages.sections.partnerInfoDescription")}
              icon={User}
              iconClassName="text-black"
            />
            <CardContent className="w-full sm:w-2/4 flex-1 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <DataItem
                  label={t("detailPages.labels.name")}
                  value={
                    editStates.partnerInfo
                      ? formData.name
                      : partner?.name || "N/A"
                  }
                  isEditable={editStates.partnerInfo}
                  onChange={(value) => updateFormData("name", value)}
                />
                <DataItem
                  label={t("detailPages.labels.status")}
                  value={
                    editStates.partnerInfo
                      ? formData.status
                      : partner?.status
                        ? t(`status.${partner.status.toLowerCase()}`, {
                            defaultValue: partner.status,
                          })
                        : "N/A"
                  }
                  type="select"
                  selectOptions={statusOptions}
                  isEditable={editStates.partnerInfo}
                  onChange={(value) => updateFormData("status", value)}
                />
              </div>
            </CardContent>
            {sectionButtons("partnerInfo")}
          </Card>

          {/* Representative Person: read-only here. The name and phone
              belong to the representative's user account, which PATCH
              /partners/{id} can't change. */}
          <Card className="flex flex-col sm:flex-row border-0 border-b rounded-none shadow-none px-6">
            <DataItem
              isHeading={true}
              label={t("detailPages.sections.representativePerson")}
              value={t("detailPages.sections.represenativePersonDescription")}
              icon={User}
              iconClassName="text-black"
            />
            <CardContent className="w-full sm:w-2/4 flex-1 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <DataItem
                  label={t("detailPages.labels.name")}
                  value={partner?.representative_name || "N/A"}
                />
                <div dir="ltr" className="text-start">
                  <DataItem
                    label={t("detailPages.labels.phoneNumber")}
                    value={partner?.representative_phone_number || "N/A"}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payment Information */}
          <Card className="flex flex-col sm:flex-row border-0 border-b rounded-none shadow-none px-6">
            <DataItem
              isHeading={true}
              label={t("detailPages.sections.paymentInformation")}
              value={t("detailPages.sections.paymentInformationDescription")}
              icon={DollarSign}
              iconClassName="text-black"
            />
            <CardContent className="flex-1 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <DataItem
                  label={t("detailPages.labels.bankName")}
                  value={
                    editStates.paymentInfo
                      ? formData.bankName
                      : bankLabel(partner?.bank_name ?? "")
                  }
                  type="select"
                  selectOptions={bankOptions}
                  placeholder={t("forms.placeholders.selectBank")}
                  isEditable={editStates.paymentInfo}
                  onChange={(value) => updateFormData("bankName", value)}
                />
                <DataItem
                  label={t("detailPages.labels.accountNumber")}
                  value={
                    editStates.paymentInfo
                      ? formData.accountNumber
                      : partner?.bank_account_number || "N/A"
                  }
                  ltr
                  isEditable={editStates.paymentInfo}
                  onChange={(value) => updateFormData("accountNumber", value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <DataItem
                  label={t("detailPages.labels.iban")}
                  value={
                    editStates.paymentInfo
                      ? formData.iban
                      : partner?.IBAN || "N/A"
                  }
                  ltr
                  isEditable={editStates.paymentInfo}
                  onChange={(value) => updateFormData("iban", value)}
                />
                <DataItem
                  label={t("forms.fields.accountHolderName")}
                  value={
                    editStates.paymentInfo
                      ? formData.bankHolderName
                      : partner?.bank_holder_name || "N/A"
                  }
                  isEditable={editStates.paymentInfo}
                  onChange={(value) => updateFormData("bankHolderName", value)}
                />
              </div>
            </CardContent>
            {sectionButtons("paymentInfo")}
          </Card>

          {/* Financial Overview */}
          <Card className="flex flex-col sm:flex-row border-0 border-b rounded-none shadow-none px-6">
            <DataItem
              isHeading={true}
              label={t("detailPages.sections.financialOverview")}
              value={t("detailPages.sections.financialOverviewDescription")}
              icon={DollarSign}
              iconClassName="text-black"
            />
            <CardContent className="flex-1 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <DataItem
                  label={t("detailPages.labels.payoutPerParcel")}
                  value={
                    editStates.financial
                      ? formData.payoutPerParcel
                      : `${partner?.payout_per_parcel ?? 0} ${partner?.currency ?? ""}`.trim()
                  }
                  type="number"
                  isEditable={editStates.financial}
                  onChange={(value) => updateFormData("payoutPerParcel", value)}
                />
              </div>
            </CardContent>
            {sectionButtons("financial")}
          </Card>
        </TabsContent>

        <TabsContent className="w-full px-6" value="pudos">
          <div className="w-full">
            <DataTable
              columns={branchColumns()}
              data={branches?.pudos || []}
              enableFiltering={true}
              filterConfigs={filterConfigs}
              enableGlobalSearch={true}
              searchPlaceholder={t("table.search")}
            />
          </div>
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}

export default PartnerDetailsPage;
