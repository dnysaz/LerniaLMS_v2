"use client";

import type { AuthSession, UserProfile } from "@lernialms/shared";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { authApi, ensureCsrfToken, getStoredCsrfToken, type RegisterInput } from "./api";
import { redirectAfterAuth } from "@/lib/redirect";

type AuthContextValue = {
  user: UserProfile | null;
  accessToken: string | null;
  ready: boolean;
  login: (
    email: string,
    password: string,
    role?: "TEACHER" | "STUDENT",
  ) => Promise<UserProfile>;
  register: (input: RegisterInput) => Promise<AuthSession>;
  logout: () => Promise<void>;
  updateUser: (user: UserProfile) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

let refreshInFlight: Promise<AuthSession> | null = null;

/**
 * The server rotates the refresh token on every call and treats a second use of
 * an old token as theft (it then ends every session of the user). Two browser
 * tabs that reload at the same time would otherwise send the same token twice.
 * This lock makes the tabs take turns. It expires on its own if a tab closes.
 */
const REFRESH_LOCK_KEY = "auth:refresh-lock";
const REFRESH_LOCK_TTL_MS = 15_000;
const REFRESH_LOCK_WAIT_MS = 20_000;

function readLock(): number {
  try {
    const raw = window.localStorage.getItem(REFRESH_LOCK_KEY);
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

function writeLock(): void {
  try {
    window.localStorage.setItem(REFRESH_LOCK_KEY, String(Date.now()));
  } catch {
    // Storage can be blocked (private mode); the per-tab promise still helps.
  }
}

function clearLock(): void {
  try {
    window.localStorage.removeItem(REFRESH_LOCK_KEY);
  } catch {
    // Ignore: nothing to release.
  }
}

async function waitForOtherTabRefresh(): Promise<void> {
  const deadline = Date.now() + REFRESH_LOCK_WAIT_MS;

  while (Date.now() < deadline) {
    const startedAt = readLock();
    if (!startedAt || Date.now() - startedAt > REFRESH_LOCK_TTL_MS) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

/**
 * A refresh token can only be used once (rotation). If several
 * components/effects refresh at the same time, reuse the same promise so
 * a second request is not rejected and the session is not cleared.
 */
function refreshSession(): Promise<AuthSession> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      if (typeof window !== "undefined") {
        await waitForOtherTabRefresh();
        writeLock();
      }

      try {
        return await authApi.refresh();
      } finally {
        if (typeof window !== "undefined") clearLock();
      }
    })().finally(() => {
      refreshInFlight = null;
    });
  }

  return refreshInFlight;
}


export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const applySession = useCallback((session: AuthSession) => {
    setAccessToken(session.accessToken);
    setUser(session.user);
    setReady(true);
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      // Make sure the CSRF token is available before any cookie-authenticated
      // request (refresh/logout) is sent.
      await ensureCsrfToken();
      if (cancelled) return;

      // Restore on every page, including the landing page. The refresh cookie
      // is HttpOnly, so this call is the only way to know that a session exists.
      // Without a session the call fails with 401 and the visitor stays a guest.
      try {
        const session = await refreshSession();
        if (!cancelled) {
          applySession(session);
        }
      } catch {
        if (!cancelled) {
          clearSession();
        }
      } finally {
        if (!cancelled) {
          setReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [applySession, clearSession]);

  const login = useCallback(
    async (email: string, password: string, role?: "TEACHER" | "STUDENT") => {
      const csrf = getStoredCsrfToken();
      const session = await authApi.login(email, password, role, csrf ?? undefined);
      applySession(session);
      return session.user;
    },
    [applySession],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const csrf = getStoredCsrfToken();
      const session = await authApi.register(input, csrf ?? undefined);
      applySession(session);
      return session;
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout(accessToken);
    } catch {
      // Local session is still cleared even when the server is unreachable.
    }

    clearSession();
  }, [accessToken, clearSession]);

  const updateUser = useCallback((nextUser: UserProfile) => {
    setUser(nextUser);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, accessToken, ready, login, register, logout, updateUser }),
    [user, accessToken, ready, login, register, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return context;
}