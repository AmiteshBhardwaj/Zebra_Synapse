import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  ArrowLeft, Calendar, Check, CheckCheck, FileText, MessageSquare,
  Pill, Send, Trash2, User, Users, Video, X, Activity,
} from "lucide-react";
import { useAuth } from "../../../auth/AuthContext";
import { getSupabase } from "../../../lib/supabase";
import { useDoctorPatientChat } from "../../../hooks/useDoctorPatientChat";
import {
  type ChatAccessRequest,
  doIdsMatch,
  fetchChatAccessRequests,
  getAllChatRequests,
  getAllGlobalMessages,
  normalizeParticipantId,
  updateChatAccessRequestStatus,
} from "../../../lib/doctorPatientChat";
import { ClinicalEmpty, ClinicalHeader, ClinicalSearch, PatientAvatar } from "./ClinicalUI";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { toast } from "sonner";

interface PatientMeta {
  id: string;
  name: string;
  age?: number | string;
  gender?: string;
  condition?: string;
  isLinkedOrTeleconsult: boolean;
}

// Full seed roster of clinical patients with canonical database UUIDs
const SEED_PATIENTS: PatientMeta[] = [
  { id: "cfa35490-81c9-433e-a535-13a235cbe43c", name: "Maya Thompson", age: 34, gender: "Female", condition: "Hypertension & BP Surveillance", isLinkedOrTeleconsult: true },
  { id: "8b15af6f-8915-4d75-8165-216236a88470", name: "Liam Carter", age: 42, gender: "Male", condition: "Hyperlipidemia & Lipid Profile", isLinkedOrTeleconsult: true },
  { id: "ca38ed48-ac17-4207-afdf-bda44f027fdb", name: "Sofia Bennett", age: 38, gender: "Female", condition: "Type 2 Diabetes Glycemic Review", isLinkedOrTeleconsult: true },
  { id: "0967e582-b4d5-4586-bbf3-3a4212c28139", name: "Noah Patel", age: 29, gender: "Male", condition: "Asthma & Respiratory Management", isLinkedOrTeleconsult: false },
  { id: "aaea86ac-ea98-4966-9295-dd08919b629f", name: "Ava Richardson", age: 31, gender: "Female", condition: "GERD & Gastric Protocol", isLinkedOrTeleconsult: false },
  { id: "280ee68d-36a9-4f9f-bb83-fbda186a5e92", name: "Ethan Brooks", age: 45, gender: "Male", condition: "Hypothyroidism & Thyroid Markers", isLinkedOrTeleconsult: false },
];

export default function DoctorPatientChat() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile } = useAuth();

  const [selectedPatientId, setSelectedPatientId] = useState<string>(() => {
    const fromUrl = new URLSearchParams(location.search).get("patientId");
    return fromUrl ? normalizeParticipantId(fromUrl) : "";
  });
  const [patientsList, setPatientsList] = useState<PatientMeta[]>(SEED_PATIENTS);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showChat, setShowChat] = useState(Boolean(selectedPatientId));
  const [requestTick, setRequestTick] = useState(0);



  // Parse target patient ID from URL search params (e.g. /doctor/messages?patientId=...)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const targetPatId = params.get("patientId");
    if (targetPatId) {
      setSelectedPatientId(normalizeParticipantId(targetPatId));
      setShowChat(true);
    }
  }, [location.search]);

  // Load patient list (Filtered to ONLY Linked, Teleconsulted, or Accepted Request Patients)
  useEffect(() => {
    async function loadPatients(isInitial = false) {
      if (isInitial) setLoadingPatients(true);
      const patsMap = new Map<string, PatientMeta>();
      const linkedConditionsMap = new Map<string, string>();

      // Seed linked patients default map
      SEED_PATIENTS.forEach((p) => patsMap.set(p.id, p));

      // Synchronize remote chat access requests
      await fetchChatAccessRequests();

      // Also parse existing messages from universal storage
      const globalMsgs = getAllGlobalMessages();
      const docNameNorm = (profile?.full_name || "").toLowerCase().replace(/^(dr\.|prof\.)\s*/i, "").trim();
      const docIdNorm = normalizeParticipantId(user?.id);

      globalMsgs.forEach((m) => {
        const mDocId = normalizeParticipantId(m.doctor_id);
        const mDocName = (m.doctor_name || "").toLowerCase().replace(/^(dr\.|prof\.)\s*/i, "").trim();
        const mPatId = normalizeParticipantId(m.patient_id);
        if (doIdsMatch(mDocId, docIdNorm) || (docNameNorm && docNameNorm !== "doctor" && mDocName.includes(docNameNorm))) {
          if (mPatId && !patsMap.has(mPatId)) {
            patsMap.set(mPatId, {
              id: mPatId,
              name: m.patient_name || "Patient Record",
              condition: "Active Direct Chat",
              isLinkedOrTeleconsult: true,
            });
          }
        }
      });

      const sb = getSupabase();
      if (sb && user?.id) {
        try {
          const canonicalUserId = normalizeParticipantId(user.id);
          // Fetch care relationships linked to this doctor
          const { data: rels } = await sb
            .from("care_relationships")
            .select("patient_id, primary_condition")
            .or(`doctor_id.eq.${canonicalUserId},doctor_id.eq.${user.id}`);

          (rels || []).forEach((r) => {
            if (r.patient_id) {
              const canonPatId = normalizeParticipantId(r.patient_id);
              linkedConditionsMap.set(canonPatId, r.primary_condition || "Linked Clinical Care");
            }
          });

          // Fetch existing chat conversation patient IDs
          const { data: msgRows } = await sb
            .from("doctor_patient_messages")
            .select("patient_id, patient_name")
            .or(`doctor_id.eq.${canonicalUserId},doctor_id.eq.${user.id},doctor_name.ilike.%${docNameNorm || "hart"}%`);

          (msgRows || []).forEach((m) => {
            if (m.patient_id) {
              const canonPatId = normalizeParticipantId(m.patient_id);
              if (!patsMap.has(canonPatId)) {
                patsMap.set(canonPatId, {
                  id: canonPatId,
                  name: m.patient_name || "Patient Record",
                  condition: "Direct Clinical Care",
                  isLinkedOrTeleconsult: true,
                });
              }
            }
          });

          const targetIds = Array.from(new Set([...Array.from(linkedConditionsMap.keys())]));

          if (targetIds.length > 0) {
            const { data: matchedProfiles } = await sb
              .from("profiles")
              .select("id, full_name")
              .in("id", targetIds);

            (matchedProfiles || []).forEach((p) => {
              const canonPatId = normalizeParticipantId(p.id);
              patsMap.set(canonPatId, {
                id: canonPatId,
                name: p.full_name || patsMap.get(canonPatId)?.name || "Patient Record",
                condition: linkedConditionsMap.get(canonPatId) || "Direct Clinical Care",
                isLinkedOrTeleconsult: true,
              });
            });
          }
        } catch (err) {
          console.warn("[DoctorPatientChat] Error loading patients:", err);
        }
      }

      const list = Array.from(patsMap.values());
      setPatientsList(list);
      setLoadingPatients(false);
    }

    void loadPatients(patientsList.length === 0);

    // Listen to sync events
    const handleSync = () => {
      void loadPatients(false);
      setRequestTick((t) => t + 1);
    };
    window.addEventListener("zebra_doctor_patient_sync", handleSync);
    window.addEventListener("storage", handleSync);

    // Realtime Supabase subscription for cross-device requests
    let channel: any = null;
    const sb = getSupabase();
    if (sb) {
      channel = sb
        .channel(`doctor_chat_requests_sync_${Date.now()}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "chat_access_requests",
          },
          () => {
            void fetchChatAccessRequests().then(() => {
              setRequestTick((t) => t + 1);
            });
          }
        )
        .subscribe();
    }

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        bc = new BroadcastChannel("zebra_doctor_patient_chat");
        bc.onmessage = () => handleSync();
      }
    } catch {
      // ignore
    }

    return () => {
      window.removeEventListener("zebra_doctor_patient_sync", handleSync);
      window.removeEventListener("storage", handleSync);
      if (bc) bc.close();
      if (channel && sb) sb.removeChannel(channel);
    };
  }, [user?.id, profile?.full_name]);

  // Retrieve pending and accepted chat access requests
  const { pendingRequests, acceptedPatientIds } = useMemo(() => {
    const allReqs = getAllChatRequests();
    const docNameNorm = (profile?.full_name || "").toLowerCase().replace(/^(dr\.|prof\.)\s*/i, "");
    const docIdNorm = normalizeParticipantId(user?.id);

    const forThisDoctor = allReqs.filter((r) => {
      const rDocName = (r.doctor_name || "").toLowerCase().replace(/^(dr\.|prof\.)\s*/i, "");
      return doIdsMatch(r.doctor_id, docIdNorm) || (docNameNorm && rDocName && (rDocName.includes(docNameNorm) || docNameNorm.includes(rDocName)));
    });

    const pending = forThisDoctor.filter((r) => r.status === "pending");
    const acceptedIds = new Set(forThisDoctor.filter((r) => r.status === "accepted").map((r) => normalizeParticipantId(r.patient_id)));
    const acceptedNames = new Set(forThisDoctor.filter((r) => r.status === "accepted").map((r) => (r.patient_name || "").toLowerCase()));

    return { pendingRequests: pending, acceptedPatientIds: acceptedIds, acceptedPatientNames: acceptedNames };
  }, [profile?.full_name, user?.id, requestTick]);

  // Filter roster strictly to ONLY linked, teleconsulted, or accepted patients
  const activeRoster = useMemo(() => {
    let result = patientsList.filter((p) => {
      const canonId = normalizeParticipantId(p.id);
      if (p.isLinkedOrTeleconsult) return true;
      if (acceptedPatientIds.has(canonId) || acceptedPatientIds.has(p.id)) return true;
      return false;
    });

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.condition && p.condition.toLowerCase().includes(q))
      );
    }

    return result;
  }, [patientsList, acceptedPatientIds, searchQuery]);

  // Set default selected patient if not set
  useEffect(() => {
    if (activeRoster.length > 0 && !selectedPatientId) {
      setSelectedPatientId(activeRoster[0].id);
    }
  }, [activeRoster, selectedPatientId]);

  const activePatient = patientsList.find(p => p.id === selectedPatientId && (p.isLinkedOrTeleconsult || acceptedPatientIds.has(normalizeParticipantId(p.id))));

  const handleAcceptRequest = async (req: ChatAccessRequest) => {
    await updateChatAccessRequestStatus(req.id, "accepted");
    setRequestTick((t) => t + 1);

    // If patient not in patientsList yet, add them
    setPatientsList((prev) => {
      if (prev.some((p) => p.id === req.patient_id || p.name.toLowerCase() === (req.patient_name || "").toLowerCase())) {
        return prev;
      }
      return [
        ...prev,
        {
          id: req.patient_id,
          name: req.patient_name || "Patient Record",
          condition: "Chat Request Accepted",
          isLinkedOrTeleconsult: false,
        },
      ];
    });

    setSelectedPatientId(req.patient_id);
    setShowChat(true);
    toast.success(`Accepted chat request from ${req.patient_name || "Patient"}!`);
  };

  const handleDeclineRequest = async (req: ChatAccessRequest) => {
    await updateChatAccessRequestStatus(req.id, "declined");
    setRequestTick((t) => t + 1);
    toast.info(`Declined chat request from ${req.patient_name || "Patient"}.`);
  };

  return (
    <div className="clinic-page clinic-inbox">
      <ClinicalHeader title="Patient messages" subtitle="Conversations with your patients">
        <button onClick={() => navigate("/doctor/teleconsult")} className="clinic-button"><Video size={17} />Teleconsult</button>
      </ClinicalHeader>
      {pendingRequests.map(req => (
        <div key={req.id} className="clinic-panel p-4 mb-3 flex items-center gap-2 flex-wrap">
          <p className="mr-auto"><strong>{req.patient_name}</strong> wants to start a conversation.</p>
          <button onClick={() => handleAcceptRequest(req)} className="clinic-action"><Check size={16} />Accept</button>
          <button onClick={() => handleDeclineRequest(req)} className="clinic-button"><X size={16} />Decline</button>
        </div>
      ))}
      <div className="clinic-panel clinic-messages" data-open={showChat && !!activePatient}>
        <aside>
          <div className="p-3"><ClinicalSearch value={searchQuery} onChange={setSearchQuery} placeholder="Search linked patients" /></div>
          {loadingPatients ? <p role="status" className="p-4">Loading patients…</p> :
            !activeRoster.length ? <ClinicalEmpty icon={Users} title="No patients found" /> :
            activeRoster.map(p => (
              <button key={p.id} aria-pressed={p.id === activePatient?.id} onClick={() => {
                setSelectedPatientId(p.id);
                setShowChat(true);
              }}>
                <PatientAvatar name={p.name} />
                <span className="min-w-0">
                  <strong className="truncate block">{p.name}</strong>
                  <small className="truncate block">{p.condition}</small>
                </span>
              </button>
            ))
          }
        </aside>
        {activePatient ? (
          <Conversation key={activePatient.id} activePatient={activePatient} back={() => setShowChat(false)} />
        ) : <ClinicalEmpty icon={MessageSquare} title="Select a conversation" />}
      </div>
    </div>
  );
}

function Conversation({activePatient, back}: {activePatient: PatientMeta; back: () => void}) {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [inputContent, setInputContent] = useState("");
  const { messages, loading, sending, sendMessage, deleteConversation } = useDoctorPatientChat(
    user?.id,
    activePatient.id,
    profile?.full_name || "Dr. Medical Specialist",
    activePatient?.name
  );

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDeleteConversation = async () => {
    if (!activePatient) return;
    setDeleting(true);
    try {
      await deleteConversation();
      toast.success(`Deleted chat conversation with ${activePatient.name}`);
      setShowDeleteModal(false);
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete chat conversation");
    } finally {
      setDeleting(false);
    }
  };

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollTop = messagesEndRef.current.scrollHeight;
    }
  }, [messages.length]);

  const handleSend = async () => {
    if (!inputContent.trim() || sending) return;
    const text = inputContent.trim();
    setInputContent("");
    try {
      await sendMessage(text);
    } catch (err: any) {
      toast.error(err?.message || "Failed to send clinical message.");
      setInputContent(text);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  return (
    <section className="clinic-thread clinic-pop">
      <header>
        <button onClick={back} className="clinic-back" title="Back to conversations"><ArrowLeft size={18} /></button>
        <PatientAvatar name={activePatient.name} />
        <div className="min-w-0 mr-auto">
          <h2 className="truncate">{activePatient.name}</h2>
          <p className="truncate">{[activePatient.age ? `${activePatient.age}y` : null, activePatient.gender, activePatient.condition].filter(Boolean).join(" · ")}</p>
        </div>
        <button title="View profile" onClick={() => navigate(`/doctor/patient/${activePatient.id}`)}><User size={17} /></button>
        <button title="Delete selected chat" onClick={() => setShowDeleteModal(true)}><Trash2 size={17} /></button>
      </header>
      <div ref={messagesEndRef} className="clinic-log" role="log" aria-label="Conversation">
        {loading ? <p role="status">Loading messages…</p> :
          !messages.length ? (
            <ClinicalEmpty icon={MessageSquare} title="Start a conversation">
              <p>Write to {activePatient.name} or choose a quick reply below.</p>
            </ClinicalEmpty>
          ) : messages.map(msg => {
            const own = msg.sender_role === "doctor" || msg.sender_id === user?.id;
            const note = msg.attachments?.some(a => a.metadata?.type === "teleconsultation_note") || msg.content.includes("TELECONSULTATION CLINICAL NOTE");
            return (
              <article key={msg.id} data-own={own} data-note={note}>
                {note && <strong className="flex items-center gap-2 mb-3"><FileText size={17} />Teleconsultation note</strong>}
                <p>{msg.content}</p>
                <footer>
                  {new Date(msg.created_at).toLocaleString([], {month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})}
                  {own && (msg.is_read ? <CheckCheck size={14} aria-label="Read" /> : <Check size={14} aria-label="Sent" />)}
                </footer>
              </article>
            );
          })}
      </div>
      <div className="clinic-replies" aria-label="Quick replies">
        <button onClick={() => setInputContent("I updated your prescription. You can find it under Prescription.")}><Pill size={15} />Prescription update</button>
        <button onClick={() => setInputContent("Please share your latest blood pressure and blood glucose readings.")}><Activity size={15} />Request vitals</button>
        <button onClick={() => setInputContent("I have scheduled your follow-up consultation.")}><Calendar size={15} />Follow-up</button>
      </div>
      <div className="clinic-compose">
        <textarea aria-label="Message" value={inputContent} rows={1} onKeyDown={handleKeyDown} onChange={e => setInputContent(e.target.value)} placeholder={`Message ${activePatient.name}…`} />
        <button className="clinic-action" title="Send message" onClick={() => void handleSend()} disabled={sending || !inputContent.trim()}><Send size={18} /></button>
      </div>
      <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <DialogContent className="clinic-dialog sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete conversation?</DialogTitle>
            <DialogDescription>This permanently deletes all messages with {activePatient.name}.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <button className="clinic-button" disabled={deleting} onClick={() => setShowDeleteModal(false)}>Cancel</button>
            <button className="rounded-xl px-4 bg-rose-600 text-white font-semibold" disabled={deleting} onClick={() => void handleDeleteConversation()}>{deleting ? "Deleting…" : "Delete chat"}</button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
