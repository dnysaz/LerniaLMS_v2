"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

import { Icon, type IconName } from "@/components/ui/Icon";
import type { BarDatum, DashboardStat, Tone } from "@/data/dashboard";

export function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export const toneChip: Record<Tone, string> = {
  brand: "bg-brand/10 text-brand",
  sun: "bg-sun/10 text-sun",
  green: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  red: "bg-red-500/10 text-red-600 dark:text-red-400",
};

export const toneStroke: Record<Tone, string> = {
  brand: "var(--brand)",
  sun: "#ff7a1a",
  green: "#10b981",
  violet: "#8b5cf6",
  red: "#ef4444",
};

export const toneDot: Record<Tone, string> = {
  brand: "bg-brand",
  sun: "bg-sun",
  green: "bg-emerald-500",
  violet: "bg-violet-500",
  red: "bg-red-500",
};

export function progressWidth(value: number): string {
  return `${Math.min(100, Math.max(0, value))}%`;
}

type StatCardProps = {
  stat: DashboardStat;
  action?: ReactNode;
  meter?: { value: number; label: string };
};

export function StatCard({ stat, action, meter }: StatCardProps) {
  const trendTone =
    stat.trend?.direction === "down"
      ? "text-red-600 dark:text-red-400"
      : stat.trend?.direction === "flat"
        ? "text-mute"
        : "text-emerald-600 dark:text-emerald-400";

  const trendIcon =
    stat.trend?.direction === "up"
      ? "↑"
      : stat.trend?.direction === "down"
        ? "↓"
        : null;

  return (
    <article className="panel rounded-2xl px-5 py-6 transition-colors hover:border-brand/30">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-mute">{stat.label}</p>
        <div className="flex shrink-0 items-center gap-1">
          {action}
          <span
            className={cx(
              "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
              toneChip[stat.tone],
            )}
          >
            <Icon name={stat.icon} className="h-[18px] w-[18px]" />
          </span>
        </div>
      </div>

      <p className="f mt-3 text-3xl font-bold leading-none">{stat.value}</p>
      <p className="mt-2 text-xs text-mute">{stat.caption}</p>

      {meter ? (
        <div className="mt-3">
          <Progress value={meter.value} tone={stat.tone} />
          <p className="mt-1.5 text-[11px] font-semibold text-mute">
            {meter.label}
          </p>
        </div>
      ) : stat.trend ? (
        <p className={cx("mt-3 text-xs font-bold", trendTone)}>
          {trendIcon ? <span aria-hidden="true">{trendIcon} </span> : null}
          {stat.trend.value}
        </p>
      ) : null}
    </article>
  );
}

type BadgeProps = {
  children: ReactNode;
  tone?: Tone | "neutral";
  className?: string;
};

export function Badge({ children, tone = "neutral", className }: BadgeProps) {
  if (tone === "neutral") {
    return (
      <span
        className={cx(
          "inline-flex items-center gap-1 rounded-full bg-alt px-2.5 py-1 text-[11px] font-bold text-mute",
          className,
        )}
      >
        {children}
      </span>
    );
  }

  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold",
        toneChip[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

type ProgressProps = {
  value: number;
  tone?: Tone;
  className?: string;
  label?: string;
};

export function Progress({
  value,
  tone = "brand",
  className,
  label,
}: ProgressProps) {
  const t = useTranslations("common");

  return (
    <div className={className}>
      {label ? (
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-mute">
          <span>{label}</span>
          <span>{value}%</span>
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? t("progress")}
        className="h-2 overflow-hidden rounded-full bg-alt"
      >
        <div
          className={cx("h-full rounded-full", toneDot[tone])}
          style={{ width: progressWidth(value) }}
        />
      </div>
    </div>
  );
}

type SectionCardProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
};

export function SectionCard({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
  id,
}: SectionCardProps) {
  return (
    <section
      id={id}
      className={cx("panel min-w-0 rounded-2xl  shadow", className)}
    >
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-6 py-5">
        <div>
          <h2 className="f text-base font-bold">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-xs text-mute">{description}</p>
          ) : null}
        </div>
        {action}
      </header>
      <div className={cx("px-6 py-6", bodyClassName)}>{children}</div>
    </section>
  );
}

type DonutProps = {
  segments: { label: string; value: number; tone: Tone }[];
  value: string;
  label: string;
  size?: number;
};

export function Donut({ segments, value, label, size = 150 }: DonutProps) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="var(--line)"
          strokeWidth="14"
        />
        {segments.map((segment) => {
          const length = (segment.value / 100) * circumference;
          const circle = (
            <circle
              key={segment.label}
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke={toneStroke[segment.tone]}
              strokeWidth="14"
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset}
            />
          );
          offset += length;
          return circle;
        })}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <p className="f text-2xl font-bold leading-none">{value}</p>
        <p className="mt-1 text-[11px] font-semibold text-mute">{label}</p>
      </div>
    </div>
  );
}

type BarChartProps = {
  bars: BarDatum[];
  tone?: Tone;
};

export function BarChart({ bars, tone = "brand" }: BarChartProps) {
  const max = Math.max(...bars.map((bar) => bar.value), 1);

  return (
    <div className="flex h-44 items-stretch gap-2 sm:gap-3">
      {bars.map((bar, index) => {
        const latest = index === bars.length - 1;

        return (
          <div
            key={bar.label}
            className="group flex min-w-0 flex-1 flex-col items-center gap-2"
          >
            <span
              className={cx(
                "text-[11px] font-bold",
                latest ? "text-ink" : "text-mute",
              )}
            >
              {bar.display ?? bar.value}
            </span>
            <div className="relative w-full flex-1">
              <div
                className={cx(
                  "absolute inset-x-0 bottom-0 rounded-t-lg transition-opacity",
                  latest ? toneDot[tone] : "bg-brand/25",
                  "group-hover:opacity-80",
                )}
                style={{ height: `${Math.max(4, (bar.value / max) * 100)}%` }}
              />
            </div>
            <span
              className={cx(
                "text-[11px] font-semibold",
                latest ? "text-ink" : "text-mute",
              )}
            >
              {bar.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function Legend({
  items,
}: {
  items: { label: string; value: string; tone: Tone }[];
}) {
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2 text-sm">
          <span className={cx("h-2.5 w-2.5 rounded-full", toneDot[item.tone])} />
          <span className="text-mute">{item.label}</span>
          <span className="ml-auto font-bold">{item.value}</span>
        </li>
      ))}
    </ul>
  );
}

export function InitialsAvatar({
  name,
  tone = "brand",
  className,
}: {
  name: string;
  tone?: Tone;
  className?: string;
}) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <span
      className={cx(
        "grid shrink-0 place-items-center rounded-full text-[11px] font-extrabold",
        toneChip[tone],
        className,
      )}
      aria-hidden="true"
    >
      {initials || "?"}
    </span>
  );
}

export function StudentAvatar({
  name,
  avatarUrl,
  className,
}: {
  name: string;
  avatarUrl?: string | null;
  className?: string;
}) {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className={cx(
          "h-10 w-10 shrink-0 rounded-full object-cover",
          className,
        )}
      />
    );
  }
  return (
    <InitialsAvatar name={name} className={cx("h-10 w-10 text-xs", className)} />
  );
}

export function IconBubble({
  icon,
  tone = "brand",
  className,
}: {
  icon: IconName;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "grid shrink-0 place-items-center rounded-xl",
        toneChip[tone],
        className ?? "h-10 w-10",
      )}
    >
      <Icon name={icon} className="h-[18px] w-[18px]" />
    </span>
  );
}

type LineSeries = {
  label: string;
  color: string;
  values: number[];
};

export function LineChart({
  series,
  height = 220,
}: {
  series: LineSeries[];
  height?: number;
}) {
  const width = 600;
  const h = height;
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const n = Math.max(1, ...series.map((s) => s.values.length));
  // When every series has a single value, spread them across the chart so
  // each plan is represented by its own colored line segment and dot.
  const singlePoints = series.every((s) => s.values.length <= 1);

  const x = (index: number, seriesIndex: number) =>
    singlePoints
      ? ((seriesIndex + 0.5) / Math.max(1, series.length)) * width
      : n <= 1
        ? width / 2
        : (index / (n - 1)) * width;
  const y = (value: number) => h - 8 - (value / max) * (h - 16);

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${h}`}
        className="h-auto w-full"
        role="img"
        aria-label="line chart"
      >
        {[0.25, 0.5, 0.75].map((f) => (
          <line
            key={f}
            x1={0}
            x2={width}
            y1={h - 8 - f * (h - 16)}
            y2={h - 8 - f * (h - 16)}
            stroke="var(--line)"
            strokeWidth={1}
          />
        ))}
        {series.map((s, seriesIndex) => {
          if (s.values.length === 0) return null;
          if (s.values.length === 1) {
            const value = s.values[0];
            if (value === undefined) return null;
            const cx = x(0, seriesIndex);
            const cy = y(value);
            return (
              <line
                key={s.label}
                x1={cx - 18}
                x2={cx + 18}
                y1={cy}
                y2={cy}
                stroke={s.color}
                strokeWidth={3}
                strokeLinecap="round"
              />
            );
          }
          const points = s.values
            .map((value, index) => `${x(index, seriesIndex)},${y(value)}`)
            .join(" ");
          return (
            <polyline
              key={s.label}
              points={points}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
            />
          );
        })}
        {series.flatMap((s, seriesIndex) =>
          s.values.map((value, index) => (
            <circle
              key={`${s.label}-${index}`}
              cx={x(index, seriesIndex)}
              cy={y(value)}
              r={3.5}
              fill={s.color}
            />
          )),
        )}
      </svg>
      <div className="mt-2 flex flex-wrap gap-3">
        {series.map((s) => (
          <span
            key={s.label}
            className="flex items-center gap-1 text-xs text-mute"
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: s.color }}
            />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}
