import type { Metadata } from "next";
import { AdminUsersPage } from "@/features/admin/components/admin-users-page";
import { getUsersListState } from "@/features/admin/lib/users-navigation";

export const metadata: Metadata = { title: "User Management | PropertyArk" };

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{
    role?: string | string[];
    verification?: string | string[];
    page?: string | string[];
    kyc?: string | string[];
    search?: string | string[];
    stat?: string | string[];
  }>;
}) {
  const query = await searchParams;
  const state = getUsersListState(query);

  return (
    <AdminUsersPage
      initialPage={state.page}
      initialSearch={state.search}
      initialKyc={state.kyc}
      initialStat={state.stat}
      initialRole={typeof query.role === "string" ? query.role : undefined}
      initialVerification={
        typeof query.verification === "string" ? query.verification : undefined
      }
    />
  );
}
