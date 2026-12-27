import { useEffect, useState } from "react";
import { Info, FileText, CheckCircle2 } from "lucide-react";
import { getSupabase } from "../../../lib/supabase";

interface RealtimeNoteProps {
  consultationId: string;
  initialNote?: string | null;
}

export default function RealtimeNote({ consultationId, initialNote }: RealtimeNoteProps) {
  const [note, setNote] = useState<string | null>(initialNote || null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  useEffect(() => {
    // 1. Initial check from localStorage
    try {
      const stored = localStorage.getItem(`zebra_consultation_notes_${consultationId}`);
      if (stored) {
        setNote(stored);
        setLastUpdated(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      }
    } catch {
      // ignore
    }

    // 2. BroadcastChannel listener (instant local cross-tab sync)
    let bc: BroadcastChannel | null = null;
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        bc = new BroadcastChannel(`zebra-notes-${consultationId}`);
        bc.onmessage = (event) => {
          if (event.data?.note !== undefined) {
            setNote(event.data.note);
            setLastUpdated(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
          }
        };
      }
    } catch {
      // ignore
    }

    // 3. Storage event listener
    const handleStorage = (e: StorageEvent) => {
      if (e.key === `zebra_consultation_notes_${consultationId}` && e.newValue !== null) {
        setNote(e.newValue);
        setLastUpdated(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      }
    };
    window.addEventListener("storage", handleStorage);

    // 4. Supabase Realtime channel listener (cross-device sync)
    const supabase = getSupabase();
    let channel: any = null;
    if (supabase) {
      channel = supabase.channel(`consultation-${consultationId}`);
      channel
        .on(
          "broadcast",
          { event: "note-updated" },
          (payload: { payload: { note: string } }) => {
            if (payload?.payload?.note !== undefined) {
              setNote(payload.payload.note);
              setLastUpdated(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
            }
          }
        )
        .subscribe();
    }

    return () => {
      window.removeEventListener("storage", handleStorage);
      if (bc) bc.close();
      if (channel && supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, [consultationId]);

  return (
    <section className="rounded-[20px] border border-slate-200 bg-white p-5 text-slate-900 space-y-4" aria-live="polite">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="flex items-center gap-2 text-base font-semibold">
          <FileText size={18} className="text-[#2856eb]" />Doctor’s notes
        </h4>
        {lastUpdated && (
          <span className="flex items-center gap-1.5 text-xs text-slate-600">
            <CheckCircle2 size={14} className="text-emerald-600" />Updated at {lastUpdated}
          </span>
        )}
      </header>
      {note ? (
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800 bg-[#f5f8fe] p-4 rounded-xl">{note}</p>
      ) : (
        <p className="text-sm text-slate-600">When your doctor shares a note during this call, it will appear here.</p>
      )}
    </section>
  );
}
