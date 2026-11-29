"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminWorkspace } from "@/features/admin/components/admin-workspace";
import { useAdminProperty } from "@/features/admin/hooks/use-admin-dashboard";
import { AddPropertyWizard } from "@/features/vendor/components/add-property-wizard";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthStore } from "@/store/auth.store";

export function AdminEditPropertyPage({ propertyId }: { propertyId: string }) {
  const isAdmin = useAuthStore((state) => state.role === "admin");
  const propertyQuery = useAdminProperty(propertyId);

  return (
    <AdminWorkspace>
      <main className="mx-auto w-full max-w-[1280px] p-4 sm:p-6 lg:p-8">
        <Button variant="ghost" className="mb-4 px-0" asChild>
          <Link href={`/admin/properties/${propertyId}`}>
            <ArrowLeft data-icon="inline-start" />
            Back to property details
          </Link>
        </Button>

        {!isAdmin ? (
          <Card>
            <CardHeader>
              <CardTitle>Super Admin access required</CardTitle>
              <CardDescription>
                Property editing is restricted to the Super Admin account.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : propertyQuery.isLoading ? (
          <Skeleton className="h-[680px] w-full" />
        ) : !propertyQuery.data?.vendorId ? (
          <Card>
            <CardHeader>
              <CardTitle>Property unavailable</CardTitle>
              <CardDescription>
                The property or its vendor ownership could not be loaded.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild>
                <Link href="/admin/properties">Return to properties</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <AddPropertyWizard
            initialDraftId={null}
            initialPropertyId={propertyId}
            onBehalfOfVendorId={propertyQuery.data.vendorId}
            workspaceHref={`/admin/properties/${propertyId}`}
          />
        )}
      </main>
    </AdminWorkspace>
  );
}
