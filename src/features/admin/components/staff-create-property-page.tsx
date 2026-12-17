"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, ChevronsUpDown } from "lucide-react";
import { AdminWorkspace } from "@/features/admin/components/admin-workspace";
import { AddPropertyWizard } from "@/features/vendor/components/add-property-wizard";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { adminService } from "@/services/admin.service";
import { useAuthStore } from "@/store/auth.store";

export function StaffCreatePropertyPage() {
  const role = useAuthStore((state) => state.role);
  const canCreateForVendor = role === "admin";
  const [vendorId, setVendorId] = useState("");
  const [vendorPickerOpen, setVendorPickerOpen] = useState(false);
  const vendors = useQuery({
    queryKey: ["admin", "vendors", "property-creation"],
    queryFn: adminService.getAllUsers,
    enabled: canCreateForVendor,
    staleTime: 5 * 60_000,
    select: (users) =>
      users
        .filter((user) => user.role.toUpperCase() === "VENDOR")
        .sort((first, second) => first.fullName.localeCompare(second.fullName)),
  });
  const selectedVendor = vendors.data?.find((vendor) => vendor.id === vendorId);

  return (
    <AdminWorkspace>
      <main className="mx-auto w-full max-w-[1280px] p-4 sm:p-6 lg:p-8">
        <Button variant="ghost" className="mb-4 px-0" asChild>
          <Link href="/admin/properties">
            <ArrowLeft data-icon="inline-start" />
            Back to properties
          </Link>
        </Button>

        {!canCreateForVendor ? (
          <Card>
            <CardHeader>
              <CardTitle>Administrator workflow</CardTitle>
              <CardDescription>
                Only authorized administrators can create a property on behalf
                of a vendor.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : vendors.isLoading ? (
          <Skeleton className="h-52 w-full" />
        ) : !vendorId ? (
          <Card className="mx-auto max-w-2xl">
            <CardHeader>
              <CardTitle>Select the property vendor</CardTitle>
              <CardDescription>
                The listing will belong to this vendor, while your administrator
                account will be recorded as the person who created it.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="property-vendor">Vendor</FieldLabel>
                  <Popover
                    open={vendorPickerOpen}
                    onOpenChange={setVendorPickerOpen}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        id="property-vendor"
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={vendorPickerOpen}
                        disabled={vendors.isPending || vendors.isError}
                        className="w-full justify-between font-normal"
                      >
                        <span className="min-w-0 truncate">
                          {vendors.isPending
                            ? "Loading vendors…"
                            : selectedVendor
                              ? `${selectedVendor.fullName} · ${selectedVendor.email}`
                              : "Search and select a vendor"}
                        </span>
                        <ChevronsUpDown
                          data-icon="inline-end"
                          className="opacity-50"
                          aria-hidden="true"
                        />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent
                      align="start"
                      className="w-(--radix-popover-trigger-width) p-0"
                    >
                      <Command>
                        <CommandInput placeholder="Search by name, email, or phone…" />
                        <CommandList>
                          <CommandEmpty>No vendor found.</CommandEmpty>
                          <CommandGroup heading="Vendors">
                            {(vendors.data ?? []).map((vendor) => (
                              <CommandItem
                                key={vendor.id}
                                value={`${vendor.fullName} ${vendor.email} ${vendor.phone ?? ""} ${vendor.id}`}
                                onSelect={() => {
                                  setVendorId(vendor.id);
                                  setVendorPickerOpen(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    vendorId === vendor.id
                                      ? "opacity-100"
                                      : "opacity-0",
                                  )}
                                  aria-hidden="true"
                                />
                                <span className="min-w-0">
                                  <span className="block truncate font-medium">
                                    {vendor.fullName}
                                  </span>
                                  <span className="block truncate text-xs text-muted-foreground">
                                    {vendor.email}
                                    {vendor.phone ? ` · ${vendor.phone}` : ""}
                                  </span>
                                </span>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </Field>
              </FieldGroup>
            </CardContent>
          </Card>
        ) : (
          <div className="flex flex-col gap-5">
            <Card>
              <CardHeader>
                <CardTitle>Creating for vendor</CardTitle>
                <CardDescription>
                  {selectedVendor?.fullName ?? "Selected vendor"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" onClick={() => setVendorId("")}>
                  Change vendor
                </Button>
              </CardContent>
            </Card>
            <AddPropertyWizard
              initialDraftId={null}
              initialPropertyId={null}
              onBehalfOfVendorId={vendorId}
              onBehalfOfVendorName={
                selectedVendor?.fullName ?? "the selected vendor"
              }
              workspaceHref="/admin/properties"
            />
          </div>
        )}
      </main>
    </AdminWorkspace>
  );
}
