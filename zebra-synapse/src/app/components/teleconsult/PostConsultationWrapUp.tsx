import { useState } from "react";
import { useNavigate } from "react-router";
import {
  FileEdit,
  Sparkles,
  CheckCircle2,
  Users,
  Clock,
  Send,
  Calendar,
  ArrowRight,
  Stethoscope,
  LayoutDashboard,
  MessageSquare,
  Plus,
  Radio,
} from "lucide-react";
import { Button } from "../ui/button";
import { toast } from "sonner";
import { getSupabase } from "../../../lib/supabase";
import { useAuth } from "../../../auth/AuthContext";
import { sendDoctorPatientMessage } from "../../../lib/doctorPatientChat";

interface PostConsultationWrapUpProps {
  consultationId: string;
  patientId: string;
  patientName: string;
  callDurationSec: number;
  initialNotes?: string;
  waitingQueueCount: number;
  onContinueTeleconsult: () => void;
  onOpenPatientDetail: (patientId: string) => void;
  onReturnToDashboard: () => void;
}

const CLINICAL_TEMPLATES = [
  {
    label: "SOAP Format",
    content:
      "Subjective: Patient reports episodic symptoms and recent health status.\nObjective: Video consultation screen performed; vital signs reviewed.\nAssessment: Clinical status stable; follow-up indicated.\nPlan: Prescribed supportive care protocol and follow-up in 2 weeks.",
  },
  {
    label: "Hypermobility & POTS Review",
    content:
      "Subjective: Patient reports joint hypermobility and orthostatic dizziness.\nObjective: Signs consistent with hypermobility spectrum.\nAssessment: Stable baseline with mild orthostatic intolerance.\nPlan: Increased electrolyte hydration, physical therapy exercises, and biometrics tracking.",
  },
  {
    label: "Routine Telehealth Review",
    content:
      "Subjective: Routine symptoms and medication tolerance check-in.\nObjective: Standard vitals within expected limits.\nAssessment: Stable clinical baseline.\nPlan: Continue current regimen; re-evaluate in 30 days.",
  },
];

export default function PostConsultationWrapUp({
  consultationId,
  patientId,
  patientName,
  callDurationSec,
  initialNotes = "",
  waitingQueueCount,
  onContinueTeleconsult,
  onOpenPatientDetail,
  onReturnToDashboard,
}: PostConsultationWrapUpProps) {
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [clinicalNotes, setClinicalNotes] = useState(initialNotes);
  const [isAiPolishing, setIsAiPolishing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [sentMessagePreview, setSentMessagePreview] = useState("");

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${s.toString().padStart(2, "0")}s`;
  };

  const handleApplyTemplate = (templateContent: string) => {
    setClinicalNotes((prev) => {
      if (!prev.trim()) return templateContent;
      return `${prev.trim()}\n\n---\n${templateContent}`;
    });
    toast.success("Clinical template applied.");
  };

  const handleAiPolish = async () => {
    setIsAiPolishing(true);
    await new Promise((resolve) => setTimeout(resolve, 600));

    const draftText =
      clinicalNotes.trim() ||
      "Patient attended encrypted virtual teleconsultation for clinical evaluation and follow-up guidance.";

    const formattedNote = `[CLINICAL TELECONSULTATION SUMMARY]
Encounter: Encrypted Virtual Teleconsultation (${formatDuration(callDurationSec)})
Patient: ${patientName || "Patient"}
Session ID: #${consultationId}

Clinical Findings & Assessment:
${draftText}

Doctor Advice & Next Steps:
• Continue prescribed routine and maintain active vitals logging in your patient portal.
• Follow up if symptoms worsen or upon completion of next laboratory panel.`;

    setClinicalNotes(formattedNote);
    setIsAiPolishing(false);
    toast.success("AI formatted clinical note ready!");
  };

  const handleSendNote = async () => {
    const noteText = clinicalNotes.trim();
    if (!noteText) {
      toast.error("Please write a consultation note before sending.");
      return;
    }

    if (!user?.id || !patientId) {
      toast.error("A linked patient and a signed-in clinician are required to send this note.");
      return;
    }
    setIsSending(true);

    const docId = user.id;
    const docName = profile?.full_name || "Doctor";
    const patId = patientId;
    const patName = patientName || "Patient";

    // Format final message content delivered to Patient Messages section
    const formattedContent = `📋 TELECONSULTATION CLINICAL NOTE
Session: #${consultationId}
Duration: ${formatDuration(callDurationSec)}
Consulting Doctor: ${docName}

${noteText}`;

    try {
      // 1. Send directly to patient messages thread
      await sendDoctorPatientMessage(
        docId,
        patId,
        docId,
        "doctor",
        formattedContent,
        [
          {
            type: "document",
            title: "Teleconsultation Note",
            metadata: {
              type: "teleconsultation_note",
              consultationId,
              callDurationSec,
              doctorName: docName,
              patientName: patName,
              createdAt: new Date().toISOString(),
            },
          },
        ],
        docName,
        patName
      );

      // 2. Persist to consultation storage
      try {
        localStorage.setItem(`zebra_consultation_notes_${consultationId}`, noteText);
        localStorage.setItem(
          `zebra_consultation_summary_${consultationId}`,
          JSON.stringify({
            consultationId,
            patientId: patId,
            patientName: patName,
            doctorId: docId,
            doctorName: docName,
            durationSec: callDurationSec,
            notes: noteText,
            completedAt: new Date().toISOString(),
          })
        );
      } catch (err) {
        console.warn("Storage write error:", err);
      }

      // 3. Broadcast via BroadcastChannel
      try {
        if (typeof window !== "undefined" && "BroadcastChannel" in window) {
          const bc = new BroadcastChannel(`zebra-notes-${consultationId}`);
          bc.postMessage({
            note: noteText,
            type: "consultation-finalized",
          });
          bc.close();
        }
      } catch {
        // ignore
      }

      // 4. Broadcast via Supabase Realtime
      const sb = getSupabase();
      if (sb) {
        try {
          const channel = sb.channel(`consultation-${consultationId}`);
          await channel.send({
            type: "broadcast",
            event: "consultation-finalized",
            payload: {
              consultationId,
              patientId: patId,
              patientName: patName,
              notes: noteText,
              durationSec: callDurationSec,
            },
          });
        } catch {
          // ignore
        }
        // Save Teleconsultation Note to care_actions DB table
        const targetPatId = patId || patientId;
        if (targetPatId) {
          try {
            const formattedTitle = `Teleconsultation Note • General Consultation`;
            const formattedDetails = `[TELECONSULTATION NOTE]\nCall Duration: ${formatDuration(callDurationSec)}\n\nCLINICAL OBSERVATIONS:\n${noteText}`;
            await sb.from("care_actions").insert({
              doctor_id: user?.id || "doctor",
              patient_id: targetPatId,
              action_type: "note",
              title: formattedTitle,
              details: formattedDetails,
              status: "completed",
            });
          } catch (err) {
            console.warn("Care actions teleconsult note save error:", err);
          }
        }
      }

      // Also store in patient teleconsult notes cache for instant dossier availability
      const targetPatId = patId || patientId;
      if (targetPatId) {
        try {
          const key = `zebra_patient_teleconsult_notes_${targetPatId}`;
          const existingRaw = localStorage.getItem(key);
          const existingList = existingRaw ? JSON.parse(existingRaw) : [];
          const newEntry = {
            id: `teleconsult-${consultationId}-${Date.now()}`,
            title: `Teleconsultation Note • General Consultation`,
            details: `[TELECONSULTATION NOTE]\nCall Duration: ${formatDuration(callDurationSec)}\n\nCLINICAL OBSERVATIONS:\n${noteText}`,
            action_type: "note",
            status: "completed",
            created_at: new Date().toISOString(),
            isTeleconsult: true,
            callDuration: formatDuration(callDurationSec),
          };
          localStorage.setItem(key, JSON.stringify([newEntry, ...existingList]));
        } catch (e) {
          console.warn("Local storage teleconsult note cache error:", e);
        }
      }

      setSentMessagePreview(formattedContent);
      setIsSent(true);
      toast.success(`Teleconsultation note sent directly to ${patName}'s messages!`);
    } catch (err: any) {
      console.error("Failed to send teleconsultation note:", err);
      toast.error(err?.message || "Failed to send teleconsultation note.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-200">
      <header className="clinic-heading">
        <div>
          <h1>Teleconsultation note for {patientName || "Patient"}</h1>
          <p className="flex flex-wrap items-center gap-2">
            <Clock size={16} /> {formatDuration(callDurationSec)} · {waitingQueueCount} waiting
          </p>
        </div>
        <button className="clinic-button" onClick={onContinueTeleconsult}>Back to queue</button>
      </header>
      {/* Main Content Area */}
      {!isSent ? (
        /* Dedicated Note Writing Workstation */
        <div className="clinic-panel p-5 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2856eb]/10 text-[#2856eb]">
                <FileEdit className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-semibold text-[#101c38] tracking-tight">
                  Write Teleconsultation Note
                </h2>
                <p className="text-sm text-slate-500 font-medium">
                  Document clinical observations, diagnosis, dietary advice, or prescription notes for the patient.
                </p>
              </div>
            </div>

            {/* AI Polish Button */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAiPolish}
              disabled={isAiPolishing}
              className="h-9 px-3.5 rounded-xl border-[#2856eb]/30 bg-[#f5f8fe] text-[#2856eb] hover:bg-[#D8D9FF] text-sm font-bold gap-1.5 shadow-xs cursor-pointer"
            >
              <Sparkles className={`w-3.5 h-3.5 ${isAiPolishing ? "animate-spin text-amber-500" : "text-[#2856eb]"}`} />
              <span>{isAiPolishing ? "Structuring Note..." : "AI Format Clinical Note"}</span>
            </Button>
          </div>

          {/* 1-Click Quick Templates */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none]">
              <span className="text-[13px] font-bold text-slate-500 uppercase tracking-wider shrink-0">
                Templates
              </span>
              <div className="flex flex-wrap gap-1.5">
                {CLINICAL_TEMPLATES.map((tmpl) => (
                  <button
                    key={tmpl.label}
                    type="button"
                    onClick={() => handleApplyTemplate(tmpl.content)}
                    className="text-sm px-3 py-1 rounded-xl border border-slate-200 bg-[#FAFBFD] hover:border-[#2856eb] hover:bg-[#f5f8fe] text-slate-700 font-semibold transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Plus className="w-3 h-3 text-[#2856eb]" />
                    {tmpl.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Clinical Note Textarea */}
          <div className="space-y-2">
            <textarea
              aria-label="Teleconsultation note"
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
              placeholder="Type your teleconsultation note here... (e.g. Diagnosis, physical observations, prescription recommendations, dietary adjustments, follow-up plan)"
              className="w-full h-64 sm:h-72 rounded-2xl border border-slate-200 bg-[#f5f8fe] p-4 text-sm text-[#101c38] placeholder:text-slate-500 focus:border-[#2856eb] focus:ring-2 focus:ring-[#2856eb]/15 outline-none resize-none leading-relaxed "
            />
            <div className="flex items-center justify-between text-[13px] text-slate-500 px-1">
              <span>Supports multi-line clinical text, bullet points, and SOAP format</span>
              <span>{clinicalNotes.length} characters</span>
            </div>
          </div>

          {!patientId && <p role="status" className="text-sm text-amber-800">This visit has no linked patient. You can copy your notes before leaving.</p>}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-end gap-3">
            <Button
              type="button"
              onClick={handleSendNote}
              disabled={isSending || !clinicalNotes.trim() || !patientId || !user?.id}
              className="clinic-action"
            >
              <Send className="w-4 h-4 text-[#A8DEF7]" />
              <span>{isSending ? "Sending Note to Patient..." : "Send Note to Patient Messages"}</span>
            </Button>
          </div>
        </div>
      ) : (
        /* Sent Confirmation State */
        <div className="clinic-panel p-6 text-center space-y-6 clinic-pop">
          <div className="w-16 h-16 rounded-3xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            <span className="text-[13px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full uppercase tracking-wider">
              Teleconsultation Note Delivered
            </span>
            <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">
              Note Sent to {patientName || "Patient"}&apos;s Messages
            </h2>
            <p className="text-sm text-slate-500 leading-relaxed">
              Your clinical note has been safely delivered to {patientName || "the patient"}&apos;s Messages section. They can review it and refer back to your recommendations at any time.
            </p>
          </div>

          {/* Sent Note Preview Box */}
          <div className="max-w-xl mx-auto rounded-2xl border border-slate-200 bg-[#f5f8fe] p-4 text-left text-sm text-slate-800 whitespace-pre-wrap  max-h-48 overflow-y-auto leading-relaxed">
            {sentMessagePreview}
          </div>

          {/* Action Navigation Buttons */}
          <div className="pt-2 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              onClick={onContinueTeleconsult}
              className="w-full sm:w-auto h-11 px-7 rounded-2xl bg-[#2856eb] hover:bg-[#1944d4] text-white font-bold text-sm shadow-md shadow-[#2856eb]/20 cursor-pointer flex items-center gap-2"
            >
              <Users className="w-4 h-4 text-[#A8DEF7]" />
              <span>Return to Live Waiting Queue</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(`/doctor/chat?patientId=${patientId}`)}
              className="w-full sm:w-auto h-11 px-6 rounded-2xl text-sm font-bold border-slate-200 text-slate-700 hover:text-[#2856eb] hover:bg-slate-50 cursor-pointer flex items-center gap-2"
            >
              <MessageSquare className="w-4 h-4 text-[#2856eb]" />
              <span>Open Patient Messages</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={onReturnToDashboard}
              className="w-full sm:w-auto h-11 px-6 rounded-2xl text-sm font-semibold border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer flex items-center gap-2"
            >
              <LayoutDashboard className="w-4 h-4 text-slate-500" />
              <span>Doctor Dashboard</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
