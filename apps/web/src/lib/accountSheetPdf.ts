import type { UserProfile } from "@lernialms/shared";

import { usersApi } from "./api";
import { buildKop, buildPdf, downloadBlob } from "./reportExport";

const PORTAL_DOMAIN = (
  process.env.NEXT_PUBLIC_BASE_DOMAIN ?? "lernialms.com"
).replace(/^www\./, "");

/** Public sign-in address for a school portal, e.g. smk.lernialms.com/student/login. */
export function schoolPortalUrl(
  schoolSlug: string | null | undefined,
  role: "teacher" | "student",
): string {
  const slug = schoolSlug?.trim();
  return slug
    ? `https://${slug}.${PORTAL_DOMAIN}/${role}/login`
    : `https://${PORTAL_DOMAIN}/${role}/login`;
}

/**
 * The first password uses the year the account was created, because every
 * account created in that year got `Lernia<year>`.
 */
export function firstPasswordFor(createdAt?: string | null): string {
  const date = createdAt ? new Date(createdAt) : new Date();
  const year = Number.isNaN(date.getTime())
    ? new Date().getFullYear()
    : date.getFullYear();
  return `Lernia${year}`;
}

export type AccountSheetRow = {
  name: string;
  email: string;
  /** Empty when the account no longer uses the shared first password. */
  firstPassword: string;
  extra?: string;
  status: string;
};

export async function downloadAccountSheetPdf(params: {
  token: string | null;
  user: UserProfile | null;
  title: string;
  filename: string;
  portalUrl: string;
  extraColumn?: string;
  rows: AccountSheetRow[];
  labels: {
    no: string;
    name: string;
    email: string;
    firstPassword: string;
    status: string;
    loginAt: string;
    passwordChanged: string;
  };
}): Promise<void> {
  const kop = await buildKop(params.token, params.user);
  const columns = [
    params.labels.no,
    params.labels.name,
    params.labels.email,
    params.labels.firstPassword,
    ...(params.extraColumn ? [params.extraColumn] : []),
    params.labels.status,
  ];

  const rows = params.rows.map((row, index) => [
    String(index + 1),
    row.name,
    row.email,
    row.firstPassword || params.labels.passwordChanged,
    ...(params.extraColumn ? [row.extra ?? "—"] : []),
    row.status,
  ]);

  const summaryLines: Array<[string, string]> = [
    [params.labels.loginAt, params.portalUrl],
    [
      params.labels.firstPassword,
      params.rows.find((row) => row.firstPassword)?.firstPassword ??
        params.labels.passwordChanged,
    ],
  ];

  const blob = await buildPdf(
    {
      title: params.title,
      filename: params.filename,
      columns,
      rows,
      summaryLines,
    },
    kop,
  );

  downloadBlob(blob, params.filename);
}

/** Load every account of one role, following the 100-row page limit. */
export async function loadAllSchoolAccounts(
  token: string | null,
  role: "STUDENT" | "TEACHER",
): Promise<UserProfile[]> {
  if (!token) return [];

  const accounts: UserProfile[] = [];
  let page = 1;

  for (;;) {
    const response = (await usersApi.list(token, {
      role,
      page,
      limit: 100,
    })) as { items?: UserProfile[]; total?: number };
    const items = response?.items ?? [];
    accounts.push(...items);

    const total = response?.total ?? accounts.length;
    if (items.length === 0 || accounts.length >= total) break;
    page += 1;
  }

  return accounts;
}
