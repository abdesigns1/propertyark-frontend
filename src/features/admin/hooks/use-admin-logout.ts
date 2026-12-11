"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { authService } from "@/services/auth.service";
import { markSessionAsEnding } from "@/services/auth-session-lifecycle";
import { useAuthStore } from "@/store/auth.store";

export function useAdminLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function logout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    markSessionAsEnding();
    try {
      await authService.logout();
    } catch {
      toast.warning(
        "Signed out here, but the server could not confirm logout.",
      );
    } finally {
      queryClient.clear();
      clearAuth();
      router.replace("/admin/login");
      setIsLoggingOut(false);
    }
  }

  return { logout, isLoggingOut };
}
