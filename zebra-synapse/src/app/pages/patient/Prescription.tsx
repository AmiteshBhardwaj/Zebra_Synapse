import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../../../auth/AuthContext";
import { getSupabase } from "../../../lib/supabase";
import {
  PRESCRIPTIONS_SELECT,
  fetchPatientPrescriptions,
  formatPrescriptionDate,
  prescriptionHeading,
  prescriptionInstructions,
  subscribePrescriptions,
  type PrescriptionRow,
} from "../../../lib/prescriptions";
import { Card, CardContent } from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Pill, Calendar, CheckCircle } from "lucide-react";
import { toast } from "sonner";
import {
  PatientPortalPage,
  EmptyStateCard,
  portalInsetClass,
  portalPanelClass,
  portalSecondaryButtonClass,
} from "../../components/patient/PortalTheme";

export default function Prescription() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [list, setList] = useState<PrescriptionRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const sb = getSupabase();
    const uid = user?.id;
    setLoading(true);
    try {
      const data = await fetchPatientPrescriptions(sb, uid);
      setList(data || []);
    } catch (err) {
      console.error("[Prescription page] Error loading prescriptions:", err);
      setList([]);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  // Real-time bidirectional synchronization with doctor portal
  useEffect(() => {
    const sb = getSupabase();
    const uid = user?.id;
    if (!uid) return;
    const unsub = subscribePrescriptions(sb, uid, () => {
      void load();
    });
    return () => {
      unsub();
    };
  }, [user?.id, load]);

  const active = list.filter((r) => r.status === "active");
  const completed = list.filter((r) => r.status === "completed");

  const prescriberLabel = (rx: PrescriptionRow) =>
    rx.prescriber?.full_name?.trim() || "Your doctor";

  const handleRequestRefill = async (rx: PrescriptionRow) => {
    const heading = prescriptionHeading(rx.details);
    const sb = getSupabase();
    if (sb && user?.id) {
      try {
        const prescriberId =
          rx.prescribed_by && !rx.prescribed_by.startsWith("dr-")
            ? rx.prescribed_by
            : user.id;
        await sb.from("doctor_patient_messages").insert({
          doctor_id: prescriberId,
          patient_id: user.id,
          doctor_name: prescriberLabel(rx),
          patient_name: (user as any)?.user_metadata?.full_name || "Patient",
          sender_id: user.id,
          sender_role: "patient",
          content: `Refill Request: Patient requested a prescription refill for ${heading}.`,
        });
      } catch (e) {
        console.warn("[Prescription] Could not persist refill message:", e);
      }
    }
    toast.success(`Refill request submitted for ${heading}`);
  };

  const handleContactDoctor = (rx: PrescriptionRow) => {
    toast(`Connecting to ${prescriberLabel(rx)}...`);
    navigate("/patient/teleconsult");
  };

  return (
    <PatientPortalPage>
      <header className="pt-heading">
        <div>
          <h1>Prescriptions</h1>
          <p>Review your medications and request refills from your doctor.</p>
        </div>
        {!loading && <span className="pt-stat">{active.length} active</span>}
      </header>

      {loading ? (
        <p className="pt-loading">Loading prescriptions…</p>
      ) : null}

      <div className="pt-prescriptions">
        <div>
          <h2 className="text-base font-bold text-slate-900 mb-3">Active Prescriptions</h2>
          {!loading && active.length === 0 ? (
            <EmptyStateCard icon={Pill} title="No active medications" description="Your doctor’s prescriptions will appear here." />
          ) : null}
          <div className="pt-rx-list">
            {active.map((rx) => {
              const instructions = prescriptionInstructions(rx.details);
              return (
                <Card key={rx.id} className={portalPanelClass}>
                  <CardContent className="p-5 sm:p-6">
                    <div className="flex flex-wrap gap-3 items-start justify-between mb-3">
                      <div className="flex items-start gap-4 min-w-0">
                        <div className="w-12 h-12 bg-blue-500/15 text-primary rounded-2xl flex items-center justify-center shrink-0 shadow-sm">
                          <Pill className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base sm:text-lg font-bold text-slate-900">{prescriptionHeading(rx.details)}</h3>
                          <p className="text-xs text-slate-500 font-medium mt-0.5">Prescribed by {prescriberLabel(rx)}</p>
                        </div>
                      </div>
                      <Badge className="border-blue-200 bg-blue-50 text-primary font-bold text-xs shrink-0">
                        Active
                      </Badge>
                    </div>

                    {instructions ? (
                      <p className="text-xs text-slate-600 bg-slate-50/80 rounded-xl p-3 border border-slate-100 font-medium mb-3 whitespace-pre-wrap leading-relaxed">
                        {instructions}
                      </p>
                    ) : null}

                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-4">
                      <Calendar className="w-4 h-4 shrink-0 text-primary" />
                      <span>Prescribed: {formatPrescriptionDate(rx.created_at)}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                      <Button
                        size="sm"
                        className="bg-primary hover:bg-blue-700 text-white font-bold text-xs rounded-2xl px-4 h-9 shadow-sm"
                        onClick={() => handleRequestRefill(rx)}
                      >
                        Request Refill
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className={`rounded-2xl text-xs h-9 px-4 ${portalSecondaryButtonClass}`}
                        onClick={() => handleContactDoctor(rx)}
                      >
                        Contact Doctor
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        {completed.length > 0 ? (
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-3">Past Prescriptions</h2>
            <div className="pt-rx-list">
              {completed.map((rx) => {
                const instructions = prescriptionInstructions(rx.details);
                return (
                  <Card key={rx.id} className={portalPanelClass}>
                    <CardContent className="p-5 sm:p-6">
                      <div className="flex flex-wrap gap-3 items-start justify-between">
                        <div className="flex items-start gap-4 min-w-0">
                          <div className="w-12 h-12 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-center shrink-0 text-slate-500">
                            <Pill className="w-6 h-6" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-base font-bold text-slate-900">{prescriptionHeading(rx.details)}</h3>
                            <p className="text-xs text-slate-500 mt-0.5">Prescribed by {prescriberLabel(rx)}</p>
                          </div>
                        </div>
                        <Badge className="border-slate-200 bg-slate-100 text-slate-600 font-bold text-xs shrink-0">
                          Completed
                        </Badge>
                      </div>

                      {instructions ? (
                        <p className="text-xs text-slate-500 bg-slate-50/60 rounded-xl p-3 border border-slate-100 font-medium mt-3 whitespace-pre-wrap leading-relaxed">
                          {instructions}
                        </p>
                      ) : null}

                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-3">
                        <Calendar className="w-4 h-4 shrink-0 text-slate-500" />
                        <span>
                          Prescribed: {formatPrescriptionDate(rx.created_at)}
                          {rx.completed_at ? ` • Completed: ${formatPrescriptionDate(rx.completed_at)}` : ""}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </PatientPortalPage>
  );
}
