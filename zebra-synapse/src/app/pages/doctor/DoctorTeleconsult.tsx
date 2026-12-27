import { ClinicalHeader, ClinicalEmpty, PatientAvatar } from "./ClinicalUI";
import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router";
import {
  Video,
  ArrowLeft,
  Send,
  FileEdit,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import VideoCall from "../../components/teleconsult/VideoCall";
import PostConsultationWrapUp from "../../components/teleconsult/PostConsultationWrapUp";
import { getSupabase } from "../../../lib/supabase";
import { useAuth } from "../../../auth/AuthContext";

export type WaitingPatient = {
  consultationId: string;
  patientId: string;
  patientName: string;
  condition: string;
  requestedAt: string;
  timestamp?: number;
};

export default function DoctorTeleconsult() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const queryId = searchParams.get("id");
  const queryPatient = searchParams.get("patient");
  const queryPatientId = searchParams.get("patientId");

  const [activeConsultationId, setActiveConsultationId] = useState(queryId || "");
  const [activePatientName, setActivePatientName] = useState(queryPatient || "");
  const [activePatientId, setActivePatientId] = useState(queryPatientId || "");

  const [callActive, setCallActive] = useState(Boolean(queryId));
  const [viewState, setViewState] = useState<"queue" | "in-call" | "wrap-up">(
    queryId ? "in-call" : "queue"
  );
  const [completedDuration, setCompletedDuration] = useState(0);
  const [noteText, setNoteText] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);

  // Live waiting queue of patients seeking teleconsultation
  const [waitingPatients, setWaitingPatients] = useState<WaitingPatient[]>([]);

  // Multi-layer Real-Time Queue Detection: BroadcastChannel + Supabase Presence/Broadcast + localStorage Polling
  useEffect(() => {
    // 1. Sync from localStorage queue on mount & periodically
    const syncFromStorage = () => {
      try {
        const raw = localStorage.getItem("zebra_teleconsult_waiting_queue");
        if (raw) {
          const list: WaitingPatient[] = JSON.parse(raw);
          const now = Date.now();
          // Filter out expired items (> 3 mins old)
          const valid = list.filter((p) => now - (p.timestamp || now) < 180000);
          if (valid.length !== list.length) {
            localStorage.setItem("zebra_teleconsult_waiting_queue", JSON.stringify(valid));
          }
          setWaitingPatients((prev) => {
            const merged = [...valid];
            for (const item of prev) {
              if (!merged.some((p) => p.consultationId === item.consultationId)) {
                merged.push(item);
              }
            }
            return merged;
          });
        }
      } catch (err) {
        console.error("Failed to read storage queue:", err);
      }
    };
    syncFromStorage();

    // 2. Setup BroadcastChannel for instant cross-tab sync
    let bc: BroadcastChannel | null = null;
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        bc = new BroadcastChannel("teleconsult-queue");
        bc.postMessage({ type: "doctor-query-queue" });

        bc.onmessage = (event) => {
          const { type, payload } = event.data || {};
          if (type === "patient-seeking-consult" && payload?.consultationId) {
            setWaitingPatients((prev) => {
              if (prev.some((p) => p.consultationId === payload.consultationId)) return prev;
              toast.info(`New patient request: ${payload.patientName || "A patient"} is seeking teleconsultation!`);
              return [payload, ...prev];
            });
          } else if (type === "patient-cancelled-consult" && payload) {
            setWaitingPatients((prev) =>
              prev.filter(
                (p) =>
                  (payload.consultationId ? p.consultationId !== payload.consultationId : true) &&
                  (payload.patientId ? p.patientId !== payload.patientId : true)
              )
            );
          }
        };
      }
    } catch {
      // ignore
    }

    // 3. Setup Supabase Realtime channel
    const sb = getSupabase();
    let sbChannel: any = null;

    if (sb) {
      sbChannel = sb.channel("teleconsult-queue", {
        config: { presence: { key: user?.id || "doctor" }, broadcast: { self: true } },
      });

      sbChannel.on("presence", { event: "sync" }, () => {
        const state = sbChannel.presenceState();
        const detected: WaitingPatient[] = [];
        Object.values(state).forEach((presences: any) => {
          presences.forEach((p: any) => {
            if (p.consultationId && p.patientName) {
              detected.push(p);
            }
          });
        });
        if (detected.length > 0) {
          setWaitingPatients((prev) => {
            const merged = [...detected];
            for (const item of prev) {
              if (!merged.some((p) => p.consultationId === item.consultationId)) {
                merged.push(item);
              }
            }
            return merged;
          });
        }
      });

      sbChannel.on("broadcast", { event: "patient-seeking-consult" }, (event: any) => {
        const data = event.payload as WaitingPatient;
        if (data && data.consultationId) {
          setWaitingPatients((prev) => {
            if (prev.some((p) => p.consultationId === data.consultationId)) return prev;
            toast.info(`New patient request: ${data.patientName || "A patient"} is seeking teleconsultation!`);
            return [data, ...prev];
          });
        }
      });

      sbChannel.on("broadcast", { event: "patient-cancelled-consult" }, (event: any) => {
        const data = event.payload as { consultationId?: string; patientId?: string };
        if (data && (data.consultationId || data.patientId)) {
          setWaitingPatients((prev) =>
            prev.filter(
              (p) =>
                (data.consultationId ? p.consultationId !== data.consultationId : true) &&
                (data.patientId ? p.patientId !== data.patientId : true)
            )
          );
        }
      });

      sbChannel.subscribe((status: string) => {
        if (status === "SUBSCRIBED") {
          void sbChannel.send({
            type: "broadcast",
            event: "doctor-query-queue",
            payload: { doctorId: user?.id },
          });
        }
      });
    }

    // 4. Periodic sync interval
    const interval = setInterval(() => {
      syncFromStorage();
      if (bc) {
        bc.postMessage({ type: "doctor-query-queue" });
      }
      if (sbChannel) {
        void sbChannel.send({
          type: "broadcast",
          event: "doctor-query-queue",
          payload: { doctorId: user?.id },
        });
      }
    }, 2000);

    return () => {
      clearInterval(interval);
      if (bc) bc.close();
      if (sbChannel && sb) void sb.removeChannel(sbChannel);
    };
  }, [user?.id]);

  // Auto-link patient to doctor's roster in care_relationships
  const autoLinkPatientToRoster = async (pId: string, pName: string, conditionStr: string) => {
    const sb = getSupabase();
    const doctorId = user?.id;
    if (!sb || !doctorId || !pId) return;

    try {
      const { error } = await sb.from("care_relationships").upsert(
        {
          doctor_id: doctorId,
          patient_id: pId,
          primary_condition: conditionStr || "Teleconsultation Patient",
          health_status: "normal",
        },
        { onConflict: "doctor_id,patient_id", ignoreDuplicates: true }
      );

      if (!error) {
        toast.success(`${pName} has been linked to your patient roster!`);
      }
    } catch {
      // ignore duplicates
    }
  };

  // Broadcast doctor presence in active room so patient can discover and join
  useEffect(() => {
    if (!callActive || !activeConsultationId) return;

    const payload = {
      consultationId: activeConsultationId,
      doctorId: user?.id,
      doctorName: profile?.full_name || "Dr. Amelia Hart",
      specialty: profile?.license_number ? `Lic. ${profile.license_number}` : "Internal Medicine & Primary Care",
      patientName: activePatientName,
      patientId: activePatientId,
      timestamp: Date.now(),
    };

    try {
      localStorage.setItem(`zebra_doctor_waiting_${activeConsultationId}`, JSON.stringify(payload));
    } catch {
      // ignore
    }

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        bc = new BroadcastChannel("teleconsult-queue");
        bc.postMessage({ type: "doctor-waiting-in-room", payload });
      }
    } catch {
      // ignore
    }

    const heartbeat = setInterval(() => {
      try {
        localStorage.setItem(
          `zebra_doctor_waiting_${activeConsultationId}`,
          JSON.stringify({ ...payload, timestamp: Date.now() })
        );
      } catch {
        // ignore
      }
      bc?.postMessage({ type: "doctor-waiting-in-room", payload });
    }, 2500);

    return () => {
      clearInterval(heartbeat);
      try {
        localStorage.removeItem(`zebra_doctor_waiting_${activeConsultationId}`);
      } catch {
        // ignore
      }
      bc?.close();
    };
  }, [callActive, activeConsultationId, user?.id, profile?.full_name, activePatientName, activePatientId]);

  // Doctor connects with a waiting patient from the queue
  const handleConnectPatient = async (patient: WaitingPatient) => {
    setActiveConsultationId(patient.consultationId);
    setActivePatientName(patient.patientName);
    setActivePatientId(patient.patientId);
    setNoteText("");
    setCallActive(true);
    setViewState("in-call");

    // Remove patient from waiting list in state
    setWaitingPatients((prev) => prev.filter((p) => p.consultationId !== patient.consultationId));

    // Remove from localStorage queue
    try {
      const raw = localStorage.getItem("zebra_teleconsult_waiting_queue");
      if (raw) {
        const list = JSON.parse(raw);
        const filtered = list.filter((p: any) => p.consultationId !== patient.consultationId);
        localStorage.setItem("zebra_teleconsult_waiting_queue", JSON.stringify(filtered));
      }
      // Record acceptance signal in localStorage
      localStorage.setItem(
        `zebra_accepted_${patient.consultationId}`,
        JSON.stringify({
          consultationId: patient.consultationId,
          patientId: patient.patientId,
          doctorId: user?.id,
          doctorName: profile?.full_name || "Dr. Amelia Hart",
          specialty: profile?.license_number ? `Lic. ${profile.license_number}` : "Internal Medicine & Primary Care",
        })
      );
    } catch {
      // ignore
    }

    // Broadcast acceptance signal via BroadcastChannel
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        const bc = new BroadcastChannel("teleconsult-queue");
        bc.postMessage({
          type: "doctor-accepted-consult",
          payload: {
            consultationId: patient.consultationId,
            patientId: patient.patientId,
            doctorId: user?.id,
            doctorName: profile?.full_name || "Dr. Amelia Hart",
            specialty: profile?.license_number ? `Lic. ${profile.license_number}` : "Internal Medicine & Primary Care",
          },
        });
        bc.close();
      }
    } catch {
      // ignore
    }

    // Broadcast acceptance signal to patient via Supabase
    const sb = getSupabase();
    if (sb) {
      const channel = sb.channel("teleconsult-queue");
      await channel.send({
        type: "broadcast",
        event: "doctor-accepted-consult",
        payload: {
          consultationId: patient.consultationId,
          patientId: patient.patientId,
          doctorId: user?.id,
          doctorName: profile?.full_name || "Dr. Amelia Hart",
          specialty: profile?.license_number ? `Lic. ${profile.license_number}` : "Internal Medicine & Primary Care",
        },
      });
    }

    // Automatically add patient to doctor list
    await autoLinkPatientToRoster(patient.patientId, patient.patientName, patient.condition);
  };

  const handleBroadcastNote = async () => {
    if (!noteText.trim() || !activeConsultationId) return;

    setIsPublishing(true);
    try {
      // 1. Write to localStorage
      try {
        localStorage.setItem(`zebra_consultation_notes_${activeConsultationId}`, noteText);
      } catch {
        // ignore
      }

      // 2. Broadcast via BroadcastChannel
      try {
        if (typeof window !== "undefined" && "BroadcastChannel" in window) {
          const bc = new BroadcastChannel(`zebra-notes-${activeConsultationId}`);
          bc.postMessage({ note: noteText });
          bc.close();
        }
      } catch {
        // ignore
      }

      // 3. Broadcast via Supabase Realtime
      const supabase = getSupabase();
      if (supabase) {
        const channel = supabase.channel(`consultation-${activeConsultationId}`);
        await channel.send({
          type: "broadcast",
          event: "note-updated",
          payload: { note: noteText },
        });
      }
      toast.success("Clinical note broadcasted to patient successfully!");
    } catch (err) {
      console.error("Failed to broadcast note:", err);
      toast.error("Failed to broadcast note.");
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div className="clinic-page">
      {viewState === "wrap-up" ? (
        /* Dedicated Post-Consultation Wrap-Up Workstation */
        <PostConsultationWrapUp
          consultationId={activeConsultationId}
          patientId={activePatientId}
          patientName={activePatientName}
          callDurationSec={completedDuration}
          initialNotes={noteText}
          waitingQueueCount={waitingPatients.length}
          onContinueTeleconsult={() => {
            setActiveConsultationId("");
            setActivePatientName("");
            setActivePatientId("");
            setNoteText("");
            setCallActive(false);
            setViewState("queue");
            toast.info("Returned to live waiting queue. Ready for next patient!");
          }}
          onOpenPatientDetail={(pId) => {
            navigate(pId ? `/doctor/patient/${pId}` : "/doctor/patients");
          }}
          onReturnToDashboard={() => {
            navigate("/doctor");
          }}
        />
      ) : (
        <>
          <ClinicalHeader
            title={viewState === "queue" ? "Teleconsultations" : activePatientName || "Video consultation"}
            subtitle={viewState === "queue" ? "Real-time waiting queue" : "Live Virtual Clinic & Video Consult"}
          >
            <button className="clinic-button" onClick={() => navigate("/doctor")}>
              <ArrowLeft size={16} />Overview
            </button>
          </ClinicalHeader>
          {viewState === "queue" ? (
            <section className="clinic-panel clinic-waiting">
              <div className="flex flex-wrap items-center justify-between gap-3 p-5 border-b border-slate-100">
                <h2 className="text-lg tracking-tight font-semibold">Patients seeking instant teleconsultation</h2>
                <span className="clinic-status" data-status="normal">{waitingPatients.length} waiting</span>
              </div>
              {waitingPatients.length ? (
                <div className="clinic-directory p-5">
                  {waitingPatients.map(patient => (
                    <article className="clinic-panel clinic-pop" key={patient.consultationId}>
                      <div className="flex items-center gap-3">
                        <PatientAvatar name={patient.patientName} />
                        <div className="min-w-0">
                          <h2 className="truncate">{patient.patientName}</h2>
                          <p>ID · {patient.patientId?.slice(0, 8) || "—"}</p>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <p className="flex items-center gap-2"><Clock size={15} />{patient.requestedAt}</p>
                        <span>{patient.condition || "General consultation"}</span>
                      </div>
                      <button className="clinic-action" onClick={() => void handleConnectPatient(patient)}>
                        <Video size={17} />Start call
                      </button>
                    </article>
                  ))}
                </div>
              ) : (
                <ClinicalEmpty icon={Video} title="The waiting room is clear">
                  <p>New requests appear here as patients join.</p>
                  <button className="clinic-link" onClick={() => navigate("/doctor/appointments?tab=teleconsult")}>View scheduled calls</button>
                </ClinicalEmpty>
              )}
            </section>
          ) : (
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
              {/* Main Video Call Stream */}
              <div className="min-w-0">
                <VideoCall
                  consultationId={activeConsultationId}
                  role="DOCTOR"
                  onLeave={(durationSec) => {
                    setCallActive(false);
                    setCompletedDuration(durationSec || 0);
                    setViewState("wrap-up");
                  }}
                />
              </div>

              <section className="clinic-panel p-5 flex flex-col gap-4">
                <h2 className="text-lg font-semibold tracking-tight flex items-center gap-2"><FileEdit size={18} />Live notes</h2>
                <p className="text-sm text-slate-600">Share an update with {activePatientName || "your patient"} during this call.</p>
                <textarea
                  aria-label="Live consultation notes"
                  value={noteText}
                  onChange={e => setNoteText(e.target.value)}
                  placeholder="Type notes here…"
                  className="flex-1 min-h-44 w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm resize-none"
                />
                <button className="clinic-action" onClick={handleBroadcastNote} disabled={!noteText.trim() || isPublishing}>
                  <Send size={17} />
                  {isPublishing ? "Sending…" : "Share with patient"}
                </button>
                <p className="pt-4 border-t border-slate-100 text-slate-500 text-sm break-all">Session · {activeConsultationId}</p>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
