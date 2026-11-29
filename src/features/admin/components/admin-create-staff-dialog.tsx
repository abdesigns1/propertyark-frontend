"use client";

import { useState, type ComponentProps } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { STAFF_DEPARTMENTS } from "@/features/admin/lib/staff-options";
import {
  createStaffSchema,
  type CreateStaffValues,
} from "@/features/admin/validation/admin.schema";
import { getApiErrorMessage } from "@/services/api-error";
import { authService } from "@/services/auth.service";

const DEFAULT_VALUES: CreateStaffValues = {
  fullName: "",
  email: "",
  employeeId: "",
  department: "",
  location: "",
  phone: "",
  password: "",
  confirmPassword: "",
};

type AdminCreateStaffDialogProps = {
  buttonSize?: ComponentProps<typeof Button>["size"];
};

export function AdminCreateStaffDialog({
  buttonSize = "default",
}: AdminCreateStaffDialogProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const {
    control,
    handleSubmit,
    register,
    reset,
    formState: { errors },
  } = useForm<CreateStaffValues>({
    resolver: zodResolver(createStaffSchema),
    defaultValues: DEFAULT_VALUES,
  });

  function handleOpenChange(nextOpen: boolean) {
    if (submitting) return;
    setOpen(nextOpen);
    if (!nextOpen) reset(DEFAULT_VALUES);
  }

  async function createStaff(values: CreateStaffValues) {
    setSubmitting(true);
    try {
      await authService.registerStaff({
        fullName: values.fullName.trim(),
        email: values.email.trim().toLowerCase(),
        employeeId: values.employeeId.trim(),
        department: values.department,
        location: values.location.trim(),
        phone: values.phone.trim(),
        password: values.password,
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "users"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
      ]);
      toast.success("Staff account created successfully.");
      reset(DEFAULT_VALUES);
      setOpen(false);
    } catch (error) {
      toast.error(
        getApiErrorMessage(error, "The staff account could not be created."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button size={buttonSize}>
          <UserPlus data-icon="inline-start" />
          Create Staff
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create staff account</DialogTitle>
          <DialogDescription>
            Add a staff member using their official details. They will receive
            the account notification by email.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(createStaff)}>
          <FieldGroup className="grid sm:grid-cols-2">
            <Field data-invalid={Boolean(errors.fullName)}>
              <FieldLabel htmlFor="staff-full-name">Full name</FieldLabel>
              <Input
                id="staff-full-name"
                autoComplete="name"
                aria-invalid={Boolean(errors.fullName)}
                {...register("fullName")}
              />
              <FieldError errors={[errors.fullName]} />
            </Field>

            <Field data-invalid={Boolean(errors.email)}>
              <FieldLabel htmlFor="staff-email">Work email</FieldLabel>
              <Input
                id="staff-email"
                type="email"
                autoComplete="email"
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />
              <FieldError errors={[errors.email]} />
            </Field>

            <Field data-invalid={Boolean(errors.employeeId)}>
              <FieldLabel htmlFor="staff-employee-id">Employee ID</FieldLabel>
              <Input
                id="staff-employee-id"
                autoComplete="off"
                aria-invalid={Boolean(errors.employeeId)}
                {...register("employeeId")}
              />
              <FieldError errors={[errors.employeeId]} />
            </Field>

            <Field data-invalid={Boolean(errors.department)}>
              <FieldLabel htmlFor="staff-department">Department</FieldLabel>
              <Controller
                control={control}
                name="department"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="staff-department"
                      className="w-full"
                      aria-invalid={Boolean(errors.department)}
                    >
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {STAFF_DEPARTMENTS.map((department) => (
                          <SelectItem key={department} value={department}>
                            {department}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError errors={[errors.department]} />
            </Field>

            <Field data-invalid={Boolean(errors.phone)}>
              <FieldLabel htmlFor="staff-phone">Phone number</FieldLabel>
              <Input
                id="staff-phone"
                type="tel"
                autoComplete="tel"
                placeholder="+2348012345678"
                aria-invalid={Boolean(errors.phone)}
                {...register("phone")}
              />
              <FieldDescription>
                Optional. Use international format.
              </FieldDescription>
              <FieldError errors={[errors.phone]} />
            </Field>

            <Field data-invalid={Boolean(errors.location)}>
              <FieldLabel htmlFor="staff-location">Location</FieldLabel>
              <Input
                id="staff-location"
                autoComplete="address-level2"
                placeholder="Lagos, Nigeria"
                aria-invalid={Boolean(errors.location)}
                {...register("location")}
              />
              <FieldDescription>Optional office location.</FieldDescription>
              <FieldError errors={[errors.location]} />
            </Field>

            <Field data-invalid={Boolean(errors.password)}>
              <FieldLabel htmlFor="staff-password">
                Temporary password
              </FieldLabel>
              <Input
                id="staff-password"
                type="password"
                autoComplete="new-password"
                aria-invalid={Boolean(errors.password)}
                {...register("password")}
              />
              <FieldDescription>Use at least 8 characters.</FieldDescription>
              <FieldError errors={[errors.password]} />
            </Field>

            <Field data-invalid={Boolean(errors.confirmPassword)}>
              <FieldLabel htmlFor="staff-confirm-password">
                Confirm temporary password
              </FieldLabel>
              <Input
                id="staff-confirm-password"
                type="password"
                autoComplete="new-password"
                aria-invalid={Boolean(errors.confirmPassword)}
                {...register("confirmPassword")}
              />
              <FieldDescription>
                Share the temporary password through a secure channel.
              </FieldDescription>
              <FieldError errors={[errors.confirmPassword]} />
            </Field>
          </FieldGroup>

          <DialogFooter className="mt-6">
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={submitting}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={submitting}>
              {submitting && <Spinner data-icon="inline-start" />}
              {submitting ? "Creating staff..." : "Create staff account"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
