"use client";

import { useEffect } from "react";
import {
  restoreAuthSession,
  useAuthSessionReady,
} from "@/hooks/use-auth-session-ready";
import { activateAuthSessionChannel } from "@/services/auth-session-channel";
import { AUTH_STORAGE_KEY, useAuthStore } from "@/store/auth.store";
import {
  disconnectChatSocket,
  getChatSocket,
} from "@/features/messages/realtime/chat-socket";

function ChatSocketConnection() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const authenticated = useAuthStore((state) => state.isAuthenticated);
  const role = useAuthStore((state) => state.role);

  useEffect(() => {
    // Staff availability is managed from the support workspace. Connecting
    // admins on every page would also mark them available for new requests.
    if (!authenticated || !accessToken) {
      disconnectChatSocket();
      return;
    }
    if (!["buyer", "vendor", "user"].includes(role ?? "")) return;

    const socket = getChatSocket(accessToken);
    if (!socket.connected) socket.connect();

    return () => {
      // AuthSessionProvider remains mounted across page navigation, so the
      // backend can track presence while a user browses outside the inbox.
      disconnectChatSocket();
    };
  }, [accessToken, authenticated, role]);

  return null;
}

export function AuthSessionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  useAuthSessionReady();

  useEffect(() => {
    activateAuthSessionChannel();

    async function synchronizeSession(event: StorageEvent) {
      if (event.key !== AUTH_STORAGE_KEY) return;

      const previous = useAuthStore.getState();
      await useAuthStore.persist.rehydrate();
      const state = useAuthStore.getState();
      const accountChanged =
        previous.isAuthenticated !== state.isAuthenticated ||
        previous.userId !== state.userId ||
        previous.role !== state.role;

      // Profile edits for the same account do not invalidate this tab's token.
      if (!accountChanged) return;

      // A token belongs to the account that was active in this tab. When
      // another tab logs in or out, discard it before syncing the new state.
      state.setAccessToken(null);
      if (!useAuthStore.getState().isAuthenticated) return;

      try {
        await restoreAuthSession();
      } catch {
        // Keep the failure local. Clearing the persisted account here would
        // turn one tab's restoration failure into a logout in every tab.
      }
    }

    window.addEventListener("storage", synchronizeSession);
    return () => window.removeEventListener("storage", synchronizeSession);
  }, []);

  return (
    <>
      <ChatSocketConnection />
      {children}
    </>
  );
}
