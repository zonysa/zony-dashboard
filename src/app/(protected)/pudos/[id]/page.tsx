"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { DataTable } from "@/components/tables/data-table";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { User, Store, FileStack, MapPin } from "lucide-react";
import DataItem from "@/components/ui/DataItem";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  useGetBranch,
  useGetBranchParcels,
  useGetBranchKPIs,
  useUpdateBranch,
} from "@/lib/hooks/useBranch";
import { useGetUser, useUpdateUser } from "@/lib/hooks/useUsers";
import { useParams, useRouter } from "next/navigation";
import { SectionCards } from "@/components/ui/section-cards";
import { Columns } from "@/components/tables/columns/parcels-columns";
import { Row } from "@tanstack/react-table";
import { ParcelDetails } from "@/lib/schema/parcel.schema";
import {
  Branch,
  OperatingHours,
  PUDO_STATUSES,
  PudoStatus,
  UpdateBranchRequest,
} from "@/lib/schema/branch.schema";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/lib/hooks/useTranslation";
import { StaticMap } from "@/components/ui/StaticMap";
import { PudoQrCard } from "@/components/pudos/PudoQrCard";
import { useGetCities } from "@/lib/hooks/useCity";
import { useGetZones, useGetZoneDistricts } from "@/lib/hooks/useZone";
import { PageContainer } from "@/components/PageContainer";
import { Can } from "@/components/auth/Can";
import { Permission } from "@/lib/rbac/permissions";

const CoordinatePickerDialog = dynamic(
  () =>
    import("@/components/CoordinatePickerDialog").then(
      (mod) => mod.CoordinatePickerDialog,
    ),
  { ssr: false },
);

const DAYS = [
  "saturday",
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
] as const;

const CLOSED_DAY = { enabled: false, from: "09:00", to: "17:00", breakHour: "" };

// The backend's limits on PATCH /pudos/{id} (app/core/schemas/pudo.py).
const NAME_MIN = 2;
const NAME_MAX = 30;
const ADDRESS_MAX = 100;

// Every day present, in week order, so the editor has a row for each.
const normalizeHours = (hours?: OperatingHours | null): OperatingHours =>
  Object.fromEntries(
    DAYS.map((day) => [day, { ...CLOSED_DAY, ...(hours?.[day] ?? {}) }]),
  );

const formFromBranch = (pudo?: Branch) => ({
  name: pudo?.name ?? "",
  status: pudo?.status ?? "",
  location: pudo?.address ?? "",
  cityId: pudo?.city_id?.toString() ?? "",
  zoneId: pudo?.zone_id?.toString() ?? "",
  districtId: pudo?.district_id?.toString() ?? "",
  lat: pudo?.coordinates?.latitude ?? 0,
  lng: pudo?.coordinates?.longitude ?? 0,
  hours: normalizeHours(pudo?.oprating_hours),
});

function BranchDetails() {
  const { t, isRTL } = useTranslation();
  const params = useParams();
  const branchId = params.id as string;
  const { data: branch } = useGetBranch(branchId);
  const {
    data: parcels,
    isLoading,
    isError,
    error,
  } = useGetBranchParcels(branchId);
  const { data: kpiData, isLoading: kpiLoading } = useGetBranchKPIs(branchId);

  // 0,0 is the backend's "never set", not a real PUDO location.
  const savedCoords = branch?.pudo?.coordinates;
  const savedLocation =
    savedCoords?.latitude && savedCoords?.longitude
      ? { lat: savedCoords.latitude, lng: savedCoords.longitude }
      : null;

  // Edit states
  const [editStates, setEditStates] = useState({
    branchInfo: false,
    location: false,
    operatingHours: false,
  });

  // Form data states
  const [formData, setFormData] = useState(formFromBranch());

  const [showCoordinatePicker, setShowCoordinatePicker] = useState(false);
  const updateBranchMutation = useUpdateBranch();

  const responsibleId = branch?.pudo?.responsible?.id;
  const { data: responsibleRes, isLoading: responsibleLoading } = useGetUser(
    responsibleId ?? "",
  );
  const responsible = responsibleRes?.user;
  const updateResponsibleMutation = useUpdateUser(responsibleId ?? "");

  const [responsibleEditing, setResponsibleEditing] = useState(false);
  const [responsibleFormData, setResponsibleFormData] = useState({
    first_name: "",
    last_name: "",
    username: "",
    email: "",
    phone_number: "",
    password: "",
  });

  useEffect(() => {
    if (responsible) {
      setResponsibleFormData({
        first_name: responsible.first_name || "",
        last_name: responsible.last_name || "",
        username: responsible.username || "",
        email: responsible.email || "",
        phone_number: responsible.phone_number || "",
        password: "",
      });
    }
  }, [responsible]);

  const handleResponsibleSave = () => {
    if (!responsibleId || !responsible) return;
    const { password, ...rest } = responsibleFormData;
    // Only send changed fields: the backend's email/username/phone
    // uniqueness checks don't exclude this user, so resending an unchanged
    // value is rejected as "already taken".
    const changed = Object.fromEntries(
      Object.entries(rest).filter(
        ([key, value]) =>
          value !== (responsible[key as keyof typeof rest] || ""),
      ),
    );
    if (password) changed.password = password;
    if (Object.keys(changed).length === 0) {
      setResponsibleEditing(false);
      return;
    }
    updateResponsibleMutation.mutate(
      changed,
      {
        onSuccess: () => {
          toast.success(t("detailPages.messages.responsibleUpdated"));
          setResponsibleEditing(false);
        },
        onError: (error) => {
          toast.error(error?.message || "Failed to update responsible person");
        },
      },
    );
  };

  const handleResponsibleCancel = () => {
    if (responsible) {
      setResponsibleFormData({
        first_name: responsible.first_name || "",
        last_name: responsible.last_name || "",
        username: responsible.username || "",
        email: responsible.email || "",
        phone_number: responsible.phone_number || "",
        password: "",
      });
    }
    setResponsibleEditing(false);
  };

  const handleCoordinatesSelect = (lat: number, lng: number) => {
    setFormData((prev) => ({ ...prev, lat, lng }));
    setShowCoordinatePicker(false);
  };

  // Conditional data fetching - only when edit mode is enabled
  const { data: citiesData } = useGetCities();
  const { data: zonesData } = useGetZones(
    formData.cityId ? { cityId: parseInt(formData.cityId) } : undefined,
  );
  const { data: districtsData } = useGetZoneDistricts(formData.zoneId);

  // Update form data when branch data is loaded
  useEffect(() => {
    if (branch?.pudo) setFormData(formFromBranch(branch.pudo));
  }, [branch]);

  const toggleEdit = (section: keyof typeof editStates) => {
    setEditStates((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const closeEdit = (section: keyof typeof editStates) =>
    setEditStates((prev) => ({ ...prev, [section]: false }));

  const save = (section: keyof typeof editStates, data: UpdateBranchRequest) => {
    if (Object.keys(data).length === 0) {
      closeEdit(section);
      return;
    }
    updateBranchMutation.mutate(
      { id: branchId, data },
      { onSuccess: () => closeEdit(section) },
    );
  };

  const handleSave = (section: keyof typeof editStates) => {
    const pudo = branch?.pudo;
    if (!pudo) return;

    if (section === "branchInfo") {
      const name = formData.name.trim();
      if (name.length < NAME_MIN || name.length > NAME_MAX) {
        toast.error(
          t("detailPages.messages.nameLength", { min: NAME_MIN, max: NAME_MAX }),
        );
        return;
      }
      const data: UpdateBranchRequest = {};
      // Only send a changed name: the backend's uniqueness check doesn't
      // exclude this PUDO on update, so resending its own name is a 409.
      if (name !== pudo.name) data.name = name;
      if (formData.status && formData.status !== pudo.status) {
        data.status = formData.status as PudoStatus;
      }
      save(section, data);
      return;
    }

    if (section === "location") {
      const address = formData.location.trim();
      if (address.length > ADDRESS_MAX) {
        toast.error(
          t("detailPages.messages.addressLength", { max: ADDRESS_MAX }),
        );
        return;
      }
      save(section, {
        address,
        city_id: Number(formData.cityId),
        zone_id: formData.zoneId ? Number(formData.zoneId) : null,
        district_id: Number(formData.districtId),
        coordinates: {
          latitude: formData.lat,
          longitude: formData.lng,
        },
      });
      return;
    }

    const incomplete = DAYS.some((day) => {
      const h = formData.hours[day];
      return h.enabled && (!h.from || !h.to);
    });
    if (incomplete) {
      toast.error(t("detailPages.messages.hoursIncomplete"));
      return;
    }
    save(section, { oprating_hours: formData.hours });
  };

  const handleCancel = (section: keyof typeof editStates) => {
    // Reset form data to original values
    if (branch?.pudo) setFormData(formFromBranch(branch.pudo));
    closeEdit(section);
  };

  const updateDay = (
    day: string,
    patch: Partial<OperatingHours[string]>,
  ) =>
    setFormData((prev) => ({
      ...prev,
      hours: { ...prev.hours, [day]: { ...prev.hours[day], ...patch } },
    }));

  // Convert API data to select options. The saved city/district is added
  // when the list leaves it out (cities are capitals only, districts are
  // per-zone), so the current value still shows instead of a blank.
  const withSaved = (
    options: { value: string; label: string }[],
    savedId: number | undefined,
    savedLabel: string | undefined,
    selected: string,
  ) =>
    savedId != null &&
    selected === String(savedId) &&
    !options.some((o) => o.value === selected)
      ? [...options, { value: selected, label: savedLabel ?? `#${savedId}` }]
      : options;

  const cityOptions = withSaved(
    citiesData?.cities?.map((city) => ({
      value: city.id?.toString() || "",
      label: city.name,
    })) || [],
    branch?.pudo?.city_id,
    branch?.pudo?.city_name,
    formData.cityId,
  );

  const zoneOptions =
    zonesData?.zones?.map((zone) => ({
      value: zone.id.toString(),
      label: zone.name,
    })) || [];

  const districtOptions = withSaved(
    districtsData?.districts?.map((district) => ({
      value: district.id?.toString() || "",
      label: district.name,
    })) || [],
    branch?.pudo?.district_id,
    branch?.pudo?.district_name,
    formData.districtId,
  );

  const statusOptions = PUDO_STATUSES.map((status) => ({
    value: status,
    label: t(`status.${status}`),
  }));

  const updateFormData = (
    field: "name" | "status" | "location" | "cityId" | "zoneId" | "districtId",
    value: string,
  ) => {
    setFormData((prev) => {
      const newData = {
        ...prev,
        [field]: value,
      };

      // Reset dependent fields when city or zone changes
      if (field === "cityId") {
        newData.zoneId = "";
        newData.districtId = "";
      } else if (field === "zoneId") {
        newData.districtId = "";
      }

      return newData;
    });
  };

  const filterConfigs = [
    {
      key: "city_name",
      label: t("table.city"),
      placeholder: t("table.allCities"),
    },
    {
      key: "zone_name",
      label: t("table.zone"),
      placeholder: t("table.allZones"),
    },
    {
      key: "client_name",
      label: t("table.client"),
      placeholder: t("table.allClients") || "All Clients",
    },
    {
      key: "status",
      label: t("table.status"),
      placeholder: t("table.allStatus"),
    },
  ];

  const router = useRouter();
  const handleRowClick = (row: Row<ParcelDetails>) => {
    const trackingNumber = row.getValue("tracking_number");
    router.replace(`/parcels/${trackingNumber}`);
  };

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
            <TabsTrigger value="info">{t("detailPages.tabs.info")}</TabsTrigger>
            <TabsTrigger value="responsible">
              {t("detailPages.tabs.responsible")}
            </TabsTrigger>
            <TabsTrigger value="parcels">
              {t("detailPages.tabs.parcels")}
            </TabsTrigger>
            <TabsTrigger value="operating-hours">
              {t("detailPages.tabs.operatingHours")}
            </TabsTrigger>
            <TabsTrigger value="kpis">{t("detailPages.tabs.kpis")}</TabsTrigger>
          </div>
        </TabsList>

        <TabsContent className="flex flex-col gap-6" value="info">
          {/* Branch Info Card */}
          <Card className="flex flex-col sm:flex-row border-0 border-b rounded-none shadow-none px-6">
            <DataItem
              isHeading={true}
              label={t("detailPages.sections.branchInfo")}
              value={t("detailPages.sections.branchInfoDescription")}
              icon={Store}
              iconClassName="text-black"
            />
            <CardContent className="w-full sm:w-2/4 flex-1 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <DataItem
                  label={t("detailPages.labels.name")}
                  value={
                    editStates.branchInfo
                      ? formData.name
                      : branch?.pudo?.name || "N/A"
                  }
                  isEditable={editStates.branchInfo}
                  onChange={(value) => updateFormData("name", value)}
                />
                <DataItem
                  label={t("detailPages.labels.currentStatus")}
                  value={
                    editStates.branchInfo
                      ? formData.status
                      : branch?.pudo?.status
                        ? t(`status.${branch.pudo.status.toLowerCase()}`, {
                            defaultValue: branch.pudo.status,
                          })
                        : "N/A"
                  }
                  type="select"
                  isEditable={editStates.branchInfo}
                  selectOptions={statusOptions}
                  onChange={(value) => updateFormData("status", value)}
                />
              </div>

              {/* PUDO Photos Gallery */}
              {branch?.pudo?.gallery && branch.pudo.gallery.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
                  {branch.pudo.gallery.map((photo, index) => (
                    <div key={index} className="relative aspect-video">
                      <Image
                        src={photo}
                        alt={`PUDO photo ${index + 1}`}
                        fill
                        className="object-cover rounded"
                        unoptimized
                      />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
            <div className="flex gap-2">
              {editStates.branchInfo ? (
                <>
                  <Button
                    onClick={() => handleSave("branchInfo")}
                    variant="default"
                    disabled={updateBranchMutation.isPending}
                  >
                    {t("detailPages.buttons.saveChanges")}
                  </Button>
                  <Button
                    onClick={() => handleCancel("branchInfo")}
                    variant="outline"
                  >
                    {t("detailPages.buttons.cancel")}
                  </Button>
                </>
              ) : (
                <Button
                  onClick={() => toggleEdit("branchInfo")}
                  variant="outline"
                >
                  {t("detailPages.buttons.edit")}
                </Button>
              )}
            </div>
          </Card>

          {/* Location */}
          <Card className="flex flex-col sm:flex-row border-0 border-b rounded-none shadow-none px-6">
            <DataItem
              isHeading={true}
              label={t("detailPages.sections.location") || "Location"}
              value={
                t("detailPages.sections.locationDescription") ||
                "Location and address details"
              }
              icon={MapPin}
              iconClassName="text-black"
            />
            <CardContent className="w-full sm:w-2/4 flex-1 space-y-3">
              {/* City, Zone, and District */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <DataItem
                  label={t("table.city")}
                  value={
                    editStates.location
                      ? formData.cityId
                      : branch?.pudo?.city_name || "N/A"
                  }
                  type="select"
                  isEditable={editStates.location}
                  selectOptions={cityOptions}
                  placeholder={t("forms.placeholders.selectCity")}
                  onChange={(value) => updateFormData("cityId", value)}
                />
                <DataItem
                  label={t("table.zone")}
                  value={
                    editStates.location
                      ? formData.zoneId
                      : branch?.pudo?.zone_name ||
                        zoneOptions.find(
                          (o) => o.value === String(branch?.pudo?.zone_id),
                        )?.label ||
                        "N/A"
                  }
                  type="select"
                  isEditable={editStates.location}
                  selectOptions={zoneOptions}
                  placeholder={t("forms.placeholders.selectZone")}
                  onChange={(value) => updateFormData("zoneId", value)}
                  disabled={!formData.cityId}
                />
                <DataItem
                  label={t("table.district")}
                  value={
                    editStates.location
                      ? formData.districtId
                      : branch?.pudo?.district_name || "N/A"
                  }
                  type="select"
                  isEditable={editStates.location}
                  selectOptions={districtOptions}
                  placeholder={t("forms.placeholders.selectDistrict")}
                  onChange={(value) => updateFormData("districtId", value)}
                  disabled={!formData.zoneId}
                />
              </div>

              <div className="grid grid-cols-1 gap-3">
                <DataItem
                  label={t("detailPages.labels.location")}
                  value={
                    editStates.location
                      ? formData.location
                      : branch?.pudo?.address || "N/A"
                  }
                  isEditable={editStates.location}
                  onChange={(value) => updateFormData("location", value)}
                />
              </div>

              <div className="w-full space-y-3">
                {editStates.location && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowCoordinatePicker(true)}
                  >
                    {t("detailPages.labels.pickOnMap")}
                  </Button>
                )}
                {editStates.location ? (
                  formData.lat && formData.lng ? (
                    <StaticMap
                      coordinates={[
                        { lat: formData.lat, lng: formData.lng },
                      ]}
                    />
                  ) : (
                    <div className="w-full h-100 bg-gray-100 flex justify-center items-center rounded">
                      <span className="text-gray-500">
                        {t("detailPages.messages.noLocation")}
                      </span>
                    </div>
                  )
                ) : savedLocation ? (
                  <StaticMap coordinates={[savedLocation]} />
                ) : (
                  <div className="w-full h-100 bg-gray-100 flex justify-center items-center rounded">
                    <span className="text-gray-500">
                      {t("detailPages.messages.noLocation")}
                    </span>
                  </div>
                )}
              </div>
            </CardContent>
            <div className="flex gap-2">
              {editStates.location ? (
                <>
                  <Button
                    onClick={() => handleSave("location")}
                    variant="default"
                    // City and district are required on a PUDO; picking a
                    // new city clears the district until one is chosen.
                    disabled={
                      updateBranchMutation.isPending ||
                      !formData.cityId ||
                      !formData.districtId
                    }
                  >
                    {t("detailPages.buttons.saveChanges")}
                  </Button>
                  <Button
                    onClick={() => handleCancel("location")}
                    variant="outline"
                  >
                    {t("detailPages.buttons.cancel")}
                  </Button>
                </>
              ) : (
                <Button
                  onClick={() => toggleEdit("location")}
                  variant="outline"
                >
                  {t("detailPages.buttons.edit")}
                </Button>
              )}
            </div>
          </Card>

          <CoordinatePickerDialog
            open={showCoordinatePicker}
            onOpenChange={setShowCoordinatePicker}
            onCoordinatesSelect={handleCoordinatesSelect}
            initialCoordinates={
              formData.lat && formData.lng
                ? { lat: formData.lat, lng: formData.lng }
                : undefined
            }
          />

          {/* Documents */}
          <Card className="flex flex-col sm:flex-row border-0 border-b rounded-none shadow-none px-6">
            <DataItem
              isHeading={true}
              label={t("detailPages.sections.documents")}
              value={t("detailPages.sections.documentsDescription")}
              icon={FileStack}
              iconClassName="text-black"
            />
            <CardContent className="flex flex-1 justify-start gap-4 flex-wrap">
              {/* Municipal License */}
              {branch?.pudo?.municipal_license && (
                <Card
                  className="flex-1 min-w-50 border rounded-lg px-4 hover:bg-gray-50 cursor-pointer transition-colors"
                  onClick={() =>
                    window.open(branch.pudo.municipal_license, "_blank")
                  }
                >
                  <DataItem
                    label={t("detailPages.labels.municipalLicense")}
                    value={t("detailPages.labels.clickToView")}
                  />
                </Card>
              )}

              {/* Gallery Documents */}
              {branch?.pudo?.gallery && branch.pudo.gallery.length > 0 && (
                <>
                  {branch.pudo.gallery.map((doc, index) => (
                    <Card
                      key={index}
                      className="flex-1 min-w-50 border rounded-lg px-4 hover:bg-gray-50 cursor-pointer transition-colors"
                      onClick={() => window.open(doc, "_blank")}
                    >
                      <DataItem
                        label={`${t("detailPages.labels.document")} ${index + 1}`}
                        value={t("detailPages.labels.clickToView")}
                      />
                    </Card>
                  ))}
                </>
              )}

              {/* No documents message */}
              {!branch?.pudo?.municipal_license &&
                (!branch?.pudo?.gallery ||
                  branch.pudo.gallery.length === 0) && (
                  <div className="text-sm text-muted-foreground py-4">
                    {t("detailPages.messages.noDocuments")}
                  </div>
                )}
            </CardContent>
          </Card>

          {branch?.pudo?.id && (
            <PudoQrCard pudoId={String(branch.pudo.id)} name={branch.pudo.name} />
          )}
        </TabsContent>

        <TabsContent className="flex flex-col gap-6" value="responsible">
          <Card className="flex flex-col sm:flex-row border-0 border-b rounded-none shadow-none px-6">
            <DataItem
              isHeading={true}
              label={t("detailPages.sections.responsiblePerson")}
              value={t("detailPages.sections.responsiblePersonDescription")}
              icon={User}
              iconClassName="text-black"
            />
            <CardContent className="w-full sm:w-2/4 flex-1 space-y-3">
              {responsibleLoading ? (
                <div className="text-sm text-muted-foreground py-4">
                  {t("common.loading")}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <DataItem
                      label={t("detailPages.labels.firstName")}
                      value={responsibleFormData.first_name}
                      isEditable={responsibleEditing}
                      onChange={(value) =>
                        setResponsibleFormData((prev) => ({
                          ...prev,
                          first_name: value,
                        }))
                      }
                    />
                    <DataItem
                      label={t("detailPages.labels.lastName")}
                      value={responsibleFormData.last_name}
                      isEditable={responsibleEditing}
                      onChange={(value) =>
                        setResponsibleFormData((prev) => ({
                          ...prev,
                          last_name: value,
                        }))
                      }
                    />
                    <DataItem
                      label={t("detailPages.labels.username")}
                      value={responsibleFormData.username}
                      ltr
                      isEditable={responsibleEditing}
                      onChange={(value) =>
                        setResponsibleFormData((prev) => ({
                          ...prev,
                          username: value,
                        }))
                      }
                    />
                    <DataItem
                      label={t("detailPages.labels.email")}
                      type="email"
                      value={responsibleFormData.email}
                      isEditable={responsibleEditing}
                      onChange={(value) =>
                        setResponsibleFormData((prev) => ({
                          ...prev,
                          email: value,
                        }))
                      }
                    />
                    <DataItem
                      label={t("detailPages.labels.phoneNumber")}
                      type="tel"
                      value={responsibleFormData.phone_number}
                      isEditable={responsibleEditing}
                      onChange={(value) =>
                        setResponsibleFormData((prev) => ({
                          ...prev,
                          phone_number: value,
                        }))
                      }
                    />
                    <DataItem
                      label={t("detailPages.labels.role")}
                      value={responsible?.role || "N/A"}
                    />
                  </div>

                  <Can do={Permission.EDIT_PUDO_RESPONSIBLE}>
                    {responsibleEditing && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <DataItem
                          label={t("detailPages.labels.newPassword")}
                          type="password"
                          value={responsibleFormData.password}
                          isEditable
                          placeholder={t(
                            "detailPages.labels.leaveBlankToKeepPassword",
                          )}
                          onChange={(value) =>
                            setResponsibleFormData((prev) => ({
                              ...prev,
                              password: value,
                            }))
                          }
                        />
                      </div>
                    )}
                  </Can>
                </>
              )}
            </CardContent>
            <Can do={Permission.EDIT_PUDO_RESPONSIBLE}>
              <div className="flex gap-2">
                {responsibleEditing ? (
                  <>
                    <Button
                      onClick={handleResponsibleSave}
                      variant="default"
                      disabled={updateResponsibleMutation.isPending}
                    >
                      {t("detailPages.buttons.saveChanges")}
                    </Button>
                    <Button
                      onClick={handleResponsibleCancel}
                      variant="outline"
                    >
                      {t("detailPages.buttons.cancel")}
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={() => setResponsibleEditing(true)}
                    variant="outline"
                  >
                    {t("detailPages.buttons.edit")}
                  </Button>
                )}
              </div>
            </Can>
          </Card>
        </TabsContent>

        <TabsContent className="w-full px-6" value="parcels">
          {isLoading ? (
            <div className="flex justify-center items-center py-10">
              <div className="text-sm text-muted-foreground">
                {t("common.loading")}
              </div>
            </div>
          ) : isError ? (
            <div className="flex justify-center items-center py-10">
              <div className="text-sm text-destructive">
                {error?.message || "Failed to load parcels"}
              </div>
            </div>
          ) : (
            <DataTable
              columns={Columns({ t })}
              data={parcels?.parcels || []}
              enableFiltering={true}
              filterConfigs={filterConfigs}
              enableGlobalSearch={true}
              searchPlaceholder={t("table.search")}
              onRowClick={handleRowClick}
            />
          )}
        </TabsContent>

        <TabsContent className="w-full px-6" value="operating-hours">
          <Card className="w-full flex flex-col pt-0 overflow-hidden">
            <div className="px-4 border-b py-3 bg-gray-50 font-semibold flex justify-between items-center">
              <h1>{t("detailPages.tabs.operatingHours")}</h1>
              {editStates.operatingHours ? (
                <div className="flex gap-2">
                  <Button
                    onClick={() => handleSave("operatingHours")}
                    variant="default"
                    size="sm"
                    disabled={updateBranchMutation.isPending}
                  >
                    {t("detailPages.buttons.saveChanges")}
                  </Button>
                  <Button
                    onClick={() => handleCancel("operatingHours")}
                    variant="outline"
                    size="sm"
                  >
                    {t("detailPages.buttons.cancel")}
                  </Button>
                </div>
              ) : (
                <Button
                  onClick={() => toggleEdit("operatingHours")}
                  variant="outline"
                  size="sm"
                >
                  {t("detailPages.buttons.edit")}
                </Button>
              )}
            </div>
            <div className="px-4 py-4">
              {editStates.operatingHours ? (
                <div className="space-y-3">
                  <div className="hidden sm:grid grid-cols-[8rem_1fr_1fr_1fr] gap-3 text-sm text-muted-foreground">
                    <div />
                    <div>{t("time.from")}</div>
                    <div>{t("time.to")}</div>
                    <div>{t("time.breakHour")}</div>
                  </div>
                  {DAYS.map((day) => {
                    const hours = formData.hours[day];
                    return (
                      <div
                        key={day}
                        className="grid grid-cols-1 sm:grid-cols-[8rem_1fr_1fr_1fr] gap-3 sm:items-center py-2 border-b last:border-b-0"
                      >
                        <label className="flex items-center gap-2 font-medium cursor-pointer">
                          <Checkbox
                            checked={hours.enabled}
                            onCheckedChange={(checked) =>
                              updateDay(day, { enabled: checked === true })
                            }
                          />
                          {t(`days.${day}`)}
                        </label>
                        {hours.enabled ? (
                          <>
                            <Input
                              type="time"
                              dir="ltr"
                              aria-label={t("time.from")}
                              value={hours.from}
                              onChange={(e) =>
                                updateDay(day, { from: e.target.value })
                              }
                            />
                            <Input
                              type="time"
                              dir="ltr"
                              aria-label={t("time.to")}
                              value={hours.to}
                              onChange={(e) =>
                                updateDay(day, { to: e.target.value })
                              }
                            />
                            <Input
                              type="time"
                              dir="ltr"
                              aria-label={t("time.breakHour")}
                              value={hours.breakHour ?? ""}
                              onChange={(e) =>
                                updateDay(day, { breakHour: e.target.value })
                              }
                            />
                          </>
                        ) : (
                          <span className="sm:col-span-3 text-sm text-muted-foreground">
                            {t("detailPages.labels.closed")}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : branch?.pudo?.oprating_hours ? (
                <div className="space-y-3">
                  {DAYS.filter((day) => branch.pudo.oprating_hours[day]).map(
                    (day) => {
                      const hours = branch.pudo.oprating_hours[day];
                      return (
                        <div
                          key={day}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-2 border-b last:border-b-0"
                        >
                          <div className="font-medium sm:w-32">
                            {t(`days.${day}`)}
                          </div>
                          <div className="flex-1">
                            {hours.enabled ? (
                              <div className="flex items-center gap-2">
                                <span className="text-sm" dir="ltr">
                                  {hours.from} - {hours.to}
                                </span>
                                {hours.breakHour && (
                                  <span className="text-xs text-muted-foreground">
                                    ({t("time.breakHour")}:{" "}
                                    <span dir="ltr">{hours.breakHour}</span>)
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-sm text-muted-foreground">
                                {t("detailPages.labels.closed")}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    },
                  )}
                </div>
              ) : (
                <div className="text-gray-500 text-sm">
                  {t("detailPages.messages.operatingHoursPlaceholder")}
                </div>
              )}
            </div>
          </Card>
        </TabsContent>

        <TabsContent className="w-full px-6" value="kpis">
          <div className="@container/main flex flex-1 flex-col gap-2">
            <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
              <SectionCards
                kpis={Array.isArray(kpiData) ? kpiData : []}
                isLoading={kpiLoading}
              />
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}

export default BranchDetails;
