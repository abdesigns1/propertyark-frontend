import {
  ChartNoAxesColumnIncreasing,
  CircleCheckBig,
  ClipboardClock,
  Ban,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AdminStatCard } from "@/features/admin/components/admin-stat-card";
import { Skeleton } from "@/components/ui/skeleton";
import type { AdminUserStats } from "@/services/admin.service";
import type { UserStatFilter } from "@/features/admin/lib/user-display";

interface AdminUserStatsProps {
  stats?: Partial<AdminUserStats>;
  isLoading: boolean;
  selected?: UserStatFilter;
  onSelect: (filter: UserStatFilter) => void;
}

const statCards = [
  {
    key: "total",
    label: "Total Users",
    description: "Current platform total",
    icon: ChartNoAxesColumnIncreasing,
    iconClassName: "bg-primary/10 text-primary",
  },
  {
    key: "verified",
    label: "Email Verified",
    description: "Accounts with verified email",
    icon: CircleCheckBig,
    iconClassName: "bg-primary/10 text-primary",
  },
  {
    key: "pending",
    label: "Email Not Verified",
    description: "Email verification needed",
    icon: ClipboardClock,
    iconClassName: "bg-secondary/20 text-secondary",
  },
  {
    key: "suspended",
    label: "Suspended Users",
    description: "Suspended accounts",
    icon: Ban,
    iconClassName: "bg-primary/10 text-primary",
  },
  {
    key: "active",
    label: "Active",
    description: "Active users on platform",
    icon: UserCheck,
    iconClassName: "bg-primary/10 text-primary",
  },
] as const;

export function AdminUserStatsCards({
  stats,
  isLoading,
  selected,
  onSelect,
}: AdminUserStatsProps) {
  if (isLoading) {
    return (
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
        {statCards.map((card) => (
          <Skeleton key={card.key} className="h-[205px] rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
      {statCards.map((card) => {
        const Icon = card.icon;
        const value = stats?.[card.key] ?? "—";

        return (
          <AdminStatCard
            key={card.key}
            label={card.label}
            onClick={() => onSelect(card.key)}
            pressed={selected === card.key}
            className={
              selected === card.key ? "ring-2 ring-primary" : undefined
            }
            value={value}
            icon={Icon}
            tone={card.key === "pending" ? "warning" : "primary"}
            note={
              card.key === "pending" ? (
                <div className="flex items-center justify-between gap-3">
                  <Badge variant="secondary">Attention required</Badge>
                  <span>{card.description}</span>
                </div>
              ) : (
                card.description
              )
            }
          />
        );
      })}
    </div>
  );
}
