import { ClinicalHeader, ClinicalSearch, ClinicalEmpty, PatientAvatar, compareVisits, localDay, visitDate, visitType, callUrl } from "./ClinicalUI";
import QuickScheduleAppointmentDialog from "./QuickScheduleAppointmentDialog";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  Calendar, CalendarPlus, ChevronLeft, ChevronRight, CheckCircle2,
  Video, AlertTriangle, Check, X, User,
} from "lucide-react";
import { toast } from "sonner";
import { usePatientRoster } from "./usePatientRoster";
import { Button } from "../../components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";

import {
  type DoctorAppointment,
  TIME_SLOTS,
  INITIAL_APPOINTMENTS,
  loadDoctorAppointments,
  saveDoctorAppointments,
} from "../../../lib/doctorAppointments";

export { type DoctorAppointment, TIME_SLOTS, INITIAL_APPOINTMENTS };


export default function DoctorAppointments() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { patients } = usePatientRoster();

  // State
  const [appointments, setAppointments] = useState<DoctorAppointment[]>(() => {
    return loadDoctorAppointments();
  });

  // Filters & Views
  const [tabFilter, setTabFilter] = useState<"all" | "today" | "upcoming" | "requests" | "completed" | "teleconsult">("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(new Date());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const focusVisit = searchParams.get("visit");

  // Modals
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [appointmentToReject, setAppointmentToReject] = useState<DoctorAppointment | null>(null);
  const [rejectionNote, setRejectionNote] = useState<string>("");

  const [selectedAppointment, setSelectedAppointment] = useState<DoctorAppointment | null>(null);

  // New Appointment Form
  const newPatientSelection = searchParams.get("patient") ?? "";
  // Reschedule Form
  const [rescheduleDate, setRescheduleDate] = useState<string>("");
  const [rescheduleTime, setRescheduleTime] = useState<string>("");

  // Cancel Form
  const [cancelReason, setCancelReason] = useState<string>("");

  // Complete Form
  const [clinicalNotes, setClinicalNotes] = useState<string>("");

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  // Sync with localStorage & cross-window updates
  useEffect(() => {
    const handleSync = (e: Event) => {
      const customEvent = e as CustomEvent<DoctorAppointment[]>;
      if (customEvent.detail && Array.isArray(customEvent.detail)) {
        setAppointments(customEvent.detail);
      } else {
        setAppointments(loadDoctorAppointments());
      }
    };
    window.addEventListener("zebra-appointments-updated", handleSync);
    return () => window.removeEventListener("zebra-appointments-updated", handleSync);
  }, []);

  // Persist appointments in localStorage
  useEffect(() => {
    saveDoctorAppointments(appointments);
  }, [appointments]);

  // Dynamic calendar days with appointment indicator dots
  const calendarDays = useMemo(() => {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const days = [];
    for (let i = 0; i < firstDayIndex; i++) {
      days.push({ day: null, isCurrentMonth: false, dateStr: "" });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const hasAppointments = appointments.some(
        (a) => a.date === dateStr && a.status === "Confirmed"
      );
      days.push({
        day: d,
        isCurrentMonth: true,
        dateStr,
        hasDot: hasAppointments,
      });
    }
    return days;
  }, [currentMonthDate, appointments]);

  const handleSelectCalendarDay = (day: number) => {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    if (focusVisit) setSearchParams({}, { replace:true });
    if (selectedDay === day && selectedCalendarDate === dateStr) {
      setSelectedDay(null);
      setSelectedCalendarDate(null);
    } else {
      setSelectedDay(day);
      setSelectedCalendarDate(dateStr);
    }
  };

  const handleTabClick = (tabId: "all" | "today" | "upcoming" | "requests" | "completed" | "teleconsult") => {
    setTabFilter(tabId);
    if (focusVisit) setSearchParams({}, { replace:true });
    setSelectedCalendarDate(null);
    if (tabId === "today") {
      setCurrentMonthDate(new Date());
      setSelectedDay(new Date().getDate());
    } else {
      setSelectedDay(null);
    }
  };

  // Handle URL query parameters (e.g. ?schedule=true or ?patient=ID or ?tab=requests)
  useEffect(() => {
    const querySchedule = searchParams.get("schedule");
    const queryPatient = searchParams.get("patient");
    const queryTab = searchParams.get("tab");
    if (querySchedule === "true" || queryPatient) {
      setScheduleModalOpen(true);
    }
    if (queryTab === "requests" || queryTab === "teleconsult") {
      setTabFilter(queryTab);
      setSelectedCalendarDate(null);
    }
  }, [searchParams]);

  // Filtered Appointments List
  const filteredAppointments = useMemo(() => {
    let list = [...appointments];
    const todayStr = localDay();
    if (focusVisit) list = list.filter(a => a.id === focusVisit);

    // Calendar day filter if selected
    if (selectedCalendarDate) {
      list = list.filter((a) => a.date === selectedCalendarDate);
    } else {
      // Tab filtering
      if (tabFilter === "today") {
        list = list.filter((a) => a.date === todayStr && a.status === "Confirmed");
      } else if (tabFilter === "upcoming") {
        list = list.filter((a) => a.date >= todayStr && a.status === "Confirmed");
      } else if (tabFilter === "requests") {
        list = list.filter((a) => a.status === "Requested");
      } else if (tabFilter === "completed") {
        list = list.filter((a) => a.status === "Completed");
      } else if (tabFilter === "teleconsult") {
        list = list.filter((a) => a.type === "teleconsult" && (a.status === "Confirmed" || a.status === "Requested"));
      }
    }

    // Type filter
    if (typeFilter !== "all") {
      list = list.filter((a) => a.type === typeFilter);
    }

    const query = search.trim().toLowerCase();
    if (query) list = list.filter(a => [a.patientName, a.condition, a.location, a.notes].join(" ").toLowerCase().includes(query));
    return list.sort((a, b) => compareVisits(a,b,todayStr));
  }, [appointments, selectedCalendarDate, tabFilter, typeFilter, search, focusVisit]);

  // Reschedule Handler
  const handleConfirmReschedule = () => {
    if (!selectedAppointment || !rescheduleDate || !rescheduleTime) return;

    setAppointments((prev) =>
      prev.map((a) =>
        a.id === selectedAppointment.id
          ? {
              ...a,
              date: rescheduleDate,
              time: rescheduleTime,
              status: "Confirmed",
            }
          : a
      )
    );

    toast.success(`Appointment with ${selectedAppointment.patientName} moved to ${rescheduleDate} at ${rescheduleTime}.`);
    setRescheduleModalOpen(false);
    setSelectedAppointment(null);
  };

  // Cancel Handler
  const handleConfirmCancel = () => {
    if (!selectedAppointment) return;

    setAppointments((prev) =>
      prev.map((a) =>
        a.id === selectedAppointment.id
          ? {
              ...a,
              status: "Cancelled",
              notes: cancelReason ? `Cancelled: ${cancelReason}` : "Cancelled by physician.",
            }
          : a
      )
    );

    toast.info(`Appointment with ${selectedAppointment.patientName} has been cancelled.`);
    setCancelModalOpen(false);
    setSelectedAppointment(null);
    setCancelReason("");
  };

  // Complete Appointment Handler
  const handleConfirmComplete = () => {
    if (!selectedAppointment) return;

    setAppointments((prev) =>
      prev.map((a) =>
        a.id === selectedAppointment.id
          ? {
              ...a,
              status: "Completed",
              notes: clinicalNotes ? `${a.notes || ""}\nVisit Notes: ${clinicalNotes}` : a.notes,
            }
          : a
      )
    );

    toast.success(`Consultation with ${selectedAppointment.patientName} marked as Completed.`);
    setCompleteModalOpen(false);
    setSelectedAppointment(null);
    setClinicalNotes("");
  };

  // Accept Appointment Request Handler
  const handleAcceptAppointment = (apt: DoctorAppointment) => {
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === apt.id
          ? { ...a, status: "Confirmed" as const }
          : a
      )
    );
    toast.success(`Appointment with ${apt.patientName} on ${apt.date} at ${apt.time} accepted & confirmed!`);
  };

  // Reject Appointment Modal Trigger
  const handleOpenRejectModal = (apt: DoctorAppointment) => {
    setAppointmentToReject(apt);
    setRejectionNote("");
    setRejectModalOpen(true);
  };

  // Confirm Reject
  const handleConfirmReject = () => {
    if (!appointmentToReject) return;

    setAppointments((prev) =>
      prev.map((a) =>
        a.id === appointmentToReject.id
          ? {
              ...a,
              status: "Rejected" as const,
              rejectionReason: rejectionNote.trim() || "Physician schedule at full capacity for requested time slot.",
            }
          : a
      )
    );

    toast.info(`Appointment request from ${appointmentToReject.patientName} has been declined.`);
    setRejectModalOpen(false);
    setAppointmentToReject(null);
    setRejectionNote("");
  };

  const filters = [
    ["all", "All visits"], ["today", "Today"], ["upcoming", "Upcoming"],
    ["requests", "Requests"], ["teleconsult", "Teleconsults"], ["completed", "Completed"],
  ] as const;
  const requestCount = appointments.filter(a => a.status === "Requested").length;
  const month = currentMonthDate.getMonth();
  const year = currentMonthDate.getFullYear();
  const clearFilters = () => {
    handleTabClick("all");
    setSearch("");
    setTypeFilter("all");
  };

  return (
    <div className="clinic-page">
      <ClinicalHeader title="Appointments" subtitle="Manage your calendar, visit requests and follow-ups.">
        <QuickScheduleAppointmentDialog
          patients={patients}
          defaultPatientId={newPatientSelection}
          defaultDate={selectedCalendarDate ?? undefined}
          open={scheduleModalOpen}
          onOpenChange={setScheduleModalOpen}
          trigger={<button className="clinic-action"><CalendarPlus size={17} />Book visit</button>}
        />
      </ClinicalHeader>
      <div className="clinic-agenda">
        <section className="clinic-panel clinic-visits">
          <div className="clinic-filters" aria-label="Filter appointments">
            {filters.map(([id, label]) => (
              <button key={id} aria-pressed={!selectedCalendarDate && !focusVisit && tabFilter === id} onClick={() => handleTabClick(id)}>
                {label}
                {id === "requests" && requestCount > 0 && <span>{requestCount}</span>}
              </button>
            ))}
          </div>
          <div className="clinic-controls my-4">
            <ClinicalSearch value={search} onChange={setSearch} placeholder="Search visits" />
            <select className="clinic-select" aria-label="Select visit type" value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
              <option value="all">All types</option>
              {Object.entries(visitType).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </div>
          {(selectedCalendarDate || focusVisit) && (
            <button onClick={clearFilters} className="clinic-link mb-3">
              {focusVisit ? "Show all visits" : visitDate(selectedCalendarDate!)} <X size={15} />
            </button>
          )}
          {!filteredAppointments.length ? (
            <ClinicalEmpty title="No visits found" icon={Calendar}>
              <p>Try a different day or check all visits.</p>
              <button onClick={clearFilters} className="clinic-button">Clear filters</button>
            </ClinicalEmpty>
          ) : (
            <div key={tabFilter + selectedCalendarDate} className="clinic-pop">
              {filteredAppointments.map(apt => (
                <article className="clinic-visit" key={apt.id}>
                  <div className="flex items-center gap-3 min-w-0">
                    <PatientAvatar name={apt.patientName} />
                    <div className="min-w-0">
                      <h2>{apt.patientName}</h2>
                      <p>{apt.condition}</p>
                    </div>
                  </div>
                  <div className="clinic-visit-time">
                    <strong>{apt.time}</strong>
                    <p>{visitDate(apt.date)}</p>
                  </div>
                  <div className="col-span-full flex items-center flex-wrap gap-x-3 gap-y-2">
                    <span className="clinic-status" data-status={apt.status}>{apt.status}</span>
                    <p>{visitType[apt.type]}{apt.durationMinutes && ` · ${apt.durationMinutes} min`}</p>
                    {apt.urgency && apt.urgency !== "normal" && <span className="text-rose-700 capitalize font-semibold">{apt.urgency}</span>}
                  </div>
                  {(apt.notes || apt.location || apt.rejectionReason) && (
                    <details className="col-span-full">
                      <summary>Visit information</summary>
                      {apt.location && <p>{apt.location}</p>}
                      {apt.notes && <p className="whitespace-pre-line">{apt.notes}</p>}
                      {apt.rejectionReason && <p>{apt.rejectionReason}</p>}
                    </details>
                  )}
                  <div className="col-span-full flex items-center gap-2 flex-wrap empty:hidden">
                    {apt.status === "Requested" && <>
                      <button onClick={() => handleAcceptAppointment(apt)} className="clinic-action"><Check size={15} />Accept</button>
                      <button onClick={() => handleOpenRejectModal(apt)} className="clinic-button text-rose-700">Decline</button>
                    </>}
                    {apt.status === "Confirmed" && <>
                      {apt.type === "teleconsult" && <button onClick={() => navigate(callUrl(apt))} className="clinic-action"><Video size={15} />Start call</button>}
                      <button onClick={() => { setSelectedAppointment(apt); setClinicalNotes(""); setCompleteModalOpen(true); }} className="clinic-button"><Check size={15} />Complete</button>
                      <button onClick={() => {
                        setSelectedAppointment(apt);
                        setRescheduleDate(apt.date);
                        setRescheduleTime(apt.time);
                        setRescheduleModalOpen(true);
                      }} className="clinic-button">Reschedule</button>
                      <button onClick={() => { setSelectedAppointment(apt); setCancelReason(""); setCancelModalOpen(true); }} className="clinic-button" title="Cancel appointment">
                        <X size={16} className="text-rose-600" />
                      </button>
                    </>}
                    {apt.patientId && <button className="clinic-button" onClick={() => navigate(`/doctor/patient/${apt.patientId}`)}><User size={15} />Chart</button>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        <aside className="clinic-panel clinic-calendar">
          <header>
            <h2>{monthNames[month]} {year}</h2>
            <button title="Previous month" onClick={() => setCurrentMonthDate(new Date(year,month-1,1))}><ChevronLeft size={18} /></button>
            <button title="Next month" onClick={() => setCurrentMonthDate(new Date(year,month+1,1))}><ChevronRight size={18} /></button>
          </header>
          <div className="grid grid-cols-7 clinic-pop" key={month}>
            {["Su","Mo","Tu","We","Th","Fr","Sa"].map(day => <span key={day}>{day}</span>)}
            {calendarDays.map((day,i) => day.day ? (
              <button
                key={day.dateStr}
                aria-label={visitDate(day.dateStr) + (day.hasDot ? ", confirmed visits" : "")}
                data-visit={!!day.hasDot}
                aria-current={day.dateStr === localDay() ? "date" : undefined}
                aria-pressed={day.dateStr === selectedCalendarDate}
                onClick={() => handleSelectCalendarDay(day.day!)}
              >{day.day}</button>
            ) : <span key={i} />)}
          </div>
          <footer>Confirmed visits</footer>
        </aside>
      </div>
      {/* RESCHEDULE MODAL */}
      <Dialog open={rescheduleModalOpen} onOpenChange={setRescheduleModalOpen}>
        <DialogContent className="clinic-dialog sm:max-w-[460px] p-6 rounded-[28px] bg-white border border-slate-100 shadow-2xl">
          <DialogHeader className="space-y-2 pb-3 border-b border-slate-100">
            <DialogTitle className="text-base font-bold text-slate-900 ">
              Reschedule Encounter
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Moving appointment for{" "}
              <strong className="text-slate-900">{selectedAppointment?.patientName}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-3">
            <div className="space-y-1.5">
              <Label htmlFor="visit-new-date" className="text-xs font-bold text-slate-700">New Date</Label>
              <Input id="visit-new-date"
                type="date"
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
                className="h-10 rounded-xl border-slate-200 bg-slate-50/70 text-xs font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="visit-new-time" className="text-xs font-bold text-slate-700">New Time Slot</Label>
              <Select value={rescheduleTime} onValueChange={setRescheduleTime}>
                <SelectTrigger id="visit-new-time" className="h-10 rounded-xl border-slate-200 bg-slate-50/70 text-xs font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white rounded-xl border-slate-100 shadow-xl max-h-48">
                  {TIME_SLOTS.map((slot) => (
                    <SelectItem key={slot} value={slot} className="text-xs font-medium">
                      {slot}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <Button
                variant="outline"
                onClick={() => setRescheduleModalOpen(false)}
                className="h-10 rounded-xl text-xs font-semibold"
              >
                Cancel
              </Button>
              <Button
                onClick={handleConfirmReschedule}
                className="h-10 rounded-xl bg-[#2856eb] hover:bg-[#1944d4] text-white text-xs font-bold px-5"
              >
                Save new time
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* CANCEL MODAL */}
      <Dialog open={cancelModalOpen} onOpenChange={setCancelModalOpen}>
        <DialogContent className="clinic-dialog sm:max-w-[440px] p-6 rounded-[28px] bg-white border border-slate-100 shadow-2xl">
          <DialogHeader className="space-y-2 pb-2">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <DialogTitle className="text-base font-bold text-slate-900 ">
              Cancel Appointment?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Are you sure you want to cancel the encounter with{" "}
              <strong>{selectedAppointment?.patientName}</strong>?
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="visit-cancel-reason" className="text-xs font-bold text-slate-700">Cancellation Reason (Optional)</Label>
              <Input id="visit-cancel-reason"
                type="text"
                placeholder="e.g. Patient requested postponement, emergency triage..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="h-10 rounded-xl border-slate-200 bg-slate-50/70 text-xs font-medium"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <Button
                variant="outline"
                onClick={() => setCancelModalOpen(false)}
                className="h-10 rounded-xl text-xs font-semibold"
              >
                Keep Appointment
              </Button>
              <Button
                onClick={handleConfirmCancel}
                className="h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-5"
              >
                Yes, Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* COMPLETE ENCOUNTER MODAL */}
      <Dialog open={completeModalOpen} onOpenChange={setCompleteModalOpen}>
        <DialogContent className="clinic-dialog sm:max-w-[480px] p-6 rounded-[28px] bg-white border border-slate-100 shadow-2xl">
          <DialogHeader className="space-y-2 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-slate-900 ">
                  Complete Clinical Encounter
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  Wrap up visit with <strong>{selectedAppointment?.patientName}</strong>.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 pt-3">
            <div className="space-y-1.5">
              <Label htmlFor="visit-summary" className="text-xs font-bold text-slate-700">Post-Consultation Summary & Notes</Label>
              <textarea id="visit-summary"
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                placeholder="Prescription recommendations, lab orders placed, follow-up timeline..."
                className="w-full h-24 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#2856eb] outline-none resize-none"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <Button
                variant="outline"
                onClick={() => setCompleteModalOpen(false)}
                className="h-10 rounded-xl text-xs font-semibold"
              >
                Cancel
              </Button>
              <Button
                onClick={handleConfirmComplete}
                className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-5 shadow-sm"
              >
                Mark Completed & Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* DECLINE / REJECT APPOINTMENT REQUEST MODAL */}
      <Dialog open={rejectModalOpen} onOpenChange={setRejectModalOpen}>
        <DialogContent className="clinic-dialog sm:max-w-[460px] p-6 rounded-[28px] bg-white border border-slate-100 shadow-2xl">
          <DialogHeader className="space-y-2 pb-2">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <DialogTitle className="text-base font-bold text-slate-900 ">
              Decline Appointment Request?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Decline the consultation request from{" "}
              <strong className="text-slate-900">{appointmentToReject?.patientName}</strong> for {appointmentToReject?.date} at {appointmentToReject?.time}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="visit-decline" className="text-xs font-bold text-slate-700">Reason / Alternative Suggestions (Optional)</Label>
              <textarea id="visit-decline"
                value={rejectionNote}
                onChange={(e) => setRejectionNote(e.target.value)}
                placeholder="Suggest another time or include a reason"
                className="w-full h-24 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#2856eb] outline-none resize-none"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <Button
                variant="outline"
                onClick={() => setRejectModalOpen(false)}
                className="h-10 rounded-xl text-xs font-semibold"
              >
                Cancel
              </Button>
              <Button
                onClick={handleConfirmReject}
                className="h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-5"
              >
                Confirm Decline
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
