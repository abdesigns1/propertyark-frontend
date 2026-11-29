"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronsUpDown, UserRoundCog } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { adminService } from "@/services/admin.service";
import { getApiErrorMessage } from "@/services/api-error";
import { propertyService } from "@/services/property.service";

export function AdminReassignPropertyVendorDialog({
  propertyId,
  propertyName,
  currentVendorId,
  currentVendorName,
}: {
  propertyId: string;
  propertyName: string;
  currentVendorId: string;
  currentVendorName: string;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedVendorId, setSelectedVendorId] = useState("");
  const vendors = useQuery({
    queryKey: ["admin", "vendors", "property-reassignment"],
    queryFn: adminService.getAllUsers,
    enabled: open,
    staleTime: 5 * 60_000,
    select: (users) =>
      users
        .filter((user) => user.role.toUpperCase() === "VENDOR")
        .sort((first, second) => first.fullName.localeCompare(second.fullName)),
  });
  const selectedVendor = vendors.data?.find(
    (vendor) => vendor.id === selectedVendorId,
  );
  const canSubmit =
    Boolean(selectedVendorId) && selectedVendorId !== currentVendorId;

  const reassignVendor = useMutation({
    mutationFn: () =>
      propertyService.reassignVendor(propertyId, selectedVendorId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["admin", "property", propertyId],
        }),
        queryClient.invalidateQueries({ queryKey: ["admin", "properties"] }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "vendor", currentVendorId, "properties"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "vendor", selectedVendorId, "properties"],
        }),
      ]);
      setOpen(false);
      setPickerOpen(false);
      setSelectedVendorId("");
      toast.success("Property vendor reassigned.");
    },
    onError: (error) =>
      toast.error(
        getApiErrorMessage(error, "The property vendor could not be changed."),
      ),
  });

  function handleOpenChange(nextOpen: boolean) {
    if (reassignVendor.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) {
      setPickerOpen(false);
      setSelectedVendorId("");
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
      >
        <UserRoundCog data-icon="inline-start" />
        Reassign Vendor
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reassign property vendor</DialogTitle>
          <DialogDescription>
            “{propertyName}” currently belongs to {currentVendorName}. Select
            the correct vendor account. Its approval status will not change.
          </DialogDescription>
        </DialogHeader>

        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="reassign-property-vendor">
              New vendor
            </FieldLabel>
            <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  id="reassign-property-vendor"
                  type="button"
                  variant="outline"
                  role="combobox"
                  aria-expanded={pickerOpen}
                  disabled={vendors.isPending || vendors.isError}
                  className="w-full justify-between font-normal"
                >
                  <span className="min-w-0 truncate">
                    {vendors.isPending
                      ? "Loading vendors…"
                      : selectedVendor
                        ? `${selectedVendor.fullName} · ${selectedVendor.email}`
                        : "Search and select the correct vendor"}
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
                          disabled={vendor.id === currentVendorId}
                          onSelect={() => {
                            setSelectedVendorId(vendor.id);
                            setPickerOpen(false);
                          }}
                        >
                          <Check
                            className={cn(
                              selectedVendorId === vendor.id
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
                              {vendor.id === currentVendorId
                                ? " · Current vendor"
                                : ""}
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

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={reassignVendor.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => reassignVendor.mutate()}
            disabled={!canSubmit || reassignVendor.isPending}
          >
            {reassignVendor.isPending && <Spinner data-icon="inline-start" />}
            {reassignVendor.isPending ? "Reassigning…" : "Confirm reassignment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
