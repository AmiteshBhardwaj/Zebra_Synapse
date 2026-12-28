import { localDay } from "./ClinicalUI";
import { useState } from "react";
import { Calendar, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
  loadDoctorAppointments,
  saveDoctorAppointments,
} from "../../../lib/doctorAppointments";
import type { DoctorPatientListItem } from "../../../lib/careRelationships";

type Props = {
  patients: DoctorPatientListItem[];
  defaultPatientId?: string;
  onScheduled?: () => void;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultDate?: string;
};

export default function QuickScheduleAppointmentDialog({
  patients,
  defaultPatientId,
  onScheduled,
  trigger,
  open: externalOpen,
  onOpenChange,
  defaultDate,
}: Props) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = externalOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const [selectedPatientId, setSelectedPatientId] = useState<string>(defaultPatientId || "");
  const [customName, setCustomName] = useState("");
  const [date, setDate] = useState(() => defaultDate ?? localDay());
  const [time, setTime] = useState<string>("09:00 AM");
  const [type, setType] = useState<"in-person" | "teleconsult" | "follow-up" | "lab-review">("teleconsult");
  const [condition, setCondition] = useState("");
  const [notes, setNotes] = useState("");
  const [urgency, setUrgency] = useState<"normal" | "priority" | "urgent">("normal");
  const [submitting, setSubmitting] = useState(false);

  // Sync defaultPatientId when opening
  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen) {
      setDate(defaultDate ?? localDay());
      if (defaultPatientId) {
        setSelectedPatientId(defaultPatientId);
        const p = patients.find((pat) => pat.patientId === defaultPatientId);
        if (p) setCondition(p.condition || "");
      } else if (patients.length > 0 && !selectedPatientId) {
        setSelectedPatientId(patients[0].patientId);
        setCondition(patients[0].condition || "");
      }
    }
  };

  const handlePatientSelect = (val: string) => {
    setSelectedPatientId(val);
    if (val === "custom") setCondition("");
    else {
      const found = patients.find((p) => p.patientId === val);
      if (found) {
        setCondition(found.condition || "");
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    let pName = "";
    let pId: string | undefined = undefined;

    if (selectedPatientId === "custom") {
      if (!customName.trim()) {
        toast.error("Please enter the patient's name.");
        return;
      }
      pName = customName.trim();
    } else {
      const match = patients.find((p) => p.patientId === selectedPatientId);
      if (!match) {
        toast.error("Please select a valid patient.");
        return;
      }
      pName = match.name;
      pId = match.patientId;
    }

    if (!date) {
      toast.error("Please select a date for the appointment.");
      return;
    }

    setSubmitting(true);

    const location =
      type === "teleconsult"
        ? "Virtual Consult Room #1"
        : "Synapse Clinical Suite 402";

    const newAppointment: DoctorAppointment = {
      id: `apt-${Date.now()}`,
      patientId: pId,
      patientName: pName,
      condition: condition.trim() || patients.find(p => p.patientId === pId)?.condition || "Clinical consultation",
      date,
      time,
      durationMinutes: type === "teleconsult" ? 30 : 45,
      type,
      status: "Confirmed",
      location,
      notes: notes.trim() || undefined,
      urgency,
    };

    const current = loadDoctorAppointments();
    const updated = [newAppointment, ...current];
    saveDoctorAppointments(updated);

    toast.success(`Appointment scheduled with ${pName} for ${date} at ${time}`);
    setSubmitting(false);
    setOpen(false);
    setCustomName("");
    setNotes("");
    setCondition("");
    setSelectedPatientId("");
    onScheduled?.();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {trigger ? (
          trigger
        ) : (
          <button
            type="button"
            className="clinic-action"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Book Visit</span>
          </button>
        )}
      </DialogTrigger>

      <DialogContent className="clinic-dialog sm:max-w-[540px]">
        <DialogHeader className="space-y-1">
          <div className="flex items-center gap-2 text-[#2856eb]">
            <div className="w-8 h-8 rounded-xl bg-[#edf3ff] flex items-center justify-center">
              <Calendar className="w-4 h-4 text-[#2856eb]" />
            </div>
            <DialogTitle className="text-lg font-extrabold text-[#101c38]">
              Schedule Consultation
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-slate-500 font-medium">
            Book an in-person visit, video teleconsultation, or clinical review.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          {/* Patient Selection */}
          <div className="space-y-1.5">
            <Label htmlFor="visit-patient" className="text-xs font-bold text-slate-700">Patient</Label>
            <Select value={selectedPatientId} onValueChange={handlePatientSelect}>
              <SelectTrigger id="visit-patient" className="w-full h-10 rounded-xl bg-[#F4F6FC] border-slate-200 text-xs font-semibold">
                <SelectValue placeholder="Select patient..." />
              </SelectTrigger>
              <SelectContent className="bg-white border-slate-200 text-xs font-medium">
                {patients.map((p) => (
                  <SelectItem key={p.patientId} value={p.patientId}>
                    {p.name} ({p.condition || "Surveillance"})
                  </SelectItem>
                ))}
                <SelectItem value="custom">+ Custom / New Patient</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {selectedPatientId === "custom" && (
            <div className="space-y-1.5">
              <Label htmlFor="visit-patient-full-name" className="text-xs font-bold text-slate-700">Patient Full Name</Label>
              <Input id="visit-patient-full-name"
                type="text"
                placeholder="e.g. John Doe"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="h-10 rounded-xl bg-[#F4F6FC] border-slate-200 text-xs font-medium"
                required
              />
            </div>
          )}

          {/* Date & Time Slot */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="visit-date" className="text-xs font-bold text-slate-700">Date</Label>
              <Input id="visit-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-10 rounded-xl bg-[#F4F6FC] border-slate-200 text-xs font-medium"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="visit-time-slot" className="text-xs font-bold text-slate-700">Time Slot</Label>
              <Select value={time} onValueChange={setTime}>
                <SelectTrigger id="visit-time-slot" className="w-full h-10 rounded-xl bg-[#F4F6FC] border-slate-200 text-xs font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white border-slate-200 text-xs font-medium max-h-48">
                  {TIME_SLOTS.map((slot) => (
                    <SelectItem key={slot} value={slot}>
                      {slot}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Consultation Type & Urgency */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="visit-consultation-type" className="text-xs font-bold text-slate-700">Consultation Type</Label>
              <Select
                value={type}
                onValueChange={(val: any) => setType(val)}
              >
                <SelectTrigger id="visit-consultation-type" className="w-full h-10 rounded-xl bg-[#F4F6FC] border-slate-200 text-xs font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white border-slate-200 text-xs font-medium">
                  <SelectItem value="teleconsult">Teleconsultation</SelectItem>
                  <SelectItem value="in-person">In-Person Visit</SelectItem>
                  <SelectItem value="lab-review">Lab Review</SelectItem>
                  <SelectItem value="follow-up">Follow-Up</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="visit-priority" className="text-xs font-bold text-slate-700">Priority</Label>
              <Select
                value={urgency}
                onValueChange={(val: any) => setUrgency(val)}
              >
                <SelectTrigger id="visit-priority" className="w-full h-10 rounded-xl bg-[#F4F6FC] border-slate-200 text-xs font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white border-slate-200 text-xs font-medium">
                  <SelectItem value="normal">Standard</SelectItem>
                  <SelectItem value="priority">Priority</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Condition / Reason */}
          <div className="space-y-1.5">
            <Label htmlFor="visit-reason-for-visit" className="text-xs font-bold text-slate-700">Reason for visit</Label>
            <Input id="visit-reason-for-visit"
              type="text"
              placeholder="Reason for this appointment"
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              className="h-10 rounded-xl bg-[#F4F6FC] border-slate-200 text-xs font-medium"
            />
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="visit-notes" className="text-xs font-bold text-slate-700">Notes (optional)</Label>
            <Input id="visit-notes"
              type="text"
              placeholder="Add a note for this visit"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="h-10 rounded-xl bg-[#F4F6FC] border-slate-200 text-xs font-medium"
            />
          </div>

          <DialogFooter className="pt-3 gap-2 sm:gap-0">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="clinic-button"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="clinic-action"
            >
              {submitting ? "Booking..." : "Confirm Appointment"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
