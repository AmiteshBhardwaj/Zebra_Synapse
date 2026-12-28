import { format } from "date-fns";
import { PatientAvatar, ClinicalEmpty, ClinicalSearch, callUrl, compareVisits, localDay, visitDate, visitType } from "./ClinicalUI";
import { ShiftArt } from "./ShiftArt";
import { useRef, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  ArrowRight, ArrowUpRight, CalendarDays, CalendarPlus, ChevronRight,
  ClipboardList, Clock3, FileText, Users, Video, Stethoscope,
} from "lucide-react";
import { useAuth } from "../../../auth/AuthContext";
import { usePatientRoster } from "./usePatientRoster";
import {
  type DoctorAppointment,
  loadDoctorAppointments,
} from "../../../lib/doctorAppointments";
import { getSupabase } from "../../../lib/supabase";
import LinkPatientDialog from "./LinkPatientDialog";
import QuickScheduleAppointmentDialog from "./QuickScheduleAppointmentDialog";

export default function PatientsList() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { patients, loading, error, reload } = usePatientRoster();
  const [appointments, setAppointments] = useState<DoctorAppointment[]>(() => loadDoctorAppointments());
  const [pendingReviewMap, setPendingReviewMap] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");

  const [activeTab, setActiveTab] = useState<"appointments" | "roster">("appointments");
  const [rosterFilter, setRosterFilter] = useState<"today" | "all">("all");
  const [appointmentFilter, setAppointmentFilter] = useState<"today" | "all" | "teleconsult" | "upcoming">("all");
  const [selection, setSelection] = useState<string>();
  const summary = useRef<HTMLElement>(null);
  const today = localDay();

  // Listen to cross-component appointment updates
  useEffect(() => {
    const handleAppointmentsUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<DoctorAppointment[]>;
      if (customEvent.detail) {
        setAppointments(customEvent.detail);
      } else {
        setAppointments(loadDoctorAppointments());
      }
    };
    window.addEventListener("zebra-appointments-updated", handleAppointmentsUpdate);
    return () => window.removeEventListener("zebra-appointments-updated", handleAppointmentsUpdate);
  }, []);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb || !patients.length) return;
    let stale = false;
    sb.from("lab_report_queries")
      .select("patient_id")
      .eq("status", "pending_review")
      .in("patient_id", patients.map(p => p.patientId))
      .then(({ data }) => {
        if (!data || stale) return;
        const counts: Record<string, number> = {};
        for (const item of data) {
          counts[item.patient_id] = (counts[item.patient_id] || 0) + 1;
        }
        setPendingReviewMap(counts);
      });
    return () => { stale = true; };
  }, [patients]);

  const visitsToday = appointments.filter(a =>
    a.date === today && (a.status === "Confirmed" || a.status === "In-Progress" || a.status === "Completed")
  );
  const requests = appointments.filter(a => a.status === "Requested").length;
  const query = search.trim().toLowerCase();
  const roster = patients.filter(p => (
    (rosterFilter === "all" || visitsToday.some(a => a.patientId === p.patientId)) &&
    [p.name, p.condition, p.riskFlags.join(" ")].join(" ").toLowerCase().includes(query)
  ));
  const visits = useMemo(() => appointments.filter(a => {
    if (appointmentFilter === "today" && a.date !== today) return false;
    if (appointmentFilter === "teleconsult" && a.type !== "teleconsult") return false;
    if (appointmentFilter === "upcoming" && (a.date < today || a.status !== "Confirmed")) return false;
    return [a.patientName, a.condition, a.notes, a.type, a.status, a.location].join(" ").toLowerCase().includes(query);
  }).sort((a, b) => compareVisits(a,b,today)), [today, appointments, appointmentFilter, query]);

  const selectedVisit = activeTab === "appointments" ? visits.find(a => a.id === selection) ?? visits[0] : null;
  const selectedPatient = activeTab === "roster"
    ? roster.find(p => p.patientId === selection) ?? roster[0]
    : patients.find(p => p.patientId === selectedVisit?.patientId);
  const reviewCount = selectedPatient ? pendingReviewMap[selectedPatient.patientId] || 0 : 0;
  const name = selectedVisit?.patientName || selectedPatient?.name;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const doctor = profile?.full_name?.trim().replace(/^dr\.?\s+/i, "");

  function switchTo(tab: typeof activeTab) {
    setActiveTab(tab);
    setSearch("");
    setSelection(undefined);
  }
  function select(id: string) {
    setSelection(id);
    if (window.matchMedia("(max-width: 999px)").matches) {
      summary.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }
  }

  return (
    <div className="clinic-page">
      <div className="shift-banner clinic-panel">
        <header className="shift-heading">
          <ShiftArt />
          <div className="relative">
            <div className="shift-date"><span>Active shift</span> {format(new Date(), "EEEE, d MMMM yyyy")}</div>
            <h1>{greeting}{doctor ? <>, Dr. {doctor}</> : ""}</h1>
            <div className="flex flex-wrap gap-2.5 mt-6">
              <QuickScheduleAppointmentDialog patients={patients} trigger={
                <button className="clinic-action"><CalendarPlus size={17} />Book visit</button>
              } />
              <LinkPatientDialog onLinked={reload} secondary />
            </div>
          </div>
        </header>
        <div className="shift-stats">
          <button onClick={() => { switchTo("appointments"); setAppointmentFilter("today"); }}>
            <CalendarDays /><span>Visits for today</span><b>{visitsToday.length}</b><ChevronRight />
          </button>
          <button onClick={() => navigate("/doctor/appointments?tab=requests")}>
            <Clock3 /><span>Visit requests</span><b>{requests}</b><ChevronRight />
          </button>
          <button onClick={() => { switchTo("roster"); setRosterFilter("all"); }}>
            <Users /><span>Linked patients</span><b>{loading || error ? "—" : patients.length}</b><ChevronRight />
          </button>
        </div>
      </div>
      <div className="shift-layout">
        <section className="clinic-panel shift-list">
          <div className="shift-tabs">
            <button onClick={() => switchTo("appointments")} aria-pressed={activeTab === "appointments"}>Appointments</button>
            <button onClick={() => switchTo("roster")} aria-pressed={activeTab === "roster"}>Roster</button>
            <button className="clinic-link ml-auto" onClick={() => navigate(activeTab === "appointments" ? "/doctor/appointments" : "/doctor/patients")}>
              <span className="hidden sm:inline">{activeTab === "appointments" ? "Calendar" : "Directory"}</span>
              <ArrowUpRight size={17} aria-label={activeTab === "appointments" ? "Open calendar" : "Open directory"} />
            </button>
          </div>
          <div className="flex gap-2 my-4">
            <ClinicalSearch value={search} onChange={setSearch} placeholder={activeTab === "appointments" ? "Search appointments" : "Search roster"} />
            {activeTab === "appointments" ? (
              <select className="clinic-select" aria-label="Appointment filter" value={appointmentFilter} onChange={e => setAppointmentFilter(e.target.value as typeof appointmentFilter)}>
                <option value="all">All visits</option>
                <option value="today">Today</option>
                <option value="upcoming">Upcoming</option>
                <option value="teleconsult">Teleconsult</option>
              </select>
            ) : (
              <select className="clinic-select" aria-label="Roster filter" value={rosterFilter} onChange={e => setRosterFilter(e.target.value as typeof rosterFilter)}>
                <option value="all">All patients</option>
                <option value="today">Today</option>
              </select>
            )}
          </div>
          <div className="shift-rows clinic-pop" key={activeTab}>
            {activeTab === "appointments" ? visits.length ? visits.map(a => (
              <button className="shift-row" key={a.id} aria-pressed={a.id === selectedVisit?.id} onClick={() => select(a.id)}>
                <PatientAvatar name={a.patientName} />
                <span className="min-w-0 flex-1">
                  <strong>{a.patientName}</strong>
                  <small>{a.urgency === "urgent" && <b className="text-rose-600">Urgent · </b>}{visitType[a.type]} · {a.status}</small>
                </span>
                <span className="text-right shrink-0"><strong>{a.time}</strong><small>{a.date === today ? "Today" : visitDate(a.date)}</small></span>
                <ChevronRight size={15} />
              </button>
            )) : (
              <ClinicalEmpty icon={CalendarDays} title="No matching visits">
                <p>Try another filter or book a visit.</p>
              </ClinicalEmpty>
            ) : loading ? <div className="clinic-empty" role="status">Loading patients…</div> : error ? (
              <ClinicalEmpty icon={Users} title="Couldn’t load the roster">
                <p>{error}</p>
                <button className="clinic-button" onClick={reload}>Try again</button>
              </ClinicalEmpty>
            ) : roster.length ? roster.map(p => (
              <button key={p.patientId} className="shift-row" aria-pressed={p.patientId === selectedPatient?.patientId} onClick={() => select(p.patientId)}>
                <PatientAvatar name={p.name} />
                <span className="min-w-0 flex-1"><strong>{p.name}</strong><small>{p.condition}</small></span>
                <span className="clinic-status" data-status={p.vitals.status}>{p.vitals.status}</span>
                <ChevronRight size={15} />
              </button>
            )) : (
              <ClinicalEmpty icon={Users} title="No matching patients"><p>Try another filter or link a new patient.</p></ClinicalEmpty>
            )}
          </div>
        </section>
        <section ref={summary} className="clinic-panel shift-preview">
          <h2><ClipboardList size={19} /> {selectedVisit ? "Visit details" : "Patient details"}</h2>
          {name ? (
            <div className="clinic-pop" key={selectedVisit?.id || selectedPatient?.patientId}>
              <div className="flex items-center gap-3 py-5">
                <PatientAvatar name={name} />
                <div className="min-w-0">
                  <h3>{name}</h3>
                  <p>{selectedVisit?.condition || selectedPatient?.condition}</p>
                </div>
              </div>
              {selectedVisit ? (
                <>
                  <dl>
                    <div><dt>Status</dt><dd className="clinic-status" data-status={selectedVisit.status}>{selectedVisit.status}</dd></div>
                    <div><dt>When</dt><dd>{visitDate(selectedVisit.date)} · {selectedVisit.time}</dd></div>
                    <div><dt>Visit type</dt><dd>{visitType[selectedVisit.type]}</dd></div>
                  </dl>
                  {selectedVisit.notes && <p className="shift-notes">{selectedVisit.notes}</p>}
                </>
              ) : selectedPatient && (
                <>
                  <dl>
                    <div><dt>Last visit</dt><dd>{selectedPatient.lastVisitLabel}</dd></div>
                    <div><dt>Patient ID</dt><dd>{selectedPatient.patientId.slice(0,8)}</dd></div>
                    <div><dt>Status</dt><dd className="clinic-status" data-status={selectedPatient.vitals.status}>{selectedPatient.vitals.status}</dd></div>
                  </dl>
                  {selectedPatient.riskFlags.length > 0 && <p className="shift-notes">{selectedPatient.riskFlags.join(" · ")}</p>}
                </>
              )}
              {reviewCount > 0 && <p className="my-3 flex gap-2"><FileText size={16} />Lab questions awaiting review · {reviewCount}</p>}
              <div className="flex flex-col gap-2 pt-4">
                {selectedVisit?.type === "teleconsult" && selectedVisit.status === "Confirmed" && (
                  <button className="clinic-action" onClick={() => navigate(callUrl(selectedVisit))}><Video size={17} />Start video call</button>
                )}
                {selectedPatient && (
                  <>
                    <button className="clinic-button" onClick={() => navigate(`/doctor/patient/${selectedPatient.patientId}`)}>Open patient chart <ArrowRight size={16} /></button>
                    <QuickScheduleAppointmentDialog patients={patients} defaultPatientId={selectedPatient.patientId} trigger={
                      <button className="clinic-link"><CalendarPlus size={16} />Schedule next visit</button>
                    } />
                  </>
                )}
                {selectedVisit && !selectedPatient && (
                  <button className="clinic-button" onClick={() => navigate("/doctor/appointments?visit=" + encodeURIComponent(selectedVisit.id))}>
                    Manage visit <ArrowRight size={16} />
                  </button>
                )}
              </div>
            </div>
          ) : <ClinicalEmpty icon={Stethoscope} title="No selection"><p>Select a visit or patient to see details here.</p></ClinicalEmpty>}
        </section>
      </div>
    </div>
  );
}
