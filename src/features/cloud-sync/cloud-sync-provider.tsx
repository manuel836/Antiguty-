"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  clearPrivateLocalData,
  readLastCloudUid,
  subscribeUserCloudCollections,
  syncAllLocalDataToCloud,
  writeLastCloudUid,
} from "@/features/cloud-sync/firestore-live";
import { localDb } from "@/shared/db/local-db";
import {
  firebaseAuth,
  signInWithGooglePopup,
  signOutFirebase,
} from "@/shared/firebase/client";

const POPUP_FALLBACK_CODES = new Set([
  "auth/popup-blocked",
  "auth/popup-closed-by-user",
  "auth/cancelled-popup-request",
  "auth/unauthorized-domain",
]);

export interface CloudSyncContextValue {
  user: User | null;
  authReady: boolean;
  syncing: boolean;
  lastSyncedAt: string | null;
  syncError: string | null;
  needsExternalBrowser: boolean;
  signInAndSync: () => Promise<void>;
  syncNow: () => Promise<void>;
  signOutAccount: () => Promise<void>;
}

const CloudSyncContext = createContext<CloudSyncContextValue | null>(null);

export function CloudSyncProvider({
  children,
  onOutboxChanged,
}: {
  children: ReactNode;
  onOutboxChanged?: () => void;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [needsExternalBrowser, setNeedsExternalBrowser] = useState(false);
  const syncLockRef = useRef(false);

  const runSync = useCallback(
    async (uid: string) => {
      if (syncLockRef.current || (typeof navigator !== "undefined" && !navigator.onLine)) {
        return;
      }
      syncLockRef.current = true;
      setSyncing(true);
      setSyncError(null);
      try {
        await syncAllLocalDataToCloud(localDb, uid);
        setLastSyncedAt(new Date().toISOString());
        onOutboxChanged?.();
      } catch (err) {
        setSyncError(
          err instanceof Error
            ? err.message
            : "No se pudo completar la sincronización.",
        );
      } finally {
        syncLockRef.current = false;
        setSyncing(false);
      }
    },
    [onOutboxChanged],
  );

  useEffect(() => {
    let cancelled = false;
    let generation = 0;
    let unsubCollections: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(firebaseAuth, (nextUser) => {
      generation += 1;
      const myGeneration = generation;
      unsubCollections?.();
      unsubCollections = null;
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        return;
      }
      const activateForUser = async () => {
        const prevUid = readLastCloudUid();
        if (prevUid && prevUid !== nextUser.uid) {
          await clearPrivateLocalData(localDb);
          if (cancelled || generation !== myGeneration) {
            return;
          }
          onOutboxChanged?.();
        }
        if (cancelled || generation !== myGeneration) {
          return;
        }
        writeLastCloudUid(nextUser.uid);
        unsubCollections = subscribeUserCloudCollections(
          localDb,
          nextUser.uid,
          () => {
            onOutboxChanged?.();
          },
          (err) => {
            setSyncError(
              err instanceof Error
                ? err.message
                : "Error al escuchar cambios en la nube.",
            );
          },
        );
        await runSync(nextUser.uid);
      };
      void activateForUser();
    });

    return () => {
      cancelled = true;
      unsubCollections?.();
      unsubAuth();
    };
  }, [onOutboxChanged, runSync]);

  const signInAndSync = useCallback(async () => {
    setSyncError(null);
    setNeedsExternalBrowser(false);
    try {
      if (typeof window !== "undefined" && window.self !== window.top) {
        setNeedsExternalBrowser(true);
      }
      await signInWithGooglePopup();
    } catch (err) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      if (POPUP_FALLBACK_CODES.has(code)) {
        setNeedsExternalBrowser(true);
        setSyncError(
          "El navegador bloqueó o cerró la ventana de acceso. Ábrelo en una pestaña nueva para iniciar sesión.",
        );
      } else {
        setSyncError("No se pudo iniciar sesión con Google.");
      }
    }
  }, []);

  const syncNow = useCallback(async () => {
    if (!user) {
      await signInAndSync();
      return;
    }
    await runSync(user.uid);
  }, [runSync, signInAndSync, user]);

  const signOutAccount = useCallback(async () => {
    setSyncError(null);
    await signOutFirebase();
    await clearPrivateLocalData(localDb);
    writeLastCloudUid(null);
    onOutboxChanged?.();
    setLastSyncedAt(null);
  }, [onOutboxChanged]);

  return (
    <CloudSyncContext.Provider
      value={{
        user,
        authReady,
        syncing,
        lastSyncedAt,
        syncError,
        needsExternalBrowser,
        signInAndSync,
        syncNow,
        signOutAccount,
      }}
    >
      {children}
    </CloudSyncContext.Provider>
  );
}

export function useCloudSync(): CloudSyncContextValue | null {
  return useContext(CloudSyncContext);
}
