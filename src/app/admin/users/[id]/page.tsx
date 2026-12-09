import type { Metadata } from "next";
import { AdminUserDetail } from "@/features/admin/components/admin-user-detail";
import { getUsersListQuery, getUsersListState } from "@/features/admin/lib/users-navigation";

export const metadata: Metadata = { title: "User Information | PropertyArk" };

export default async function UserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const backHref = `/admin/users${getUsersListQuery(getUsersListState(await searchParams))}`;
  return <AdminUserDetail userId={id} backHref={backHref} />;
}
