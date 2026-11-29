import { AdminEditPropertyPage } from "@/features/admin/components/admin-edit-property-page";

export default async function EditAdminPropertyRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminEditPropertyPage propertyId={id} />;
}
