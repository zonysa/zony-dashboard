"use client";
import { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { UserDetails } from "@/lib/schema/user.schema";
import { useTranslation } from "@/lib/hooks/useTranslation";
import Link from "next/link";
import { ZoneLinks } from "@/components/zone/ZoneLinks";

export const columns = () => {
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { t } = useTranslation();

  const columns: ColumnDef<UserDetails>[] = [
    {
      accessorKey: "first_name",
      header: t("table.name") || "Name",
      cell: ({ row }) => {
        const name = row.getValue("first_name") as string;
        const userId = row.original.id;

        return (
          <Link
            href={`/users/${userId}`}
            className="font-medium text-primary hover:underline"
          >
            {name}
          </Link>
        );
      },
      filterFn: "includesString",
    },
    {
      accessorKey: "id",
      header: t("table.id") || "ID",
      cell: ({ row }) => {
        const id = row.getValue("id") as string;
        return <div className="font-mono text-sm">{id}</div>;
      },
      filterFn: "includesString",
    },
    {
      accessorKey: "email",
      header: t("table.email"),
      cell: ({ row }) => {
        const email = row.getValue("email") as string;
        return (
          <div className="font-mono text-sm max-w-48 truncate" title={email}>
            {email}
          </div>
        );
      },
      filterFn: "includesString",
    },
    {
      id: "zones",
      accessorFn: (u) => (u.zones ?? []).map((z) => z.name).join(" "),
      header: t("table.zone") || "Zone",
      cell: ({ row }) => <ZoneLinks zones={row.original.zones} />,
      filterFn: "includesString",
    },
    {
      accessorKey: "phoneNumber",
      header: t("table.phoneNumber") || "Phone number",
      cell: ({ row }) => {
        const phoneNumber = row.getValue("phoneNumber") as string;
        return <div className="font-mono text-sm">{phoneNumber}</div>;
      },
      filterFn: "includesString",
    },
    {
      accessorKey: "is_active",
      header: t("table.status") || "Status",
      cell: ({ row }) => {
        const isActive = row.getValue("status") as string;
        return (
          <Badge variant={isActive ? "success" : "destructive"}>
            {isActive ? "Active" : "Inactive"}
          </Badge>
        );
      },
      filterFn: "equalsString",
    },
  ];

  return columns;
};
