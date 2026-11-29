import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Complete Admin Setup | PropertyArk",
};

export default function AdminSetupPage() {
  redirect("/admin/users");
}
