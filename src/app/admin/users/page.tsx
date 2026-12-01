import type { Metadata } from "next";
import { AdminUsersPage } from "@/features/admin/components/admin-users-page";

export const metadata: Metadata = { title: "User Management | PropertyArk" };

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{
    role?: string | string[];
    verification?: string | string[];
  }>;
}) {
  const query = await searchParams;

  return (
    <AdminUsersPage
      initialRole={typeof query.role === "string" ? query.role : undefined}
      initialVerification={
        typeof query.verification === "string" ? query.verification : undefined
      }
    />
  );
}
