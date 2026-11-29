"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

const STORAGE_KEY = "propertyark-admin-professional-service-statuses:v1";
const STATUS_EVENT = "propertyark:professional-service-status-change";
const EMPTY_SNAPSHOT = "{}";

export type ProfessionalServiceWorkflowStatus = "PENDING" | "COMPLETED";

export interface ProfessionalServiceStatusEntry {
  status: ProfessionalServiceWorkflowStatus;
  completedAt: string | null;
}

type StatusEntries = Record<string, ProfessionalServiceStatusEntry>;

let fallbackSnapshot = EMPTY_SNAPSHOT;

function getSnapshot() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? fallbackSnapshot;
  } catch {
    return fallbackSnapshot;
  }
}

function getServerSnapshot() {
  return EMPTY_SNAPSHOT;
}

function subscribe(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(STATUS_EVENT, onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(STATUS_EVENT, onStoreChange);
  };
}

function parseEntries(snapshot: string): StatusEntries {
  try {
    const value = JSON.parse(snapshot) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};

    return Object.entries(value).reduce<StatusEntries>(
      (entries, [requestId, candidate]) => {
        if (!candidate || typeof candidate !== "object") return entries;

        const source = candidate as Record<string, unknown>;
        if (source.status !== "COMPLETED") return entries;

        entries[requestId] = {
          status: "COMPLETED",
          completedAt:
            typeof source.completedAt === "string" ? source.completedAt : null,
        };
        return entries;
      },
      {},
    );
  } catch {
    return {};
  }
}

function writeEntries(entries: StatusEntries) {
  const snapshot = JSON.stringify(entries);
  fallbackSnapshot = snapshot;

  try {
    window.localStorage.setItem(STORAGE_KEY, snapshot);
  } catch {
    // Keep the status available for the current tab when storage is blocked.
  }

  window.dispatchEvent(new Event(STATUS_EVENT));
}

/**
 * Temporary browser-local workflow state. Replace the read/write functions
 * with the professional-service status endpoint when backend support arrives.
 */
export function useProfessionalServiceLocalStatus() {
  const snapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const entries = useMemo(() => parseEntries(snapshot), [snapshot]);

  const getEntry = useCallback(
    (requestId: string): ProfessionalServiceStatusEntry =>
      entries[requestId] ?? { status: "PENDING", completedAt: null },
    [entries],
  );

  const setStatus = useCallback(
    (requestId: string, status: ProfessionalServiceWorkflowStatus) => {
      const nextEntries = { ...parseEntries(getSnapshot()) };

      if (status === "COMPLETED") {
        nextEntries[requestId] = {
          status,
          completedAt: new Date().toISOString(),
        };
      } else {
        delete nextEntries[requestId];
      }

      writeEntries(nextEntries);
    },
    [],
  );

  const removeStatus = useCallback((requestId: string) => {
    const nextEntries = { ...parseEntries(getSnapshot()) };
    delete nextEntries[requestId];
    writeEntries(nextEntries);
  }, []);

  return { getEntry, setStatus, removeStatus };
}
