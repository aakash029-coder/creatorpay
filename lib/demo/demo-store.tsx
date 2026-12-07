"use client";

import * as React from "react";
import {
  createInitialDemoState,
  type DemoWorkspaceState,
  type SampleCreatorProfile,
  type SampleMembershipTier,
  type SampleTipConfig,
} from "@/lib/demo/sample-data";

const STORAGE_KEY = "creatorpay-demo-workspace-v1";
const STORE_EVENT = "creatorpay-demo-store-change";

const INITIAL_SNAPSHOT: DemoWorkspaceState = createInitialDemoState();
let cachedRaw: string | null = null;
let cachedParsed: DemoWorkspaceState = INITIAL_SNAPSHOT;
let storeRevision = 0;

function serializeDemoState(state: DemoWorkspaceState): string {
  return JSON.stringify(state, (_key, value) =>
    typeof value === "bigint" ? `${value.toString()}n` : value
  );
}

function deserializeDemoState(raw: string): DemoWorkspaceState | null {
  try {
    const parsed = JSON.parse(raw, (_key, value) => {
      if (typeof value === "string" && /^\d+n$/.test(value)) {
        return BigInt(value.slice(0, -1));
      }
      return value;
    }) as DemoWorkspaceState;

    if (!parsed?.profile?.username || !parsed?.tipConfig?.presets) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function getDemoSnapshot(): DemoWorkspaceState {
  if (typeof window === "undefined") return INITIAL_SNAPSHOT;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    cachedRaw = null;
    cachedParsed = INITIAL_SNAPSHOT;
    return INITIAL_SNAPSHOT;
  }
  if (raw === cachedRaw) return cachedParsed;
  const parsed = deserializeDemoState(raw);
  if (parsed) {
    cachedRaw = raw;
    cachedParsed = parsed;
    return cachedParsed;
  }
  return INITIAL_SNAPSHOT;
}

function getServerDemoSnapshot(): DemoWorkspaceState {
  return INITIAL_SNAPSHOT;
}

function subscribeDemoStore(onStoreChange: () => void): () => void {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(STORE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(STORE_EVENT, onStoreChange);
  };
}

function subscribeHydrated(): () => void {
  return () => {};
}

interface DemoStoreContextValue {
  state: DemoWorkspaceState;
  hydrated: boolean;
  revision: number;
  updateProfile: (profile: SampleCreatorProfile) => void;
  updateTipConfig: (tipConfig: SampleTipConfig) => void;
  saveMembershipTier: (tier: SampleMembershipTier) => void;
  toggleMembershipActive: (id: string) => void;
  cancelDemoMembership: (id: string) => void;
  unlinkDemoWallet: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoState: () => void;
}

const DemoStoreContext = React.createContext<DemoStoreContextValue | null>(null);

export function DemoStoreProvider({ children }: { children: React.ReactNode }) {
  const state = React.useSyncExternalStore(
    subscribeDemoStore,
    getDemoSnapshot,
    getServerDemoSnapshot
  );
  const hydrated = React.useSyncExternalStore(
    subscribeHydrated,
    () => true,
    () => false
  );
  const [revision, setRevision] = React.useState(0);

  const persist = React.useCallback((updater: (prev: DemoWorkspaceState) => DemoWorkspaceState) => {
    const current = getDemoSnapshot();
    const next = updater(current);
    const raw = serializeDemoState(next);
    cachedRaw = raw;
    cachedParsed = next;
    window.localStorage.setItem(STORAGE_KEY, raw);
    window.dispatchEvent(new Event(STORE_EVENT));
  }, []);

  const updateProfile = React.useCallback(
    (profile: SampleCreatorProfile) => {
      persist((prev) => ({ ...prev, profile }));
    },
    [persist]
  );

  const updateTipConfig = React.useCallback(
    (tipConfig: SampleTipConfig) => {
      persist((prev) => ({ ...prev, tipConfig }));
    },
    [persist]
  );

  const saveMembershipTier = React.useCallback(
    (tier: SampleMembershipTier) => {
      persist((prev) => {
        const exists = prev.memberships.some((m) => m.id === tier.id);
        return {
          ...prev,
          memberships: exists
            ? prev.memberships.map((m) => (m.id === tier.id ? tier : m))
            : [...prev.memberships, tier],
        };
      });
    },
    [persist]
  );

  const toggleMembershipActive = React.useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        memberships: prev.memberships.map((m) =>
          m.id === id ? { ...m, isActive: !m.isActive } : m
        ),
      }));
    },
    [persist]
  );

  const cancelDemoMembership = React.useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        supporterMemberships: prev.supporterMemberships.map((m) =>
          m.id === id ? { ...m, status: "cancelled" as const } : m
        ),
      }));
    },
    [persist]
  );

  const unlinkDemoWallet = React.useCallback(() => {
    persist((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        walletAddress: "",
        walletState: "disconnected",
      },
    }));
  }, [persist]);

  const markNotificationRead = React.useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      }));
    },
    [persist]
  );

  const markAllNotificationsRead = React.useCallback(() => {
    persist((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, isRead: true })),
    }));
  }, [persist]);

  const resetDemoState = React.useCallback(() => {
    cachedRaw = null;
    cachedParsed = INITIAL_SNAPSHOT;
    storeRevision += 1;
    setRevision(storeRevision);
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event(STORE_EVENT));
  }, []);

  return (
    <DemoStoreContext.Provider
      value={{
        state,
        hydrated,
        revision,
        updateProfile,
        updateTipConfig,
        saveMembershipTier,
        toggleMembershipActive,
        cancelDemoMembership,
        unlinkDemoWallet,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoState,
      }}
    >
      {children}
    </DemoStoreContext.Provider>
  );
}

export function useDemoStore() {
  const ctx = React.useContext(DemoStoreContext);
  if (!ctx) {
    throw new Error("useDemoStore must be used inside DemoStoreProvider.");
  }
  return ctx;
}
