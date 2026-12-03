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

import { authApi, getCsrfToken, getStoredCsrfToken, clearCsrfToken, type RegisterInput } from "./api";
import { redirectAfterAuth } from "@/lib/redirect";

const CACHE_KEY = "lernia.user";
const RESTORE_PATHS = [
  "/app",
  "/sys-admin",
  "/teacher",
  "/student",
  "/notifications",
  "/login",
  "/register",
];

type AuthContextValue = {
  user: UserProfile | null;
  accessToken: string | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (input: RegisterInput) => Promise<AuthSession>;
  logout: () => Promise<void>;
  updateUser: (user: UserProfile) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

let refreshInFlight: Promise<AuthSession> | null = null;

/**
 * A refresh token can only be used once (rotation). If several
 * components/effects refresh at the same time, reuse the same promise so
 * a second request is not rejected and the session is not cleared.
 */
function refreshSession(): Promise<AuthSession> {
  if (!refreshInFlight) {
    refreshInFlight = authApi.refresh().finally(() => {
      refreshInFlight = null;
    });
  }

  return refreshInFlight;
}


function readCachedUser(): UserProfile | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

function writeCachedUser(user: UserProfile | null): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    if (user) {
      window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(user));
    } else {
      window.sessionStorage.removeItem(CACHE_KEY);
    }
  } catch {
    // sessionStorage may be blocked; ignore failures.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const applySession = useCallback((session: AuthSession) => {
    setAccessToken(session.accessToken);
    setUser(session.user);
    writeCachedUser(session.user);
    setReady(true);
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    writeCachedUser(null);
  }, []);

  useEffect(() => {
    let cancelled = false;

    // Fetch CSRF token on startup if not already fetched
    if (!getStoredCsrfToken()) {
      getCsrfToken()
        .then(() => {
          // CSRF token is now stored in the api module's internal state
        })
        .catch((err) => {
          if (!cancelled) {
            console.error("Failed to fetch CSRF token:", err);
          }
        });
    }

    const cached = readCachedUser();
    if (cached) {
      setUser(cached);
    }

    const path = window.location.pathname;
    const needsRestore =
      cached !== null ||
      RESTORE_PATHS.some(
        (prefix) => path === prefix || path.startsWith(`${prefix}/`),
      );

    if (!needsRestore) {
      setReady(true);
      return () => {
        cancelled = true;
      };
    }

    refreshSession()
      .then((session) => {
        if (!cancelled) {
          applySession(session);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearSession();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setReady(true);
        }
      });
  }, [applySession, clearSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const csrf = getStoredCsrfToken();
      const session = await authApi.login(email, password, csrf ?? undefined);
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
    writeCachedUser(nextUser);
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