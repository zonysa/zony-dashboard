"use client";

import { branchColumns } from "@/components/tables/columns/branches-columns";
import { DataTable } from "@/components/tables/data-table";
import { useGetBranches } from "@/lib/hooks/useBranch";
import {
  nextLocationFilters,
  statusFilterOptions,
  useLocationFilterOptions,
} from "@/lib/hooks/useLocationFilterOptions";
import { useTranslation } from "@/lib/hooks/useTranslation";
import { Branch, BranchFilterOptions } from "@/lib/schema/branch.schema";
import { Row } from "@tanstack/react-table";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageContainer } from "@/components/PageContainer";
import { StatsCards, percentOf, statusCount } from "@/components/StatsCards";
import { Ban, CircleCheck, CirclePause, Store } from "lucide-react";

export default function Page() {
  const [filters, setFilters] = useState<BranchFilterOptions>({});
  const { data: branches, isLoading } = useGetBranches(filters);
  const columns = branchColumns();
  const { t } = useTranslation();

  const { cityOptions, zoneOptions, districtOptions } =
    useLocationFilterOptions({ city: filters.city, zone: filters.zone });

  const filterConfigs = [
    {
      key: "city",
      label: t("table.city"),
      placeholder: t("table.allCities"),
      options: cityOptions,
    },
    {
      key: "zone",
      label: t("table.zone"),
      placeholder: t("table.allZones"),
      options: zoneOptions,
    },
    {
      key: "district",
      label: t("table.district"),
      placeholder: t("table.allDistricts"),
      options: districtOptions,
    },
    {
      key: "status",
      label: t("table.status"),
      placeholder: t("table.allStatus"),
      options: statusFilterOptions(branches?.stats, (s) => t(`status.${s}`, { defaultValue: s })),
    },
  ];

  const router = useRouter();
  const handleRowClick = (row: Row<Branch>) => {
    const pudoId = row.getValue("id") as string;
    router.replace(`/pudos/${pudoId}`);
  };

  const handleFilterChange = (newFilters: Record<string, string>) => {
    // Zone and district options are scoped to the applied city, so ones
    // chosen under a previous city are dropped when the city changes.
    setFilters((prev) =>
      nextLocationFilters(prev, newFilters, [
        "city",
        "zone",
        "district",
        "status",
      ]),
    );
  };

  const handleSearchChange = (search: string) => {
    setFilters((prev) => ({ ...prev, search }));
  };

  return (
    <PageContainer size="xl" className="py-10 px-6">
      <StatsCards
        stats={branches?.stats}
        isLoading={isLoading}
        items={(s) => [
          {
            label: t("stats.totalOf", { name: t("pudos.title") }),
            value: s.total,
            description: t("stats.newThisMonth", { count: s.new_this_month }),
            icon: Store,
          },
          {
            label: t("stats.active"),
            value: statusCount(s, "active"),
            description: t("stats.ofTotal", {
              percent: percentOf(statusCount(s, "active"), s.total),
            }),
            icon: CircleCheck,
            tone: "success",
          },
          {
            label: t("stats.inactive"),
            value: statusCount(s, "inactive"),
            description: t("stats.ofTotal", {
              percent: percentOf(statusCount(s, "inactive"), s.total),
            }),
            icon: CirclePause,
            tone: "warning",
          },
          {
            label: t("stats.suspended"),
            value: statusCount(s, "suspended"),
            description: t("stats.ofTotal", {
              percent: percentOf(statusCount(s, "suspended"), s.total),
            }),
            icon: Ban,
            tone: "danger",
          },
        ]}
      />
      <DataTable
        columns={columns}
        data={branches?.pudos || []}
        enableFiltering={true}
        filterConfigs={filterConfigs}
        enableGlobalSearch={true}
        searchPlaceholder="Search PUDO name..."
        onRowClick={handleRowClick}
        serverSide={true}
        onFilterChange={handleFilterChange}
        onSearchChange={handleSearchChange}
        isLoading={isLoading}
      />
    </PageContainer>
  );
}
