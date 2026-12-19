"use client";

import type { AuthSession, UserProfile } from "@lernialms/shared";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  authApi,
  ensureCsrfToken,
  getSchoolSlug,
  getStoredCsrfToken,
  setSessionExpiredHandler,
  setSessionRecoveryHandler,
  type RegisterInput,
} from "./api";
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

/**
 * One browser can hold two sessions at once (admin on the main site,
 * teacher/student on a school portal). A session only belongs to this
 * page when the role matches the surface: admins/superadmins on the main
 * site (no school slug), teachers/students on their own school portal
 * (slug equal to the user's school). A refreshed session for the other
 * surface is ignored here — it stays valid in its own tab and must not
 * be shown or revoked from this one. The main site has no slug and only
 * keeps admins/superadmins; teacher/student sessions are portal-only.
 */
function sessionBelongsToThisSurface(user: UserProfile): boolean {
  const slug = getSchoolSlug();
  if (!slug) {
    return user.role === "ADMIN" || user.role === "SUPERADMIN";
  }
  if (user.role === "TEACHER" || user.role === "STUDENT") {
    return user.schoolSlug === slug;
  }
  return user.role === "SUPERADMIN";
}

/**
 * When the session cannot be renewed, send the user to the login page of the
 * area they were using. The `next` and `expired` parameters keep the page they
 * wanted and let the login page say why a new sign-in is needed.
 */
let redirectingToLogin = false;

function redirectToLoginAfterExpiry(): void {
  if (typeof window === "undefined" || redirectingToLogin) return;

  const { pathname, search } = window.location;
  if (pathname.endsWith("/login")) return;

  redirectingToLogin = true;

  const loginPath = pathname.startsWith("/teacher")
    ? "/teacher/login"
    : pathname.startsWith("/student")
      ? "/student/login"
      : "/login";
  const next = encodeURIComponent(`${pathname}${search}`);
  window.location.replace(`${loginPath}?next=${next}&expired=1`);
}

function refreshLockKey(): string {
  const slug = getSchoolSlug();
  return slug ? `${REFRESH_LOCK_KEY}:${slug}` : REFRESH_LOCK_KEY;
}

function readLock(): number {
  try {
    const raw = window.localStorage.getItem(refreshLockKey());
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

function writeLock(): void {
  try {
    window.localStorage.setItem(refreshLockKey(), String(Date.now()));
  } catch {
    // Storage can be blocked (private mode); the per-tab promise still helps.
  }
}

function clearLock(): void {
  try {
    window.localStorage.removeItem(refreshLockKey());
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

  const hasSessionRef = useRef(user !== null);
  hasSessionRef.current = user !== null;

  // A request that fails with 401 (expired access token after the laptop
  // slept, for example) renews the session once and repeats the call. When
  // renewing also fails, the user goes back to the login page.
  useEffect(() => {
    setSessionRecoveryHandler(async () => {
      try {
        const session = await refreshSession();
        if (!sessionBelongsToThisSurface(session.user)) return null;
        applySession(session);
        return session.accessToken;
      } catch {
        return null;
      }
    });

    setSessionExpiredHandler(() => {
      if (!hasSessionRef.current) return;
      clearSession();
      redirectToLoginAfterExpiry();
    });

    return () => {
      setSessionRecoveryHandler(null);
      setSessionExpiredHandler(null);
    };
  }, [applySession, clearSession]);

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
        if (!cancelled && sessionBelongsToThisSurface(session.user)) {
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

  // Presence heartbeat: mark the user as active on the server every 5 minutes
  // and when the tab becomes visible again, so "online" status is accurate.
  useEffect(() => {
    if (!accessToken) return;

    let cancelled = false;
    const ping = async () => {
      if (cancelled || document.visibilityState !== "visible") return;
      try {
        await authApi.heartbeat(accessToken);
      } catch {
        // Ignore: recovery/expiry is handled by the request layer.
      }
    };

    void ping();
    const interval = window.setInterval(() => {
      void ping();
    }, 5 * 60 * 1000);

    const onVisible = () => {
      if (document.visibilityState === "visible") void ping();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [accessToken]);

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