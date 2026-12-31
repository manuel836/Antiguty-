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
import { computeOutboxBackoffMs } from "@/entities/session/lib/outbox-sync";
import {
  clearPrivateLocalData,
  hasPendingLocalSyncWork,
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

const OUTBOX_EVENT = "ironledger:outbox-changed";
const AUTO_SYNC_DEBOUNCE_MS = 2000;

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
  const failureCountRef = useRef(0);
  const scheduledTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runSyncRef = useRef<
    (uid: string, options?: { force?: boolean }) => Promise<void>
  >(async () => {});

  const clearScheduledSync = useCallback(() => {
    if (scheduledTimerRef.current !== null) {
      clearTimeout(scheduledTimerRef.current);
      scheduledTimerRef.current = null;
    }
  }, []);

  const runSync = useCallback(
    async (uid: string, options: { force?: boolean } = {}) => {
      if (syncLockRef.current || (typeof navigator !== "undefined" && !navigator.onLine)) {
        return;
      }
      if (!options.force) {
        const hasWork = await hasPendingLocalSyncWork(localDb, uid);
        if (!hasWork) {
          return;
        }
      }
      syncLockRef.current = true;
      setSyncing(true);
      setSyncError(null);
      try {
        const result = await syncAllLocalDataToCloud(localDb, uid);
        if (result.failedCount > 0) {
          failureCountRef.current += 1;
          setSyncError(
            `${result.failedCount} cambio(s) pendientes de reintento automático.`,
          );
          clearScheduledSync();
          const backoffMs = computeOutboxBackoffMs(failureCountRef.current);
          scheduledTimerRef.current = setTimeout(() => {
            scheduledTimerRef.current = null;
            if (typeof navigator !== "undefined" && navigator.onLine) {
              void runSyncRef.current(uid);
            }
          }, backoffMs);
        } else {
          failureCountRef.current = 0;
          setLastSyncedAt(new Date().toISOString());
        }
        onOutboxChanged?.();
      } catch (err) {
        failureCountRef.current += 1;
        setSyncError(
          err instanceof Error
            ? err.message
            : "No se pudo completar la sincronización.",
        );
        clearScheduledSync();
        const backoffMs = computeOutboxBackoffMs(failureCountRef.current);
        scheduledTimerRef.current = setTimeout(() => {
          scheduledTimerRef.current = null;
          if (typeof navigator !== "undefined" && navigator.onLine) {
            void runSyncRef.current(uid);
          }
        }, backoffMs);
      } finally {
        syncLockRef.current = false;
        setSyncing(false);
      }
    },
    [clearScheduledSync, onOutboxChanged],
  );

  useEffect(() => {
    runSyncRef.current = runSync;
  }, [runSync]);

  useEffect(() => {
    let cancelled = false;
    let generation = 0;
    let unsubCollections: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(firebaseAuth, (nextUser) => {
      generation += 1;
      const myGeneration = generation;
      unsubCollections?.();
      unsubCollections = null;
      clearScheduledSync();
      failureCountRef.current = 0;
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
        await runSync(nextUser.uid, { force: true });
      };
      void activateForUser();
    });

    return () => {
      cancelled = true;
      clearScheduledSync();
      unsubCollections?.();
      unsubAuth();
    };
  }, [clearScheduledSync, onOutboxChanged, runSync]);

  // Auto-sync al recuperar conexión o tras nuevas mutaciones locales (con debounce)
  useEffect(() => {
    if (!user || typeof window === "undefined") {
      return;
    }
    const uid = user.uid;

    const handleOnline = () => {
      clearScheduledSync();
      failureCountRef.current = 0;
      void runSync(uid);
    };

    const handleOutboxChanged = () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        return;
      }
      if (syncLockRef.current) {
        return;
      }
      clearScheduledSync();
      scheduledTimerRef.current = setTimeout(() => {
        scheduledTimerRef.current = null;
        void runSync(uid);
      }, AUTO_SYNC_DEBOUNCE_MS);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener(OUTBOX_EVENT, handleOutboxChanged);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener(OUTBOX_EVENT, handleOutboxChanged);
      clearScheduledSync();
    };
  }, [clearScheduledSync, runSync, user]);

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
    clearScheduledSync();
    failureCountRef.current = 0;
    await runSync(user.uid, { force: true });
  }, [clearScheduledSync, runSync, signInAndSync, user]);

  const signOutAccount = useCallback(async () => {
    setSyncError(null);
    clearScheduledSync();
    failureCountRef.current = 0;
    await signOutFirebase();
    await clearPrivateLocalData(localDb);
    writeLastCloudUid(null);
    onOutboxChanged?.();
    setLastSyncedAt(null);
  }, [clearScheduledSync, onOutboxChanged]);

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
