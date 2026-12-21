import type { AuthSession, UserProfile } from "@lernialms/shared";

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/v1"
).replace(/\/$/, "");

export type ApiErrorDetails = {
  code?: string;
  /** Absolute epoch milliseconds when the client may try again. */
  retryAt?: number | null;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly retryAt: number | null;

  constructor(message: string, status: number, details: ApiErrorDetails = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = details.code;
    this.retryAt = details.retryAt ?? null;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string | null;
  csrfToken?: string | null;
  /** Internal: set after one refresh attempt, so a 401 is not retried again. */
  recovered?: boolean;
};

/**
 * Session recovery hooks. The auth provider registers them so a request that
 * fails with 401 (for example after the laptop slept until the access token
 * expired) can refresh the session once and try again. When the refresh also
 * fails, the provider clears the session and sends the user to the login page
 * instead of leaving them on a page that only shows "Unauthorized".
 */
type SessionRecovery = () => Promise<string | null>;
type SessionExpired = () => void;

let sessionRecovery: SessionRecovery | null = null;
let sessionExpired: SessionExpired | null = null;

export function setSessionRecoveryHandler(handler: SessionRecovery | null): void {
  sessionRecovery = handler;
}

export function setSessionExpiredHandler(handler: SessionExpired | null): void {
  sessionExpired = handler;
}

/** Endpoints that establish or renew a session must not trigger recovery. */
function isSessionLifecyclePath(path: string): boolean {
  return [
    "/auth/login",
    "/auth/refresh",
    "/auth/register",
    "/auth/logout",
    "/auth/forgot-password",
    "/auth/reset-password",
    "/auth/verify-email",
  ].some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export const SESSION_EXPIRED_MESSAGE = "Your session has ended. Please sign in again.";

type ErrorPayload = {
  message?: string | string[];
  code?: string;
  retryAt?: string;
  retryAfterSeconds?: number;
};

/**
 * Prefer the server's absolute reset time so a countdown stays correct after
 * a reload. Fall back to Retry-After (delta seconds) for proxy-generated 429s.
 */
function parseRetryTimestamp(
  payload: ErrorPayload | null,
  headers: Headers,
): number | null {
  if (typeof payload?.retryAt === "string") {
    const parsed = Date.parse(payload.retryAt);
    if (Number.isFinite(parsed)) return parsed;
  }

  const headerSeconds = Number(headers.get("Retry-After"));
  if (Number.isFinite(headerSeconds) && headerSeconds > 0) {
    return Date.now() + headerSeconds * 1000;
  }

  const bodySeconds = Number(payload?.retryAfterSeconds);
  if (Number.isFinite(bodySeconds) && bodySeconds > 0) {
    return Date.now() + bodySeconds * 1000;
  }

  return null;
}

/**
 * Resolve the current school subdomain slug. The middleware stores it in the
 * `school_slug` cookie; fall back to parsing the hostname for server calls.
 * Returns null on the main site (lernialms.com).
 */
export function getSchoolSlug(): string | null {
  if (typeof document !== "undefined") {
    const match = document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith("school_slug="));
    if (match) {
      const value = decodeURIComponent(match.slice("school_slug=".length));
      if (value) return value;
    }
  }

  if (typeof window !== "undefined") {
    const base = (
      process.env.NEXT_PUBLIC_BASE_DOMAIN ?? "lernialms.com"
    ).toLowerCase();
    const host = window.location.hostname.toLowerCase();
    const suffix = `.${base}`;
    if (host.endsWith(suffix)) {
      const label = host.slice(0, -suffix.length).split(".")[0];
      if (label && !["www", "api", "app"].includes(label)) {
        return label;
      }
    }
  }

  return null;
}

type RegisterInput = {
  schoolName: string;
  name: string;
  email: string;
  password: string;
  preferredLocale?: "id" | "en";
};

// Store CSRF token in memory
let csrfToken: string | null = null;

async function request<T>(
  path: string,
  {
    method = "GET",
    body,
    token,
    csrfToken: providedCsrfToken,
    recovered = false,
  }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };

  const schoolSlug = getSchoolSlug();
  if (schoolSlug) {
    headers["x-school-slug"] = schoolSlug;
  }

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  // Use provided CSRF token, otherwise fall back to stored token. For unsafe
  // methods we auto-fetch one so global API CSRF protection does not break
  // authenticated calls made before a page explicitly primed the token.
  let csrfToUse = providedCsrfToken || csrfToken;
  if (!csrfToUse && !["GET", "HEAD", "OPTIONS"].includes(method) && path !== "/csrf/token") {
    csrfToUse = (await ensureCsrfToken()) ?? null;
  }

  if (csrfToUse) {
    headers["X-CSRF-Token"] = csrfToUse;
  }

  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      credentials: "include",
      cache: "no-store",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      "Unable to reach the server. Check your connection and try again.",
      0,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  // The access token expired while the page kept running (for example after
  // the laptop slept with the browser open). Renew the session once, then
  // repeat the call with the new token. If renewing also fails, end the local
  // session and let the auth provider send the user to the login page.
  if (
    response.status === 401 &&
    token &&
    !recovered &&
    !isSessionLifecyclePath(path)
  ) {
    const nextToken = sessionRecovery ? await sessionRecovery() : null;

    if (nextToken) {
      return request<T>(path, {
        method,
        body,
        token: nextToken,
        csrfToken: providedCsrfToken,
        recovered: true,
      });
    }

    sessionExpired?.();
    throw new ApiError(SESSION_EXPIRED_MESSAGE, 401);
  }

  const payload = (await response.json().catch(() => null)) as
    | (ErrorPayload & Record<string, unknown>)
    | null;

  if (!response.ok) {
    const rawMessage = payload?.message;
    const message = Array.isArray(rawMessage)
      ? rawMessage.join(", ")
      : rawMessage;

    throw new ApiError(
      message || "Something went wrong on the server. Please try again shortly.",
      response.status,
      {
        code: payload?.code,
        retryAt: parseRetryTimestamp(payload, response.headers),
      },
    );
  }

  return payload as T;
}

/**
 * Fetch a new CSRF token from the server.
 * This sets the csrf cookie and returns the token.
 */
export async function getCsrfToken(): Promise<string | null> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const schoolSlug = getSchoolSlug();
  if (schoolSlug) {
    headers["x-school-slug"] = schoolSlug;
  }

  const response = await fetch(`${API_URL}/csrf/token`, {
    method: "GET",
    headers,
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch CSRF token");
  }

  const data = await response.json() as { csrfToken: string };
  csrfToken = data.csrfToken;
  return csrfToken;
}

/**
 * Get the current CSRF token if already stored.
 */
export function getStoredCsrfToken(): string | null {
  return csrfToken;
}

/**
 * Clear the stored CSRF token (e.g., after a successful login).
 */
export function clearCsrfToken(): void {
  csrfToken = null;
}

/**
 * Returns the stored CSRF token, fetching one when the page has not done it
 * yet. Public auth forms (forgot/reset/verify) can run before the provider
 * has fetched the token.
 */
let csrfTokenPromise: Promise<string | undefined> | null = null;

export async function ensureCsrfToken(): Promise<string | undefined> {
  if (csrfToken) {
    return csrfToken;
  }
  if (csrfTokenPromise) {
    return csrfTokenPromise;
  }

  csrfTokenPromise = (async () => {
    try {
      return (await getCsrfToken()) ?? undefined;
    } catch {
      return undefined;
    } finally {
      csrfTokenPromise = null;
    }
  })();

  return csrfTokenPromise;
}

// Export all original API modules
export const authApi = {
  login(
    email: string,
    password: string,
    role?: "TEACHER" | "STUDENT",
    csrfToken?: string,
  ) {
    return request<AuthSession>("/auth/login", {
      method: "POST",
      body: { email, password, ...(role ? { role } : {}) },
      csrfToken,
    });
  },

  register(input: RegisterInput, csrfToken?: string) {
    return request<AuthSession>("/auth/register", {
      method: "POST",
      body: input,
      csrfToken,
    });
  },

  refresh() {
    return request<AuthSession>("/auth/refresh", {
      method: "POST",
      // The header token must come from this surface's cookie: fetch it
      // fresh when this tab has none yet, because the in-memory token may
      // belong to the other surface (main site vs school portal).
      csrfToken: getStoredCsrfToken() ?? undefined,
    });
  },

  forgotPassword(email: string, csrfToken?: string) {
    return request<{ message: string }>("/auth/forgot-password", {
      method: "POST",
      body: { email },
      csrfToken,
    });
  },

  resetPasswordWithToken(token: string, newPassword: string, csrfToken?: string) {
    return request<{ email: string }>("/auth/reset-password", {
      method: "POST",
      body: { token, newPassword },
      csrfToken,
    });
  },

  verifyEmail(token: string, csrfToken?: string) {
    return request<{ email: string; verified: boolean }>("/auth/verify-email", {
      method: "POST",
      body: { token },
      csrfToken,
    });
  },

  resendVerification(token: string | null, userId?: string, csrfToken?: string) {
    const body: { userId?: string } = {};
    if (userId) body.userId = userId;
    return request<{ sent: boolean; alreadyVerified: boolean }>(
      "/auth/verify-email/resend",
      { method: "POST", token, body, csrfToken },
    );
  },

  /**
   * Preview which school subdomain a school name would receive at
   * registration. `available` means the exact name-derived slug is free;
   * otherwise `slug` is the next free candidate.
   */
  checkSubdomain(
    name: string,
    opts?: { slug?: string; schoolId?: string | null },
  ) {
    const params = new URLSearchParams();
    if (name) params.set("name", name);
    if (opts?.slug) params.set("slug", opts.slug);
    if (opts?.schoolId) params.set("schoolId", opts.schoolId);
    return request<{
      slug: string;
      baseSlug: string;
      available: boolean;
      reserved: boolean;
    }>(`/public/schools/slug-availability?${params.toString()}`);
  },

  /** Unauthenticated variant used from the login page before sign-in. */
  resendVerificationByEmail(email: string, csrfToken?: string) {
    return request<{ message: string }>("/auth/verify-email/resend-by-email", {
      method: "POST",
      body: { email },
      csrfToken,
    });
  },

  logout(token: string | null) {
    return request<void>("/auth/logout", {
      method: "POST",
      token,
      csrfToken: getStoredCsrfToken(),
    });
  },

  me(token: string) {
    return request<UserProfile>("/auth/me", { token });
  },

  updateMe(
    token: string | null,
    body: {
      name?: string;
      avatarUrl?: string | null;
      phone?: string | null;
      bio?: string | null;
      address?: string | null;
      parentName?: string | null;
      previousSchool?: string | null;
      entryYear?: number | null;
      preferredLocale?: "id" | "en";
    },
    csrfToken?: string,
  ) {
    return request<UserProfile>("/auth/me", { method: "PATCH", body, token, csrfToken });
  },

  changePassword(
    token: string | null,
    body: { currentPassword: string; newPassword: string; confirmPassword?: string },
    csrfToken?: string,
  ) {
    return request<{ id: string }>("/auth/password", {
      method: "PATCH",
      body,
      token,
      csrfToken,
    });
  },

  deleteMe(token: string | null, password: string) {
    return request<void>("/auth/me", {
      method: "DELETE",
      body: { password },
      token,
    });
  },

  heartbeat(token: string | null) {
    return request<{ ok: boolean; lastSeenAt: string }>("/auth/heartbeat", {
      method: "POST",
      token,
      csrfToken: getStoredCsrfToken(),
    });
  },
};

export type ContactInput = {
  name: string;
  email: string;
  institution?: string;
  subject: string;
  message: string;
  website?: string;
};

export const contactApi = {
  async send(input: ContactInput) {
    const csrf = await ensureCsrfToken();
    return request<{ sent: boolean }>("/contact", {
      method: "POST",
      body: input,
      csrfToken: csrf,
    });
  },
};

export type ClassDayLesson = {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  type: string;
  url: string | null;
  embedUrl: string | null;
  content: string | null;
  order: number;
};

export type ClassDayQuiz = {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  kind: string;
  status: string;
  dueDate: string | null;
  questionCount: number;
};

export type ClassDayCourse = {
  id: string;
  title: string;
  status: string;
  classId: string | null;
  className: string | null;
  lessonCount: number;
};

export type ClassDayStudent = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  studentCode: string | null;
  status: string;
  lastLoginAt: string | null;
  lastSeenAt: string | null;
  isOnline: boolean;
  attendanceId: string | null;
  attendanceStatus: string | null;
};

export type ClassSessionDay = {
  id: string;
  classId: string;
  date: string;
  topic: string;
  notes: string | null;
  courseId: string | null;
  courseTitle: string | null;
  quizId: string | null;
  quizTitle: string | null;
  quizKind: string | null;
  lessonIds: string[];
  lessons: ClassDayLesson[];
  createdAt: string;
  updatedAt: string;
};

export type ClassDay = {
  classroom: {
    id: string;
    code: string;
    name: string;
    description: string | null;
    imageUrl: string | null;
    maxStudents: number | null;
    isActive: boolean;
    schoolId: string;
    homeroomTeacherId: string | null;
    homeroomTeacherName: string | null;
    studentCount: number;
    scheduleDays: number[];
    createdAt: string;
    updatedAt: string;
  };
  date: string;
  session: ClassSessionDay | null;
  recentSessions: ClassSessionDay[];
  students: ClassDayStudent[];
  courses: ClassDayCourse[];
  lessons: ClassDayLesson[];
  quizzes: ClassDayQuiz[];
  attendanceSummary: {
    present: number;
    sick: number;
    excused: number;
    absent: number;
    unrecorded: number;
    total: number;
  };
  myAttendance: { id: string; status: string } | null;
};

export const classesApi = {
  list(
    token: string | null,
    query?: {
      search?: string;
      page?: number;
      limit?: number;
      /** Superadmin only: read the classes of one school. */
      schoolId?: string;
    },
  ) {
    const params = new URLSearchParams();
    if (query?.search) params.set("search", query.search);
    if (query?.schoolId) params.set("schoolId", query.schoolId);
    if (query?.page) params.set("page", String(query.page));
    if (query?.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{ items: unknown[]; total: number; page: number; limit: number }>(
      `/classes${qs ? `?${qs}` : ""}`,
      { token },
    );
  },
  create(token: string | null, body: unknown) {
    return request("/classes", { method: "POST", body, token });
  },
  update(token: string | null, id: string, body: unknown) {
    return request(`/classes/${id}`, { method: "PATCH", body, token });
  },
  remove(token: string | null, id: string) {
    return request(`/classes/${id}`, { method: "DELETE", token });
  },
  day(token: string | null, id: string, date?: string) {
    const qs = date ? `?date=${encodeURIComponent(date)}` : "";
    return request<ClassDay>(`/classes/${id}/day${qs}`, { token });
  },
  setCourse(token: string | null, id: string, courseId: string, attach: boolean) {
    return request<{ courseId: string; classId: string | null }>(
      `/classes/${id}/courses`,
      { method: "PUT", body: { courseId, attach }, token },
    );
  },
};

export const usersApi = {
  list(
    token: string | null,
    query?: {
      search?: string;
      page?: number;
      limit?: number;
      role?: string;
      status?: string;
      classId?: string;
    },
  ) {
    const params = new URLSearchParams();
    if (query?.search) params.set("search", query.search);
    if (query?.page) params.set("page", String(query.page));
    if (query?.limit) params.set("limit", String(query.limit));
    if (query?.role) params.set("role", query.role);
    if (query?.status) params.set("status", query.status);
    if (query?.classId) params.set("classId", query.classId);
    const qs = params.toString();
    return request<{ items: unknown[]; total: number; page: number; limit: number }>(
      `/users${qs ? `?${qs}` : ""}`,
      { token },
    );
  },
  create(token: string | null, body: unknown) {
    return request("/users", { method: "POST", body, token });
  },
  createStudent(token: string | null, body: unknown) {
    return request("/users/students", { method: "POST", body, token });
  },
  bulkCreateStudents(token: string | null, students: Array<{ name: string }>) {
    return request("/users/students/bulk", {
      method: "POST",
      body: { students },
      token,
    });
  },
  createTeacher(token: string | null, body: unknown) {
    return request("/users/teachers", { method: "POST", body, token });
  },
  assignClass(token: string | null, id: string, classId: string | null) {
    return request(`/users/${id}/class`, {
      method: "PATCH",
      body: { classId },
      token,
    });
  },
  resetPassword(token: string | null, id: string) {
    return request<{
      id: string;
      email: string;
      temporaryPassword: string;
      resetLinkEmailPending: boolean;
      emailError: string | null;
    }>(`/users/${id}/reset-password`, { method: "POST", token });
  },
  emailStatus(token: string | null) {
    return request<{
      configured: boolean;
      provider: string | null;
      message: string;
      lastError: string | null;
    }>("/users/email-status", { token });
  },
  findOne(token: string | null, id: string) {
    return request<unknown>(`/users/${id}`, { token });
  },
  update(token: string | null, id: string, body: unknown) {
    return request(`/users/${id}`, { method: "PATCH", body, token });
  },
  remove(token: string | null, id: string) {
    return request(`/users/${id}`, { method: "DELETE", token });
  },
};

export type UploadedImage = {
  key: string;
  url: string;
  size: number;
  contentType: string;
};

export type PresignedUpload = {
  key: string;
  uploadUrl: string;
  url: string;
  contentType: string;
  expiresIn: number;
};

export const uploadsApi = {
  uploadImage(
    token: string | null,
    dataUrl: string,
    folder: "avatar" | "logo" | "cover" | "misc" = "misc",
  ) {
    return request<UploadedImage>("/storage/images", {
      method: "POST",
      body: { dataUrl, folder },
      token,
    });
  },
  /**
   * @deprecated Use `uploadFile` (presigned PUT) for PDFs. This data-URL route
   * is limited to ~750 KB by the API body parser; presigned uploads support
   * files up to 5 MB.
   */
  uploadDocument(
    token: string | null,
    dataUrl: string,
    folder: "syllabus" | "misc" = "syllabus",
  ) {
    return request<UploadedImage>("/storage/documents", {
      method: "POST",
      body: { dataUrl, folder },
      token,
    });
  },
  /**
   * Uploads a PDF through the API. The file goes over the same origin as every
   * other call, so it works even when the bucket has no CORS rule for the
   * browser's direct PUT.
   */
  async uploadFile(
    token: string | null,
    file: File,
    folder: "syllabus" | "avatar" | "logo" | "cover" | "lessons" | "misc" = "misc",
    recovered = false,
  ): Promise<PresignedUpload> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/pdf",
      "x-upload-folder": folder,
    };
    const schoolSlug = getSchoolSlug();
    if (schoolSlug) headers["x-school-slug"] = schoolSlug;
    if (token) headers.Authorization = `Bearer ${token}`;
    const csrf = (await ensureCsrfToken()) ?? null;
    if (csrf) headers["X-CSRF-Token"] = csrf;

    let response: Response;
    try {
      response = await fetch(`${API_URL}/storage/documents/upload`, {
        method: "POST",
        headers,
        credentials: "include",
        cache: "no-store",
        body: file,
      });
    } catch {
      throw new ApiError(
        "Unable to reach the server. Check your connection and try again.",
        0,
      );
    }

    const payload = (await response.json().catch(() => null)) as
      | (ErrorPayload & Record<string, unknown>)
      | null;

    if (!response.ok) {
      if (response.status === 401 && token && !recovered) {
        const nextToken = sessionRecovery ? await sessionRecovery() : null;
        if (nextToken) {
          return uploadsApi.uploadFile(nextToken, file, folder, true);
        }
        sessionExpired?.();
        throw new ApiError(SESSION_EXPIRED_MESSAGE, 401);
      }

      const rawMessage = payload?.message;
      throw new ApiError(
        (Array.isArray(rawMessage) ? rawMessage.join(", ") : rawMessage) ||
          "The PDF could not be uploaded. Please try again.",
        response.status,
      );
    }

    return payload as unknown as PresignedUpload;
  },
};

export const coursesApi = {
  list(
    token: string | null,
    query?: {
      search?: string;
      page?: number;
      limit?: number;
      /** Only the syllabus screen sets this, so teacher materials stay out. */
      isSyllabus?: boolean;
    },
  ) {
    const params = new URLSearchParams();
    if (query?.search) params.set("search", query.search);
    if (query?.page) params.set("page", String(query.page));
    if (query?.limit) params.set("limit", String(query.limit));
    if (query?.isSyllabus !== undefined)
      params.set("isSyllabus", String(query.isSyllabus));
    const qs = params.toString();
    return request<{ items: unknown[]; total: number; page: number; limit: number }>(
      `/courses${qs ? `?${qs}` : ""}`,
      { token },
    );
  },
  create(token: string | null, body: unknown) {
    return request("/courses", { method: "POST", body, token });
  },
  get(token: string | null, id: string) {
    return request<Record<string, unknown>>(`/courses/${id}`, { token });
  },
  update(token: string | null, id: string, body: unknown) {
    return request(`/courses/${id}`, { method: "PATCH", body, token });
  },
  remove(token: string | null, id: string) {
    return request(`/courses/${id}`, { method: "DELETE", token });
  },
};

export type ApiCertificate = {
  id: string;
  serial: string;
  issuedAt: string;
  revokedAt: string | null;
  student: { id: string; name: string; email: string };
  course: { id: string; title: string };
  school: { id: string; name: string };
};

export const certificatesApi = {
  list(token: string | null) {
    return request<ApiCertificate[]>("/certificates", { token });
  },
  async download(token: string | null, id: string): Promise<Blob> {
    const response = await fetch(
      `${API_URL}/certificates/${encodeURIComponent(id)}/download`,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        credentials: "include",
      },
    );
    if (!response.ok) {
      throw new ApiError("Certificate download failed", response.status);
    }
    return response.blob();
  },
};

export const quizzesApi = {
  list(token: string | null, courseId?: string) {
    const qs = courseId ? `?courseId=${encodeURIComponent(courseId)}` : "";
    return request<{ items: unknown[]; total: number }>(`/quizzes${qs}`, { token });
  },
  get(token: string | null, id: string) {
    return request<Record<string, unknown>>(`/quizzes/${id}`, { token });
  },
  create(token: string | null, body: unknown) {
    return request("/quizzes", { method: "POST", body, token });
  },
  update(token: string | null, id: string, body: unknown) {
    return request(`/quizzes/${id}`, { method: "PATCH", body, token });
  },
  remove(token: string | null, id: string) {
    return request(`/quizzes/${id}`, { method: "DELETE", token });
  },
};

export const reportsApi = {
  teacherRecap(
    token: string | null,
    query?: {
      courseId?: string;
      quizId?: string;
      assignmentId?: string;
      from?: string;
      to?: string;
    },
  ) {
    const params = new URLSearchParams();
    if (query?.courseId) params.set("courseId", query.courseId);
    if (query?.quizId) params.set("quizId", query.quizId);
    if (query?.assignmentId) params.set("assignmentId", query.assignmentId);
    if (query?.from) params.set("from", query.from);
    if (query?.to) params.set("to", query.to);
    const qs = params.toString();
    return request<TeacherRecap>(`/reports/teacher-recap${qs ? `?${qs}` : ""}`, {
      token,
    });
  },
  sendTeacherRecap(
    token: string | null,
    body: {
      courseId?: string;
      quizId?: string;
      assignmentId?: string;
      from?: string;
      to?: string;
      note?: string;
    },
  ) {
    return request<{
      delivered: boolean;
      recipients: number;
      recap: TeacherRecap;
    }>("/reports/teacher-recap/send", { method: "POST", body, token });
  },
};

export type TeacherRecapAssignment = {
  id: string;
  kind: "QUIZ" | "ASSIGNMENT";
  title: string;
  courseId: string;
  courseTitle: string;
  dueDate: string | null;
  submissions: number;
  graded: number;
  pending: number;
  averageScore: number | null;
  status: string;
};

export type TeacherRecapWeek = {
  weekStart: string;
  label: string;
  submissions: number;
  graded: number;
  averageScore: number | null;
};

export type TeacherRecap = {
  generatedAt: string;
  teacher: { id: string; name: string };
  period: { from: string | null; to: string | null };
  summary: {
    assignments: number;
    submissions: number;
    graded: number;
    pending: number;
    averageScore: number | null;
  };
  assignments: TeacherRecapAssignment[];
  weeks: TeacherRecapWeek[];
};

export const assignmentsApi = {
  list(token: string | null, courseId?: string) {
    const qs = courseId ? `?courseId=${encodeURIComponent(courseId)}` : "";
    return request<{ items: unknown[]; total: number }>(`/assignments${qs}`, { token });
  },
  create(token: string | null, body: unknown) {
    return request("/assignments", { method: "POST", body, token });
  },
  update(token: string | null, id: string, body: unknown) {
    return request(`/assignments/${id}`, { method: "PATCH", body, token });
  },
  remove(token: string | null, id: string) {
    return request(`/assignments/${id}`, { method: "DELETE", token });
  },
};

export type AttendanceStatus = "PRESENT" | "SICK" | "EXCUSED" | "ABSENT";

export type AttendanceRecapTeacher = {
  id: string;
  name: string;
  status: string;
  source: string;
  markedAt: string;
};

export type AttendanceRecapDay = {
  date: string;
  present: number;
  sick: number;
  excused: number;
  absent: number;
  unrecorded: number;
  total: number;
  teachers: AttendanceRecapTeacher[];
  notes: string | null;
};

export type AttendanceRecapStudent = {
  id: string;
  name: string;
  studentCode: string | null;
  statuses: Record<string, AttendanceStatus | null>;
  present: number;
  sick: number;
  excused: number;
  absent: number;
  unrecorded: number;
  total: number;
  rate: number | null;
};

export type AttendanceRecapTotals = {
  present: number;
  sick: number;
  excused: number;
  absent: number;
  unrecorded: number;
  recorded: number;
  expected: number;
  rate: number | null;
};

export type AttendanceRecapClass = {
  id: string;
  name: string;
  code: string;
  students: AttendanceRecapStudent[];
  days: AttendanceRecapDay[];
  summary: AttendanceRecapTotals;
};

export type AttendanceRecap = {
  from: string;
  to: string;
  days: string[];
  classes: AttendanceRecapClass[];
  summary: AttendanceRecapTotals;
};

export const attendanceApi = {
  list(token: string | null, query?: { classId?: string; date?: string; page?: number; limit?: number }) {
    const params = new URLSearchParams();
    if (query?.classId) params.set("classId", query.classId);
    if (query?.date) params.set("date", query.date);
    if (query?.page) params.set("page", String(query.page));
    if (query?.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{ items: unknown[]; total: number }>(`/attendance${qs ? `?${qs}` : ""}`, { token });
  },
  recap(
    token: string | null,
    query?: { classId?: string; from?: string; to?: string },
  ) {
    const params = new URLSearchParams();
    if (query?.classId) params.set("classId", query.classId);
    if (query?.from) params.set("from", query.from);
    if (query?.to) params.set("to", query.to);
    const qs = params.toString();
    return request<AttendanceRecap>(`/attendance/recap${qs ? `?${qs}` : ""}`, {
      token,
    });
  },
  create(token: string | null, body: unknown) {
    return request("/attendance", { method: "POST", body, token });
  },
  bulk(
    token: string | null,
    body: {
      classId: string;
      date: string;
      records: Array<{ studentId: string; status: string }>;
      activityNote?: string;
    },
  ) {
    return request<{ items: unknown[]; total: number }>("/attendance/bulk", {
      method: "PUT",
      body,
      token,
    });
  },
  update(token: string | null, id: string, body: unknown) {
    return request(`/attendance/${id}`, { method: "PATCH", body, token });
  },
  remove(token: string | null, id: string) {
    return request(`/attendance/${id}`, { method: "DELETE", token });
  },
};

export const classSessionsApi = {
  save(
    token: string | null,
    body: {
      classId: string;
      date: string;
      topic: string;
      notes?: string | null;
      courseId?: string | null;
      quizId?: string | null;
      lessonIds?: string[];
    },
  ) {
    return request<unknown>("/class-sessions", { method: "PUT", body, token });
  },
  remove(token: string | null, id: string) {
    return request(`/class-sessions/${id}`, { method: "DELETE", token });
  },
};

export type BoardNote = {
  id: string;
  classId: string;
  authorId: string | null;
  authorName: string | null;
  title: string | null;
  content: string;
  color: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
};

export const boardApi = {
  list(token: string | null, classId: string) {
    return request<{ items: BoardNote[]; total: number }>(
      `/board?classId=${encodeURIComponent(classId)}`,
      { token },
    );
  },
  create(
    token: string | null,
    body: {
      classId: string;
      title?: string | null;
      content: string;
      color?: string;
      pinned?: boolean;
    },
  ) {
    return request<BoardNote>("/board", { method: "POST", body, token });
  },
  update(
    token: string | null,
    id: string,
    body: { title?: string | null; content?: string; color?: string; pinned?: boolean },
  ) {
    return request<BoardNote>(`/board/${id}`, { method: "PATCH", body, token });
  },
  remove(token: string | null, id: string) {
    return request(`/board/${id}`, { method: "DELETE", token });
  },
};

export const announcementsApi = {
  list(token: string | null, query?: { search?: string; page?: number; limit?: number }) {
    const params = new URLSearchParams();
    if (query?.search) params.set("search", query.search);
    if (query?.page) params.set("page", String(query.page));
    if (query?.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{ items: unknown[]; total: number }>(`/announcements${qs ? `?${qs}` : ""}`, { token });
  },
  create(token: string | null, body: unknown) {
    return request("/announcements", { method: "POST", body, token });
  },
  remove(token: string | null, id: string) {
    return request(`/announcements/${id}`, { method: "DELETE", token });
  },
};

export const healthApi = {
  check() {
    return request<{
      status: string;
      service: string;
      uptime: number;
      timestamp: string;
    }>("/health");
  },
};

export const notificationsApi = {
  list(token: string | null, query?: { unreadOnly?: boolean; limit?: number; page?: number }) {
    const params = new URLSearchParams();
    if (query?.unreadOnly) params.set("unreadOnly", "true");
    if (query?.limit) params.set("limit", String(query.limit));
    if (query?.page) params.set("page", String(query.page));
    const qs = params.toString();
    return request<{ items: NotificationSummary[]; total: number; page: number; limit: number }>(
      `/notifications${qs ? `?${qs}` : ""}`,
      { token },
    );
  },
  unreadCount(token: string | null) {
    return request<{ count: number }>("/notifications/unread-count", { token });
  },
  markRead(token: string | null, id: string) {
    return request<NotificationSummary>(`/notifications/${id}/read`, {
      method: "PATCH",
      token,
    });
  },
  markAllRead(token: string | null) {
    return request<{ updated: number }>("/notifications/read-all", {
      method: "POST",
      token,
    });
  },
  remove(token: string | null, id: string) {
    return request<{ id: string }>(`/notifications/${id}`, { method: "DELETE", token });
  },
};

export type SearchResults = {
  users: SearchResultItem[];
  schools: SearchResultItem[];
  classes: SearchResultItem[];
  courses: SearchResultItem[];
  lessons: SearchResultItem[];
  quizzes: SearchResultItem[];
  assignments: SearchResultItem[];
  announcements: SearchResultItem[];
  plans: SearchResultItem[];
};

export type SearchResultItem = {
  id: string;
  title: string;
  subtitle: string | null;
  link: string;
};

export const searchApi = {
  search(token: string | null, q: string) {
    return request<SearchResults>(`/search?q=${encodeURIComponent(q)}`, { token });
  },
};

export type NotificationSummary = {
  id: string;
  recipientId: string;
  actorId: string | null;
  actorName: string | null;
  schoolId: string | null;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

export const plansApi = {
  list(token: string | null = null, publicOnly = false) {
    // Public plans are served by GET /plans?public=true; the superadmin
    // manages private/custom plans through GET /plans/all.
    const path = publicOnly ? `/plans?public=true` : "/plans/all";
    return request<unknown[]>(path, { token });
  },
  create(token: string | null, body: unknown) {
    return request("/plans", { method: "POST", body, token });
  },
  update(token: string | null, id: string, body: unknown) {
    return request(`/plans/${id}`, { method: "PATCH", body, token });
  },
  remove(token: string | null, id: string) {
    return request(`/plans/${id}`, { method: "DELETE", token });
  },
};

export type CustomPricingRequestSummary = {
  id: string;
  code: string;
  status: string;
  institution: string;
  contactName: string;
  contactEmail: string;
  phone: string | null;
  students: number;
  teachers: number;
  cycle: string;
  needs: string | null;
  proposedPrice: number | null;
  counterPrice: number | null;
  finalPrice: number | null;
  rejectedReason: string | null;
  planId: string | null;
  planName: string | null;
  planPrice: number | null;
  taxPercentage: number;
  discountPercentage: number;
  schoolId: string | null;
  schoolName: string | null;
  createdAt: string;
  approvedAt: string | null;
  redeemedAt: string | null;
};

export type PaymentHistoryItem = {
  id: string;
  invoiceId: string | null;
  orderId: string | null;
  planId: string | null;
  planName: string;
  amount: number;
  status: string;
  issuedAt: string;
  paidAt: string | null;
  expiresAt: string | null;
  snapToken: string | null;
  redirectUrl: string | null;
  months?: number | null;
};

export type InvoiceDetail = {
  id: string;
  schoolId: string;
  orderId: string | null;
  amount: number;
  status: string;
  issuedAt: string;
  paidAt: string | null;
  school: { id: string; name: string; slug: string };
  plan: {
    id: string;
    name: string;
    pricePerStudent: number;
    maxStudents: number;
    maxTeachers: number;
    cycle: string;
    taxPercentage: number;
    discountPercentage: number;
    features: string | null;
  } | null;
  order: { orderId: string; amount: number; status: string } | null;
  breakdown: {
    unitPrice: number;
    students: number;
    months: number;
    subtotal: number;
    discount: number;
    tax: number;
    total: number;
  } | null;
};

export const paymentsApi = {
  history(token: string | null) {
    return request<PaymentHistoryItem[]>("/payments/history", { token });
  },
  removeOrder(token: string | null, orderId: string) {
    return request<{ orderId: string }>(
      `/payments/orders/${encodeURIComponent(orderId)}`,
      { method: "DELETE", token },
    );
  },
  config(token: string | null) {
    return request<{ clientKey: string | null; isProduction: boolean; snapUrl: string }>(
      "/payments/config",
      { token },
    );
  },
  createSnap(token: string | null, planId: string, months?: number) {
    return request<{
      token: string;
      redirectUrl: string;
      orderId: string;
      expiresAt: string;
    }>("/payments/snap", { method: "POST", body: { planId, months }, token });
  },
  confirm(token: string | null, planId: string, orderId?: string, months?: number) {
    return request<{ subscription: any; invoice: any; plan: any }>(
      "/payments/confirm",
      { method: "POST", body: { planId, orderId, months }, token },
    );
  },
};

export const customPricingApi = {
  create(token: string | null, body: unknown) {
    return request<CustomPricingRequestSummary>("/custom-pricing", {
      method: "POST",
      body,
      token,
    });
  },
  list(token: string | null) {
    return request<CustomPricingRequestSummary[]>("/custom-pricing", { token });
  },
  get(token: string | null, id: string) {
    return request<CustomPricingRequestSummary>(
      `/custom-pricing/${encodeURIComponent(id)}`,
      { token },
    );
  },
  mine(token: string | null) {
    return request<CustomPricingRequestSummary[]>("/custom-pricing/mine", { token });
  },
  getByCode(token: string | null, code: string) {
    return request<CustomPricingRequestSummary>(
      `/custom-pricing/code/${encodeURIComponent(code)}`,
      { token },
    );
  },
  counter(token: string | null, id: string, body: unknown) {
    return request<CustomPricingRequestSummary>(
      `/custom-pricing/${id}/counter`,
      { method: "POST", body, token },
    );
  },
  accept(token: string | null, id: string) {
    return request<CustomPricingRequestSummary>(
      `/custom-pricing/${id}/accept`,
      { method: "POST", body: {}, token },
    );
  },
  counterOffer(token: string | null, id: string, body: unknown) {
    return request<CustomPricingRequestSummary>(
      `/custom-pricing/${id}/counter-offer`,
      { method: "POST", body, token },
    );
  },
  approve(token: string | null, id: string, body: { price?: number; taxPercentage?: number; discountPercentage?: number } = {}) {
    return request<CustomPricingRequestSummary>(
      `/custom-pricing/${id}/approve`,
      { method: "POST", body, token },
    );
  },
  reject(token: string | null, id: string, reason?: string) {
    return request<CustomPricingRequestSummary>(
      `/custom-pricing/${id}/reject`,
      { method: "POST", body: reason ? { reason } : {}, token },
    );
  },
  remove(token: string | null, id: string) {
    return request(`/custom-pricing/${id}`, { method: "DELETE", token });
  },
  redeem(token: string | null, code: string) {
    return request<{
      request: CustomPricingRequestSummary;
      paymentRequired: boolean;
      plan: {
        id: string;
        name: string;
        pricePerStudent: number;
        maxStudents: number;
        maxTeachers: number;
        cycle: string;
        taxPercentage: number;
        discountPercentage: number;
      } | null;
    }>("/custom-pricing/redeem", { method: "POST", body: { code }, token });
  },
};

export const subscriptionsApi = {
  current(token: string | null) {
    return request<{
      id: string;
      planId: string;
      status: string;
      renewsAt: string | null;
      plan: {
        id: string;
        name: string;
        pricePerStudent: number;
        maxStudents: number;
        maxTeachers: number;
        maxAdmins: number;
        cycle: string;
        taxPercentage: number;
        discountPercentage: number;
      } | null;
    } | null>("/subscriptions/me", { token });
  },
  update(token: string | null, body: unknown) {
    return request("/subscriptions/me", { method: "PATCH", body, token });
  },
};

export type PlatformAnalytics = {
  totals: {
    schools: number;
    students: number;
    teachers: number;
    activeSubscriptions: number;
  };
  mrr: number;
  revenue: {
    thisMonth: number;
    lastMonth: number;
    bars: { month: string; total: number }[];
  };
  plans: {
    id: string;
    name: string;
    pricePerStudent: number;
    maxStudents: number;
    schoolCount: number;
  }[];
  schools: {
    id: string;
    name: string;
    slug: string;
    planName: string;
    planPrice: number;
    planMaxStudents: number;
    subscriptionStatus: string | null;
    students: number;
    teachers: number;
    createdAt: string;
  }[];
  pending: {
    id: string;
    name: string;
    code: string;
    status: string;
    students: number;
    createdAt: string;
  }[];
  activity: {
    type: "school" | "user" | "invoice" | "pricing" | "class";
    title: string;
    detail: string;
    createdAt: string;
  }[];
};

export type SystemHealth = {
  timestamp: string;
  server: {
    hostname: string;
    platform: string;
    arch: string;
    release: string;
    nodeVersion: string;
    uptimeSeconds: number;
    processUptimeSeconds: number;
    pid: number;
  };
  cpu: { model: string; cores: number; speedMHz: number | null; loadAvg: number[]; usagePercent: number };
  memory: { totalBytes: number; usedBytes: number; freeBytes: number; usedPercent: number };
  disk: { path: string; totalBytes: number; usedBytes: number; freeBytes: number; usedPercent: number } | null;
  network: {
    rxBytesPerSec: number; txBytesPerSec: number; totalRxBytes: number; totalTxBytes: number;
    interfaces: Array<{ iface: string; address: string; family: string; mac: string }>;
  };
  ports: Array<{ proto: string; address: string; port: number; process: string | null }>;
  database: {
    connected: boolean; name: string | null; version: string | null; sizeBytes: number | null;
    connections: { total: number; active: number; idle: number } | null; error: string | null;
  };
  ssl: { primary: { domain: string; active: boolean; issuer: string | null; subject: string | null; validFrom: string | null; validTo: string | null; daysRemaining: number | null; authorized: boolean; authorizationError: string | null; error: string | null } };
  cloudflare: { connected: boolean; trace: { ip: string | null; colo: string | null; loc: string | null; http: string | null; tls: string | null; warp: string | null; gateway: string | null } | null; error: string | null };
  ip: { ip: string | null; hostname: string | null; city: string | null; region: string | null; country: string | null; loc: string | null; org: string | null; postal: string | null; timezone: string | null } | null;
  env: { nodeEnv: string; port: string | null };
};

export type VisitorTrace = {
  at: string;
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  ip: string | null;
  userAgent: string | null;
  userId: string | null;
  userName: string | null;
  role: string | null;
};

export type ServerLogSource = {
  id: string;
  name: string;
  sizeBytes: number;
  updatedAt: string;
};

export type ServerLogEntry = {
  at: string | null;
  level: string;
  message: string;
  raw: string;
};

export type ServerLogPage = {
  items: ServerLogEntry[];
  total: number;
  limit: number;
  offset: number;
  source: string | null;
};

export const analyticsApi = {
  overview(token: string | null) {
    return request<Record<string, number>>("/analytics/overview", { token });
  },
  platform(token: string | null) {
    return request<PlatformAnalytics>("/analytics/platform", { token });
  },
  systemHealth(token: string | null) {
    return request<SystemHealth>("/analytics/system-health", { token });
  },
  visitors(token: string | null, params?: { limit?: number; offset?: number }) {
    const q = new URLSearchParams();
    q.set("limit", String(params?.limit ?? 50));
    q.set("offset", String(params?.offset ?? 0));
    return request<{ items: VisitorTrace[]; total: number; limit: number; offset: number; hasMore: boolean }>(`/analytics/visitors?${q.toString()}`, { token });
  },
  serverLogSources(token: string | null) {
    return request<ServerLogSource[]>("/analytics/server-logs/sources", { token });
  },
  serverLogs(
    token: string | null,
    params?: { source?: string; level?: string; q?: string; limit?: number; offset?: number },
  ) {
    const q = new URLSearchParams();
    if (params?.source) q.set("source", params.source);
    if (params?.level && params.level !== "all") q.set("level", params.level);
    if (params?.q) q.set("q", params.q);
    q.set("limit", String(params?.limit ?? 50));
    q.set("offset", String(params?.offset ?? 0));
    return request<ServerLogPage>(`/analytics/server-logs?${q.toString()}`, { token });
  },
};

export const settingsApi = {
  list(token: string | null) {
    return request<unknown[]>("/settings", { token });
  },
  upsert(token: string | null, body: unknown) {
    return request("/settings", { method: "POST", body, token });
  },
  listPlatform(token: string | null) {
    return request<unknown[]>("/settings/platform", { token });
  },
  publicPlatform() {
    return request<unknown[]>("/settings/public");
  },
  upsertPlatform(token: string | null, body: unknown) {
    return request("/settings/platform", { method: "POST", body, token });
  },
};

export type IdCodeRole = "student" | "teacher";

export type IdCodePatterns = {
  student: string | null;
  teacher: string | null;
};

export const idCodesApi = {
  patterns(token: string | null) {
    return request<IdCodePatterns>("/id-codes", { token });
  },
  savePattern(token: string | null, role: IdCodeRole, pattern: string | null) {
    return request<IdCodePatterns>(`/id-codes/${role}`, {
      method: "PUT",
      body: { pattern },
      token,
    });
  },
  apply(token: string | null, role: IdCodeRole) {
    return request<number>(`/id-codes/${role}/apply`, {
      method: "POST",
      body: {},
      token,
    });
  },
};

export const invoicesApi = {
  list(token: string | null, schoolId?: string) {
    const qs = schoolId ? `?schoolId=${encodeURIComponent(schoolId)}` : "";
    return request<{ items: unknown[]; total: number }>(`/invoices${qs}`, { token });
  },
  detail(token: string | null, id: string) {
    return request<InvoiceDetail>(`/invoices/${id}`, { token });
  },
  create(token: string | null, body: unknown) {
    return request("/invoices", { method: "POST", body, token });
  },
  remove(token: string | null, id: string) {
    return request(`/invoices/${id}`, { method: "DELETE", token });
  },
};

export const lessonsApi = {
  list(token: string | null, courseId?: string) {
    const qs = courseId ? `?courseId=${encodeURIComponent(courseId)}` : "";
    return request<{ items: unknown[]; total: number }>(`/lessons${qs}`, { token });
  },
  create(token: string | null, body: unknown) {
    return request("/lessons", { method: "POST", body, token });
  },
  remove(token: string | null, id: string) {
    return request(`/lessons/${id}`, { method: "DELETE", token });
  },
};

export const submissionsApi = {
  list(token: string | null, filters?: { quizId?: string; assignmentId?: string; studentId?: string }) {
    const params = new URLSearchParams();
    if (filters?.quizId) params.set("quizId", filters.quizId);
    if (filters?.assignmentId) params.set("assignmentId", filters.assignmentId);
    if (filters?.studentId) params.set("studentId", filters.studentId);
    const qs = params.toString();
    return request<{ items: unknown[]; total: number }>(`/submissions${qs ? `?${qs}` : ""}`, { token });
  },
  create(token: string | null, body: unknown) {
    return request("/submissions", { method: "POST", body, token });
  },
  grade(token: string | null, id: string, body: { score: number; feedback?: string }) {
    return request(`/submissions/${id}/grade`, { method: "PATCH", body, token });
  },
  remove(token: string | null, id: string) {
    return request(`/submissions/${id}`, { method: "DELETE", token });
  },
};

export type SchoolDetail = {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
  profile: {
    logoUrl: string | null;
    address: string | null;
    city: string | null;
    bio: string | null;
    email: string | null;
    phone: string | null;
    academicYear: string | null;
    semester: string | null;
  };
  counts: {
    students: number;
    teachers: number;
    classes: number;
    courses: number;
  };
  admins: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    avatarUrl: string | null;
    status: string;
    lastLoginAt: string | null;
    createdAt: string;
  }[];
  subscription: {
    status: string;
    startedAt: string | null;
    renewsAt: string | null;
    createdAt: string;
    plan: {
      id: string;
      name: string;
      pricePerStudent: number;
      maxStudents: number;
      maxTeachers: number;
      maxAdmins: number;
      cycle: string;
      taxPercentage: number;
      discountPercentage: number;
      features: string | null;
      isPublic: boolean;
    };
  } | null;
};

export const schoolsApi = {
  current(token: string | null) {
    return request<{
      id: string;
      name: string;
      slug: string;
      logoUrl: string | null;
      brandDisplay: "both" | "logo" | "name";
      userCount: number;
      createdAt: string;
      updatedAt: string;
    }>("/schools/me", { token });
  },
  updateMe(token: string | null, body: { name: string; slug?: string }) {
    return request("/schools/me", { method: "PATCH", body, token });
  },
  list(token: string | null, query?: { search?: string; page?: number; limit?: number }) {
    const params = new URLSearchParams();
    if (query?.search) params.set("search", query.search);
    if (query?.page) params.set("page", String(query.page));
    if (query?.limit) params.set("limit", String(query.limit));
    const qs = params.toString();
    return request<{ items: unknown[]; total: number; page: number; limit: number }>(
      `/schools${qs ? `?${qs}` : ""}`,
      { token },
    );
  },
  detail(token: string | null, id: string) {
    return request<SchoolDetail>(`/schools/${id}`, { token });
  },
  remove(token: string | null, id: string) {
    return request(`/schools/${id}`, { method: "DELETE", token });
  },
  update(token: string | null, id: string, body: { name: string }) {
    return request(`/schools/${id}`, { method: "PATCH", body, token });
  },
};

export type ApiEnrollment = {
  id: string;
  schoolId: string;
  status: string;
  enrolledAt: string;
  completedAt: string | null;
  student: {
    id: string;
    name: string;
    email: string;
    classId: string | null;
  };
  course: {
    id: string;
    title: string;
  };
  progress: {
    completedLessons: number;
    totalLessons: number;
    percent: number;
    secondsSpent: number;
    lessons: Array<{
      lessonId: string;
      completedAt: string | null;
      secondsSpent: number;
      lastViewedAt: string | null;
    }>;
  };
  certificate: {
    id: string;
    serial: string;
    issuedAt: string;
  } | null;
};

export type EnrollmentProgressResult = {
  lessonId: string;
  completedAt: string | null;
  secondsSpent: number;
  courseProgress: {
    completedLessons: number;
    totalLessons: number;
    percent: number;
  };
  enrollmentCompleted: boolean;
};

export type { RegisterInput };

export const enrollmentsApi = {
  list(token: string | null) {
    return request<ApiEnrollment[]>("/enrollments", { token });
  },
  create(token: string | null, studentId: string, courseId: string) {
    return request<ApiEnrollment>("/enrollments", {
      method: "POST",
      body: { studentId, courseId },
      token,
    });
  },
  get(token: string | null, id: string) {
    return request<ApiEnrollment>(`/enrollments/${id}`, { token });
  },
  updateProgress(
    token: string | null,
    id: string,
    dto: { lessonId: string; secondsSpent?: number; completed?: boolean },
  ) {
    return request<EnrollmentProgressResult>(`/enrollments/${id}/progress`, {
      method: "POST",
      body: dto,
      token,
    });
  },
  cancel(token: string | null, id: string) {
    return request<ApiEnrollment>(`/enrollments/${id}`, {
      method: "DELETE",
      token,
    });
  },
};


export type AuditLogItem = {
  id: string;
  actorId: string | null;
  schoolId: string | null;
  action: "CREATE" | "UPDATE" | "DELETE" | "RESTORE";
  entity: string;
  entityId: string | null;
  before: unknown;
  after: unknown;
  metadata: unknown;
  createdAt: string;
  actor: { id: string; name: string; email: string; role: string } | null;
  actorRole?: string | null;
  schoolName?: string | null;
};

export const auditApi = {
  list(
    token: string,
    query?: {
      schoolId?: string;
      scope?: "all" | "school";
      limit?: number;
      offset?: number;
    },
  ) {
    const params = new URLSearchParams();
    if (query?.schoolId) params.set("schoolId", query.schoolId);
    if (query?.scope) params.set("scope", query.scope);
    if (query?.limit) params.set("limit", String(query.limit));
    if (query?.offset) params.set("offset", String(query.offset));
    const qs = params.toString();
    return request<{
      items: AuditLogItem[];
      total: number;
      limit: number;
      offset: number;
    }>(`/audit${qs ? `?${qs}` : ""}`, { token });
  },
};
