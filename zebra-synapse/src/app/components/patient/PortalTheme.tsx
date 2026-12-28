import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "../ui/badge";
import { cn } from "../ui/utils";

export const portalShellClass = "pt-page";
export const portalContentClass = "pt-content";

export const portalPanelClass =
  "rounded-[20px] bg-white border border-[#dfe7f4] shadow-[0_3px_10px_rgba(18,59,123,0.035)] text-[#101c38]";

export const portalMutedPanelClass =
  "rounded-2xl border border-[#e4ecf8] bg-[#f7faff] text-[#101c38]";

export const portalInsetClass = portalMutedPanelClass;

export const portalPrimaryButtonClass =
  "h-11 px-5 bg-primary hover:bg-[#1744cf] text-white font-semibold shadow-[0_3px_7px_#2856eb21] active:scale-[0.985] transition-all duration-200 rounded-xl";

export const portalSecondaryButtonClass =
  "h-11 rounded-xl px-4 border-[#dce4f1] bg-white text-[#101c38] hover:bg-blue-50 hover:border-blue-200 transition-colors";

export const portalDangerButtonClass =
  "h-11 rounded-xl border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 hover:border-rose-300 transition-colors";

export const portalInputClass =
  "h-11 rounded-xl border border-[#dce4f1] bg-white px-4 text-[#101c38] placeholder:text-slate-400 focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-blue-500/10 transition-colors";

export const portalSelectTriggerClass = portalInputClass;
export const portalSelectContentClass = "border-[#dce4f1] bg-white text-[#101c38] shadow-lg rounded-xl p-1.5 z-50";
export const portalSelectItemClass = "rounded-lg text-[#101c38] focus:bg-blue-50 focus:text-blue-900 cursor-pointer text-sm";
export const portalDialogClass = "border-[#dce4f1] bg-white text-[#101c38] shadow-xl rounded-[20px] max-h-[90dvh] overflow-y-auto";
export const portalTableWrapClass = "overflow-hidden rounded-2xl border border-[#dce4f1] bg-white";
export const portalTableClass = "text-sm text-slate-700";
export const portalTableHeadClass = "h-12 border-b border-slate-100 bg-slate-50/80 px-4 text-sm font-semibold text-[#52637c]";
export const portalTableCellClass = "px-4 py-4 align-top text-slate-700 border-b border-slate-100";

export function portalTableRowClass(index: number) {
  return cn(
    "transition-colors hover:bg-blue-50/40",
    index % 2 === 0 ? "bg-white" : "bg-slate-50/50",
  );
}

export function statusPillClass(status: string) {
  switch (status.toLowerCase()) {
    case "confirmed":
    case "normal":
    case "optimal":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "completed":
      return "border-blue-200 bg-blue-50 text-primary";
    case "cancelled":
    case "canceled":
    case "high":
    case "risk":
    case "critical":
      return "border-rose-200 bg-rose-50 text-rose-700";
    case "low":
      return "border-blue-200 bg-blue-50 text-blue-700";
    case "borderline":
    case "moderate":
    case "elevated":
    case "caution":
      return "border-amber-200 bg-amber-50 text-amber-700";
    default:
      return "border-slate-200 bg-slate-100 text-slate-700";
  }
}

export function StatusPill({ status, className }: { status: string; className?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full border px-2.5 py-1 text-xs capitalize font-semibold",
        statusPillClass(status),
        className,
      )}
    >
      {status}
    </Badge>
  );
}

export function PatientPortalPage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn(portalShellClass, className)}>
      <div className={portalContentClass}>{children}</div>
    </div>
  );
}

export function PatientPageHero({
  eyebrow,
  badge,
  title,
  description,
  icon: Icon,
  actions,
  action,
  meta,
  rightContent,
}: {
  eyebrow?: string;
  badge?: string;
  title: string;
  description: string;
  icon?: LucideIcon;
  actions?: ReactNode;
  action?: ReactNode;
  meta?: Array<{ label: string; value: ReactNode }>;
  rightContent?: ReactNode;
}) {
  return (
    <header className="pt-heading">
      <div>
        {(eyebrow || badge) && <div className="pt-date">{Icon && <Icon size={16} />}{eyebrow || badge}</div>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {meta?.length ? (
        <dl className="flex flex-wrap gap-5">
          {meta.map((item) => (
            <div key={item.label}>
              <dt className="text-xs text-slate-500">{item.label}</dt>
              <dd className="mt-1 text-sm font-semibold">{item.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {(rightContent || actions || action) && <div className="pt-actions">{rightContent}{actions || action}</div>}
    </header>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow ? (
          <p className="text-[11px] tabular-nums uppercase tracking-[0.24em] font-semibold text-primary">{eyebrow}</p>
        ) : null}
        <h2 className="mt-1 text-2xl font-bold text-slate-900 tracking-tight">{title}</h2>
        {description ? <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = "blue",
}: {
  label: string;
  value: ReactNode;
  detail: string;
  icon?: LucideIcon;
  tone?: "blue" | "orange" | "purple" | "green" | "rose";
}) {
  const toneClass =
    tone === "orange"
      ? "border-orange-100 bg-orange-50/30 text-slate-900"
      : tone === "green"
      ? "border-emerald-100 bg-emerald-50/30 text-slate-900"
      : tone === "rose"
      ? "border-rose-100 bg-rose-50/30 text-slate-900"
      : tone === "purple"
      ? "border-purple-100 bg-purple-50/30 text-slate-900"
      : "border-blue-100 bg-blue-50/30 text-slate-900";

  const iconToneClass =
    tone === "orange"
      ? "bg-orange-100 text-orange-600"
      : tone === "green"
      ? "bg-emerald-100 text-emerald-700"
      : tone === "rose"
      ? "bg-rose-100 text-rose-600"
      : tone === "purple"
      ? "bg-purple-100 text-purple-600"
      : "bg-blue-100 text-primary";

  return (
    <div className={cn(portalPanelClass, "p-6 transition-all duration-200 hover:border-blue-200", toneClass)}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{label}</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 tracking-tight">{value}</p>
          <p className="mt-1.5 text-xs text-slate-500">{detail}</p>
        </div>
        {Icon ? (
          <span className={cn("flex h-11 w-11 items-center justify-center rounded-2xl", iconToneClass)}>
            <Icon className="h-5 w-5 stroke-[2.2]" />
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function EmptyStateCard({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <section className="pt-empty">
      <div className="pt-report-art" aria-hidden>
        <div><Icon size={30} /><i /><i /><i /></div>
      </div>
      <h2>{title}</h2>
      <p>{description}</p>
      {action}
    </section>
  );
}
