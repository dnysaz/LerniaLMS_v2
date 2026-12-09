"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { subscriptionsApi, usersApi } from "@/lib/api";
import { Badge, Progress } from "./Primitives";

export function AdminPlanSidebarCard() {
  const t = useTranslations("dashboard.adminPlanSidebarCard");
  const { accessToken: token } = useAuth();
  const [subscription, setSubscription] = useState<any | null>(null);
  const [usedStudents, setUsedStudents] = useState(0);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([
      subscriptionsApi.current(token),
      usersApi.list(token, { role: "STUDENT", limit: 1 }),
    ])
      .then(([res, users]: any[]) => {
        if (cancelled) return;
        setSubscription(res ?? null);
        setUsedStudents(Number(users?.total ?? 0));
      })
      .catch(() => {
        if (!cancelled) {
          setSubscription(null);
          setUsedStudents(0);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const plan = subscription?.plan ?? null;
  const status = subscription?.status ?? "INACTIVE";
  const maxStudents = plan?.maxStudents ?? 0;

  if (!plan) {
    return (
      <div className="rounded-xl border border-line bg-alt/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold">{t("noActivePlan")}</p>
          <Badge tone="violet">{t("inactive")}</Badge>
        </div>
        <Progress value={0} className="mt-2.5" />
        <p className="mt-1.5 text-[11px] text-mute">{t("00Students")}</p>
        <Link
          href="/app/plans"
          className="mt-2 inline-flex text-xs font-bold text-brand hover:underline"
        >{t("managePlan")}</Link>
      </div>
    );
  }

  const percent =
    maxStudents > 0 ? Math.min(100, Math.round((usedStudents / maxStudents) * 100)) : 0;

  return (
    <div className="rounded-xl border border-line bg-alt/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold">{plan.name}</p>
        <Badge tone={status === "ACTIVE" ? "green" : "violet"}>
          {status}
        </Badge>
      </div>
      <p className="mt-2 text-sm font-bold">
        {rupiah(plan.pricePerStudent)} / student
      </p>
      <Progress value={percent} className="mt-2.5" />
      <p className="mt-1.5 text-[11px] text-mute">
        {usedStudents} / {maxStudents || "∞"} students
      </p>
      <Link
        href="/app/plans"
        className="mt-2 inline-flex text-xs font-bold text-brand hover:underline"
      >{t("managePlan")}</Link>
    </div>
  );
}

function rupiah(value: number): string {
  return `Rp${Math.round(value).toLocaleString("id-ID")}`;
}
