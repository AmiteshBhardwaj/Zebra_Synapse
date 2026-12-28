import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Search } from "lucide-react";
import { format } from "date-fns";
import type { DoctorAppointment } from "../../../lib/doctorAppointments";
import "../../../styles/doctor.css";

export function ClinicalHeader({ title, subtitle, children }: {
  title: string;
  subtitle: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="clinic-heading">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2.5">{children}</div>}
    </header>
  );
}

export function PatientAvatar({ name }: { name: string }) {
  const words = name.trim().split(/\s+/);
  const initials = words.length > 1 ? words[0][0] + words[words.length - 1][0] : name.slice(0, 2);
  return <span className="clinic-avatar" data-tone={name.charCodeAt(0) % 4} aria-hidden>{initials.toUpperCase()}</span>;
}

export function ClinicalEmpty({ icon: Icon, title, children }: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="clinic-empty">
      <div><Icon size={26} strokeWidth={1.65} /></div>
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function ClinicalSearch({ value, onChange, placeholder }: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="clinic-search">
      <Search size={17} />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

export const visitType = {
  "in-person": "In person",
  "teleconsult": "Teleconsult",
  "follow-up": "Follow-up",
  "lab-review": "Lab review",
};

export const visitDate = (date: string) => date ? format(new Date(date + "T00:00"), "d MMM yyyy") : "Unscheduled";
export const localDay = () => format(new Date(), "yyyy-MM-dd");
export const callUrl = (apt: DoctorAppointment) => "/doctor/teleconsult?" + new URLSearchParams({
  id: apt.id, patient: apt.patientName, patientId: apt.patientId ?? "",
}).toString();

/** Upcoming visits first, then history in reverse chronological order. */
export function compareVisits(a: DoctorAppointment, b: DoctorAppointment, today: string) {
  const minutes = (slot: string) => {
    const [clock, period] = slot.split(" ");
    const [h, m] = clock.split(":").map(Number);
    return ((period ? h % 12 : h) + (period === "PM" ? 12 : 0)) * 60 + m;
  };
  const aPast = a.date < today;
  const bPast = b.date < today;
  if (aPast !== bPast) return aPast ? 1 : -1;
  const chronological = (a.date ?? "").localeCompare(b.date ?? "") || minutes(a.time) - minutes(b.time);
  return aPast ? -chronological : chronological;
}
