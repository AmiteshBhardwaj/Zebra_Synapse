import { useState, useMemo, useEffect } from "react";
import { Link, useLocation } from "react-router";
import {
  ArrowRight, ArrowUpRight, CalendarDays,
  FileText, FileUp, Pill, Upload, UserRound, Search,
} from "lucide-react";
import AnatomyMap from "./AnatomyMap";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { getLabReportFileError } from "../../../lib/security";
import { portalPrimaryButtonClass, portalSecondaryButtonClass, StatusPill } from "./PortalTheme";
import { useAuth } from "../../../auth/AuthContext";
import { type Profile } from "../../../auth/types";
import { getSupabase } from "../../../lib/supabase";
import {
  type LabPanelRow,
  formatLabDate,
} from "../../../lib/labPanels";
import {
  getMetricAssessments,
} from "../../../lib/labInsights";
import {
  fetchPatientPrescriptions,
  subscribePrescriptions,
  formatPrescriptionDate,
  prescriptionHeading,
  type PrescriptionRow,
} from "../../../lib/prescriptions";
import { calculateBmi } from "../../../lib/careRelationships";
import { doctorOptions } from "../../pages/patient/Appointments";
import { Button } from "../ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "../ui/select";
import { toast } from "sonner";

// Organ system IDs
export type OrganSystemId = "heart" | "blood" | "lungs" | "stomach" | "kidneys" | "brain";

interface OrganMeta {
  id: OrganSystemId;
  name: string;
  subtitle: string;
  biomarkerKeys: string[];
}

const ORGAN_SYSTEMS: Record<OrganSystemId, OrganMeta> = {
  heart: {
    id: "heart",
    name: "Heart",
    subtitle: "Cardiovascular System",
    biomarkerKeys: [
      "Total Cholesterol",
      "LDL Cholesterol",
      "HDL Cholesterol",
      "Triglycerides",
      "hs-CRP",
      "Troponin",
      "Homocysteine",
    ],
  },
  blood: {
    id: "blood",
    name: "Blood Cells",
    subtitle: "Hematology & Immune",
    biomarkerKeys: [
      "Hemoglobin",
      "WBC",
      "White Blood Cells",
      "Platelets",
      "RBC",
      "Lymphocytes",
      "Neutrophils",
      "Ferritin",
    ],
  },
  lungs: {
    id: "lungs",
    name: "Lungs",
    subtitle: "Respiratory System",
    biomarkerKeys: [
      "Eosinophils",
      "IgE",
      "Lymphocytes",
      "Monocytes",
      "hs-CRP",
      "Oxygen Saturation",
    ],
  },
  stomach: {
    id: "stomach",
    name: "Stomach",
    subtitle: "Digestive & Metabolic",
    biomarkerKeys: [
      "Fasting Glucose",
      "Glucose",
      "Hemoglobin A1c",
      "ALT",
      "AST",
      "Bilirubin",
      "Alkaline Phosphatase",
      "Albumin",
    ],
  },
  kidneys: {
    id: "kidneys",
    name: "Kidneys",
    subtitle: "Renal & Electrolytes",
    biomarkerKeys: [
      "Creatinine",
      "eGFR",
      "Blood Urea Nitrogen",
      "Urea",
      "Uric Acid",
      "Sodium",
      "Potassium",
    ],
  },
  brain: {
    id: "brain",
    name: "Brain",
    subtitle: "Neuro & Endocrine",
    biomarkerKeys: [
      "Vitamin B12",
      "Vitamin Folate",
      "TSH",
      "Thyroxine (T4)",
      "Free T3",
      "Calcium",
    ],
  },
};

// Resilient Doctor Avatar with Fallback Initials
function DoctorAvatar({
  src,
  name,
  initials,
}: {
  src?: string;
  name: string;
  initials?: string;
}) {
  const [imageError, setImageError] = useState(false);
  const derivedInitials =
    initials ||
    name
      .replace(/^(Dr\.|Prof\.|Mr\.|Mrs\.|Ms\.)\s*/i, "")
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() ||
    "DR";

  return (
    <div className="h-8.5 w-8.5 rounded-xl overflow-hidden ring-1 ring-slate-200 shrink-0 bg-gradient-to-br from-sky-100 to-blue-200 flex items-center justify-center text-sky-800 font-bold text-[10px] shadow-inner">
      {!imageError && src ? (
        <img
          src={src}
          alt={name}
          onError={() => setImageError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{derivedInitials}</span>
      )}
    </div>
  );
}

// Helper to parse realistic prescription details
function parsePrescriptionItem(rx: PrescriptionRow) {
  const lines = rx.details.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const firstLine = lines[0] || "Medication";

  // Match dosage pattern e.g. 500mg, 20 mg, 20mcg, 150ml, 2000 IU, 1 tablet
  const dosageMatch =
    firstLine.match(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|ml|g|IU|tablets?|capsules?|pills?)\b/i) ||
    (lines[1] && lines[1].match(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|ml|g|IU|tablets?|capsules?|pills?)\b/i));
  const dosage = dosageMatch ? dosageMatch[0] : "See instructions";

  let name = firstLine;
  if (dosageMatch && name.includes(dosageMatch[0])) {
    name = name.replace(dosageMatch[0], "").replace(/[-–—:,]+/g, " ").trim();
  }
  if (!name) name = prescriptionHeading(rx.details);

  const schedule =
    lines.length > 1
      ? lines[1]
      : firstLine.includes(" - ")
      ? firstLine.split(" - ")[1]
      : "See prescription";

  return {
    id: rx.id,
    name: name.length > 28 ? `${name.slice(0, 26)}…` : name,
    dosage,
    schedule,
    prescriber: rx.prescriber?.full_name || "Attending Physician",
    date: formatPrescriptionDate(rx.created_at),
  };
}


interface Patient3DHealthDashboardProps {
  profile: Profile | null;
  uploads: Array<{ id: string; original_filename: string; created_at: string }>;
  panels: LabPanelRow[];
  activePanel: LabPanelRow | null;
  selectedReportId: string;
  onSelectReportId: (id: string) => void;
  onUploadReport: (file: File) => Promise<{ extracted?: boolean; message?: string }>;
  onRefreshPanels: () => Promise<void>;
}

export function Patient3DHealthDashboard({
  profile,
  uploads,
  panels,
  activePanel,
  selectedReportId,
  onSelectReportId,
  onUploadReport,
  onRefreshPanels,
}: Patient3DHealthDashboardProps) {
  const { user } = useAuth();
  const location = useLocation();
  const [selectedOrgan, setSelectedOrgan] = useState<OrganSystemId>("heart");
  const [searchQuery, setSearchQuery] = useState("");
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(location.hash === "#upload");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [currentDateTime, setCurrentDateTime] = useState("");

  // Real connected doctor, active prescriptions, and live profile from Supabase
  const [assignedDoctor, setAssignedDoctor] = useState<{
    id: string;
    name: string;
    specialty?: string;
    licenseNumber?: string;
    lastVisit?: string;
  } | null>(null);
  const [activePrescriptions, setActivePrescriptions] = useState<PrescriptionRow[]>([]);
  const [prescriptionsLoading, setPrescriptionsLoading] = useState(true);
  const [dbProfile, setDbProfile] = useState<Profile | null>(null);

  // Fetch real patient clinical records from Supabase / cache
  useEffect(() => {
    let isMounted = true;
    const loadClinicalData = async () => {
      const sb = getSupabase();
      const uid = user?.id || profile?.id;

      try {
        if (sb && uid) {
          // 1. Fetch live profile details directly from Supabase DB to ensure synchronized state
          const { data: profileData } = await sb
            .from("profiles")
            .select("id, role, full_name, license_number, height_cm, weight_kg, age, gender, blood_type, dietary_preference, food_allergies, dietary_conditions, dietary_notes")
            .eq("id", uid)
            .maybeSingle();

          if (isMounted && profileData) {
            setDbProfile(profileData as Profile);
          }

          // 2. Fetch linked doctor from care_relationships
          const { data: careData } = await sb
            .from("care_relationships")
            .select(`
              doctor_id,
              primary_condition,
              last_visit,
              doctor:profiles!care_relationships_doctor_id_fkey ( id, full_name, license_number )
            `)
            .eq("patient_id", uid)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (isMounted && careData) {
            const doc = careData.doctor as any;
            if (doc?.full_name) {
              setAssignedDoctor({
                id: careData.doctor_id,
                name: doc.full_name,
                specialty: careData.primary_condition || "Attending Physician",
                licenseNumber: doc.license_number,
                lastVisit: careData.last_visit,
              });
            }
          }
        }

        // 3. Fetch patient prescriptions (Supabase or cached/default fallback)
        const allRx = await fetchPatientPrescriptions(sb, uid);
        if (isMounted && allRx) {
          const activeOnly = allRx.filter((r) => r.status === "active");
          setActivePrescriptions(activeOnly);
        }
      } catch (err) {
        console.error("[Dashboard] Error fetching patient clinical records:", err);
      } finally {
        if (isMounted) setPrescriptionsLoading(false);
      }
    };

    void loadClinicalData();
    return () => {
      isMounted = false;
    };
  }, [user?.id, profile?.id]);

  // Real-time prescription sync listener
  useEffect(() => {
    const sb = getSupabase();
    const uid = user?.id || profile?.id;
    if (!uid) return;
    const unsub = subscribePrescriptions(sb, uid, async () => {
      const allRx = await fetchPatientPrescriptions(sb, uid);
      if (allRx) {
        setActivePrescriptions(allRx.filter((r) => r.status === "active"));
      }
    });
    return () => {
      unsub();
    };
  }, [user?.id, profile?.id]);

  // Real consulting doctors list
  const consultingDoctorsList = useMemo(() => {
    const list: Array<{
      id: string;
      name: string;
      specialty: string;
      hospital: string;
      avatar?: string;
      initials: string;
      isAssigned?: boolean;
    }> = [];

    if (assignedDoctor) {
      list.push({
        id: assignedDoctor.id,
        name: assignedDoctor.name,
        specialty: assignedDoctor.specialty || "Attending Physician",
        hospital: "Assigned Care Team",
        initials: assignedDoctor.name.replace(/^(Dr\.|Prof\.)\s*/i, "").slice(0, 2).toUpperCase() || "MD",
        isAssigned: true,
      });
    }

    // Add specialists from system directory
    doctorOptions.forEach((opt) => {
      if (!assignedDoctor || !opt.doctor.toLowerCase().includes(assignedDoctor.name.toLowerCase())) {
        list.push({
          id: opt.value,
          name: opt.doctor,
          specialty: opt.specialty,
          hospital: opt.hospital || "Synapse Medical Network",
          avatar: opt.avatar,
          initials: opt.initials || "DR",
          isAssigned: false,
        });
      }
    });

    return list.slice(0, 3);
  }, [assignedDoctor]);

  // Live time ticker
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const formatted = now.toLocaleDateString("en-US", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }) + " · " + now.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
      setCurrentDateTime(formatted);
    };
    updateTime();
    const interval = setInterval(updateTime, 30000);
    return () => clearInterval(interval);
  }, []);

  // Available reports list for dropdown
  const availableReports = useMemo(() => {
    const list: Array<{ id: string; name: string; date: string }> = [];
    if (uploads.length > 0) {
      uploads.forEach((u) => {
        list.push({
          id: u.id,
          name: u.original_filename,
          date: new Date(u.created_at).toLocaleDateString(),
        });
      });
    } else if (panels.length > 0) {
      panels.forEach((p) => {
        list.push({
          id: p.id,
          name: `Structured Lab Panel`,
          date: formatLabDate(p.recorded_at),
        });
      });
    }
    return list;
  }, [uploads, panels]);

  // Extract all metric assessments from active panel
  const allMetrics = useMemo(() => {
    if (!activePanel) return [];
    return getMetricAssessments(activePanel).filter((m) => m.status !== "missing");
  }, [activePanel]);

  // Current organ's relevant biomarkers
  const currentOrganMeta = ORGAN_SYSTEMS[selectedOrgan];
  const organBiomarkers = useMemo(() => {
    if (allMetrics.length === 0) {
      return [];
    }
    const matched = allMetrics.filter((m) => {
      return currentOrganMeta.biomarkerKeys.some(
        (key) => key.toLowerCase() === m.label.toLowerCase() || key.toLowerCase() === m.key.toLowerCase()
      );
    });

    return matched;
  }, [allMetrics, selectedOrgan, currentOrganMeta]);

  // Real Patient Demographic stats (Derived from live Supabase DB profile, props, or local state)
  const patientStats = useMemo(() => {
    let savedProfile: any = {};
    const uid = user?.id || profile?.id;
    if (uid) {
      try {
        const raw = localStorage.getItem(`zebra_profile_${uid}`);
        if (raw) savedProfile = JSON.parse(raw);
      } catch (e) {}
    }

    const currentProfile = dbProfile || profile || savedProfile;

    const emailName = user?.email ? user.email.split("@")[0] : null;
    const fullName = currentProfile?.full_name || savedProfile.full_name || emailName || "Patient";

    const bloodType =
      currentProfile?.blood_type ||
      (currentProfile as any)?.blood_group ||
      (currentProfile as any)?.bloodType ||
      savedProfile.blood_type ||
      savedProfile.bloodType ||
      "--";

    const gender =
      currentProfile?.gender ||
      savedProfile.gender ||
      "--";

    const rawAge = currentProfile?.age ?? savedProfile.age ?? null;
    const age = rawAge ? `${rawAge} yrs` : "--";

    const rawHeight = currentProfile?.height_cm ?? savedProfile.height_cm ?? null;
    const height = rawHeight ? `${rawHeight} cm` : "--";

    const rawWeight = currentProfile?.weight_kg ?? savedProfile.weight_kg ?? null;
    const weight = rawWeight ? `${rawWeight} kg` : "--";

    const bmiVal = (rawHeight && rawWeight) ? calculateBmi(Number(rawHeight), Number(rawWeight)) : null;
    const bmi = bmiVal ? `${bmiVal}` : "--";

    return { fullName, bloodType, gender, age, height, weight, bmi };
  }, [profile, dbProfile, user]);

  // Upload handler
  const handleUploadSubmit = async () => {
    if (!selectedFile) return;
    setIsUploading(true);
    try {
      const res = await onUploadReport(selectedFile);
      await onRefreshPanels();
      toast.success(res.message || "Lab report uploaded.");
      setIsUploadModalOpen(false);
      setSelectedFile(null);
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload lab report.");
    } finally {
      setIsUploading(false);
    }
  };

  // Historical Trendline Data computed dynamically per organ & patient lab panels
  const organTrendData = useMemo(() => {
    // Sort chronologically ascending (earliest to latest)
    const sorted = [...panels].sort((a, b) => {
      const aTime = new Date(`${a.recorded_at}T00:00:00`).getTime();
      const bTime = new Date(`${b.recorded_at}T00:00:00`).getTime();
      if (aTime !== bTime) return aTime - bTime;
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    });

    const rawPoints = sorted.map((p, idx) => {
      const pMetrics = getMetricAssessments(p).filter((m) => m.status !== "missing");
      const matched = pMetrics.filter((m) =>
        currentOrganMeta.biomarkerKeys.some(
          (key) => key.toLowerCase() === m.label.toLowerCase() || key.toLowerCase() === m.key.toLowerCase()
        )
      );

      // A report without values for this system cannot establish a trend for it.
      if (matched.length === 0) return null;
      const borderlineCount = matched.filter((m) => m.status === "borderline").length;
      const abnormalCount = matched.filter((m) => m.status === "high" || m.status === "low").length;
      const score = Math.max(25, Math.min(100, 100 - borderlineCount * 12 - abnormalCount * 28));
      const labelList = matched.map((m) => `${m.label}: ${m.value} ${m.unit} (${m.status})`);
      const dateObj = new Date(`${p.recorded_at}T00:00:00`);
      const formattedDate = !isNaN(dateObj.getTime())
        ? dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
        : p.recorded_at;
      const shortDate = !isNaN(dateObj.getTime())
        ? dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric" })
        : `Panel ${idx + 1}`;

      const status: "optimal" | "borderline" | "attention" =
        abnormalCount > 0 ? "attention" : borderlineCount > 0 ? "borderline" : "optimal";

      return {
        id: p.id,
        index: idx,
        date: formattedDate,
        shortDate,
        score,
        status,
        labelList,
      };
    }).filter((point) => point !== null);

    // Map Coordinates (ViewBox 0 0 500 70)
    const points = rawPoints.map((pt, i) => {
      const x =
        rawPoints.length === 1
          ? 250
          : Math.round(35 + (i / (rawPoints.length - 1)) * 430);
      const y = Math.round(58 - ((pt.score - 20) / 80) * 44);
      return { ...pt, x, y };
    });

    // Generate smooth curve
    let pathString = "";
    if (points.length === 2) {
      const [p0, p1] = points;
      const midX = (p0.x + p1.x) / 2;
      pathString = `M ${p0.x} ${p0.y} C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
    } else if (points.length > 2) {
      pathString = `M ${points[0].x} ${points[0].y}`;
      for (let i = 0; i < points.length - 1; i++) {
        const p0 = i > 0 ? points[i - 1] : points[i];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = i < points.length - 2 ? points[i + 2] : p2;

        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = p2.y - (p3.y - p1.y) / 6;

        pathString += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x} ${p2.y}`;
      }
    }

    const areaString =
      points.length >= 2
        ? `${pathString} L ${points[points.length - 1].x} 70 L ${points[0].x} 70 Z`
        : "";

    return { points, pathString, areaString };
  }, [panels, currentOrganMeta]);

  const chooseFile = (file?: File) => {
    if (!file) return;
    const error = getLabReportFileError(file);
    if (error) {
      setSelectedFile(null);
      toast.error(error);
      return;
    }
    setSelectedFile(file);
  };

  const query = searchQuery.trim().toLowerCase();
  const matchedMetrics = query ? allMetrics.filter((m) => m.label.toLowerCase().includes(query)) : organBiomarkers;
  const matchedDoctors = consultingDoctorsList.filter((d) => !query || (d.name + " " + d.specialty).toLowerCase().includes(query));
  const selectOrgan = (id: OrganSystemId) => {
    setSearchQuery("");
    setSelectedOrgan(id);
  };

  return (
    <div className="pt-page pt-dashboard">
      <header className="pt-heading">
        <div>
          <div className="pt-date"><CalendarDays size={15} /> {currentDateTime}</div>
          <h1>Welcome back, {patientStats.fullName.split(" ")[0]}</h1>
        </div>
        <div className="pt-actions">
          {availableReports.length > 0 && (
            <Select value={selectedReportId === "none" ? "all" : selectedReportId} onValueChange={onSelectReportId}>
              <SelectTrigger aria-label="Choose lab report" className="pt-filter">
                <FileText size={16} />
                <span className="truncate">
                  {availableReports.find((r) => r.id === selectedReportId)?.name || "All lab reports"}
                </span>
              </SelectTrigger>
              <SelectContent className="max-w-[90vw] rounded-xl bg-white">
                <SelectItem value="all">All lab reports</SelectItem>
                {availableReports.map((r) => (
                  <SelectItem key={r.id} value={r.id}>{r.name} ({r.date})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button onClick={() => setIsUploadModalOpen(true)} className={portalPrimaryButtonClass}>
            <Upload /> Upload report
          </Button>
        </div>
      </header>

      <div className="pt-summary">
        <AnatomyMap selected={selectedOrgan} onSelect={selectOrgan} />
        <section className="pt-system" aria-label="Lab results">
          <div className="pt-system-title">
            <div className="pt-organ" key={selectedOrgan} aria-hidden>
              <Organ3DGraphic organId={selectedOrgan} />
            </div>
            <div aria-live="polite">
              <p>{currentOrganMeta.subtitle}</p>
              <h2>{currentOrganMeta.name}</h2>
            </div>
            <Link to="/patient/disease-prediction" className="pt-go" aria-label="View risk assessments" title="View risk assessments"><ArrowUpRight /></Link>
          </div>
          <label className="pt-search">
            <Search size={17} />
            <input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search biomarkers or doctors" placeholder="Search biomarkers or doctors" />
          </label>
          <div key={query ? "results" : selectedOrgan} className="pt-readings">
            {matchedMetrics.length > 0 ? (
              <div className="pt-measures">
                {matchedMetrics.map(m => (
                  <div key={m.key} className="pt-measure">
                    <span>{m.label}</span>
                    <strong>{m.value} <small>{m.unit}</small></strong>
                    <StatusPill status={m.status} />
                  </div>
                ))}
              </div>
            ) : query ? (
              <p className="pt-muted">No matching biomarkers.</p>
            ) : (
              <div className="pt-empty-readings">
                <h3>{availableReports.length ? "No matching results" : "Start with a lab report"}</h3>
                <p>{availableReports.length
                  ? "This report has no readings for the selected system. Choose another body system or report."
                  : "Upload a report to see your results here. Choose a body system to explore the markers it tracks."}</p>
                <div>{currentOrganMeta.biomarkerKeys.slice(0, 3).map(key => <span key={key}>{key}</span>)}</div>
              </div>
            )}
            {query ? (
              <div className="pt-search-doctors">
                <h3>Doctors</h3>
                {matchedDoctors.length === 0 ? <p className="pt-muted">No matching doctors.</p> : matchedDoctors.map(d =>
                  <Link className="pt-line" key={d.id} to={`/patient/appointments?doctor=${encodeURIComponent(d.name)}`}>
                    <DoctorAvatar src={d.avatar} name={d.name} initials={d.initials} />
                    <span>{d.name}<small>{d.specialty}</small></span>
                    <ArrowUpRight size={17} />
                  </Link>
                )}
              </div>
            ) : organTrendData.points.length === 1 ? (
              <div className="pt-baseline">
                <h3>Biomarker history</h3>
                <p className="pt-muted">Add another report to compare results over time.</p>
                <div>
                  <span>{organTrendData.points[0].shortDate}</span>
                  <strong>Stability index · {organTrendData.points[0].score}%</strong>
                </div>
              </div>
            ) : organTrendData.points.length > 1 ? (
              <div className="pt-trend">
                <h3>Biomarker history</h3>
                <p className="pt-muted">Stability index across {organTrendData.points.length} {organTrendData.points.length === 1 ? "report" : "reports"}</p>
                <svg viewBox="0 0 500 70" role="img" aria-label={organTrendData.points.map(pt => pt.date + ", " + pt.score + "%").join(". ")}>
                  <defs>
                    <linearGradient id="pt-trend-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6c99ff" stopOpacity=".35" />
                      <stop offset="100%" stopColor="#6c99ff" stopOpacity=".01" />
                    </linearGradient>
                  </defs>
                  <path fill="url(#pt-trend-fill)" d={organTrendData.areaString} />
                  <path fill="none" stroke="#2856eb" strokeWidth="3" d={organTrendData.pathString} />
                  {organTrendData.points.map(pt =>
                    <circle key={pt.id} cx={pt.x} cy={pt.y} r="5" fill={pt.status === "attention" ? "#d94c62" : pt.status === "borderline" ? "#d79022" : "#2856eb"} stroke="white" strokeWidth="2">
                      <title>{pt.date + " · " + pt.score + "%\n" + pt.labelList.join("\n")}</title>
                    </circle>
                  )}
                </svg>
                <div className="flex justify-between gap-2 text-xs">
                  {organTrendData.points.filter((_, i, a) => i === 0 || i === a.length - 1).map(pt =>
                    <span key={pt.id}>{pt.shortDate} · {pt.score}%</span>
                  )}
                </div>
              </div>
            ) : null}
          </div>
          <div className="pt-links">
            <Link to="/patient/medical-records">Medical records <ArrowRight size={16} /></Link>
            <Link to="/patient/ai-chat">Ask lab assistant <ArrowRight size={16} /></Link>
          </div>
        </section>
      </div>

      <div className="pt-support">
        <section>
          <h2>Health profile <Link to="/patient/settings" aria-label="Edit health profile">Edit <ArrowUpRight size={15} /></Link></h2>
          <div className="pt-line"><UserRound size={17} /><span>{patientStats.fullName}</span></div>
          <dl>
            {[["Blood type", patientStats.bloodType], ["Gender", patientStats.gender], ["Age", patientStats.age],
              ["Height", patientStats.height], ["Weight", patientStats.weight], ["BMI", patientStats.bmi]].map(([key, value]) =>
                <div key={key}><dt>{key}</dt><dd>{value}</dd></div>
              )}
          </dl>
        </section>
        <section>
          <h2>Doctors <Link to="/patient/appointments">View all <ArrowUpRight size={15} /></Link></h2>
          {consultingDoctorsList.map(doc => (
            <Link key={doc.id} to={`/patient/appointments?doctor=${encodeURIComponent(doc.name)}`} className="pt-line" title={`Book with ${doc.name}`}>
              <DoctorAvatar src={doc.avatar} name={doc.name} initials={doc.initials} />
              <span>{doc.name}<small>{doc.isAssigned ? "Your care team" : doc.specialty}</small></span>
              <CalendarDays size={17} />
            </Link>
          ))}
        </section>
        <section>
          <h2>Medication <Link to="/patient/prescription">View all <ArrowUpRight size={15} /></Link></h2>
          {prescriptionsLoading || !activePrescriptions.length
            ? <p className="pt-muted">{prescriptionsLoading ? "Loading prescriptions…" : "No active prescriptions."}</p>
            : activePrescriptions.slice(0, 3).map(rx => {
                const item = parsePrescriptionItem(rx);
                return (
                  <Link key={rx.id} className="pt-line" to="/patient/prescription">
                    <span className="pt-rx-icon"><Pill size={18} /></span>
                    <span>{item.name}<small>{item.dosage} · {item.schedule}</small></span>
                  </Link>
                );
              })
          }
        </section>
      </div>
      <Dialog open={isUploadModalOpen} onOpenChange={(open) => {
        if (isUploading) return;
        setIsUploadModalOpen(open);
        if (!open) setSelectedFile(null);
      }}>
        <DialogContent className="pt-dialog">
          <DialogHeader>
            <DialogTitle>Upload a lab report</DialogTitle>
            <DialogDescription>Choose a file to add its results to your health profile.</DialogDescription>
          </DialogHeader>
          <label className={`pt-drop ${isDragOver ? "is-over" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              if (!isUploading) chooseFile(e.dataTransfer.files[0]);
            }}>
            <input type="file" className="sr-only" disabled={isUploading} accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={(e) => chooseFile(e.target.files?.[0])} />
            <FileUp size={34} />
            <strong>{selectedFile?.name || "Choose a file or drop it here"}</strong>
            <span>PDF, PNG, JPG or WebP · Up to 10 MB</span>
          </label>
          <div className="flex justify-end gap-3">
            <Button disabled={isUploading} variant="outline" className={portalSecondaryButtonClass} onClick={() => { setIsUploadModalOpen(false); setSelectedFile(null); }}>Cancel</Button>
            <Button disabled={!selectedFile || isUploading} className={portalPrimaryButtonClass} onClick={handleUploadSubmit}>
              {isUploading ? "Uploading…" : "Upload report"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Organ3DGraphic({ organId }: { organId: OrganSystemId }) {


  switch (organId) {
    case "heart":
      return (
        <svg viewBox="0 0 160 160" className="w-full h-full drop-shadow-md">
          <defs>
            <radialGradient id="heart3D" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#ff5e62" />
              <stop offset="50%" stopColor="#e52d27" />
              <stop offset="85%" stopColor="#b31217" />
              <stop offset="100%" stopColor="#63060a" />
            </radialGradient>
            <linearGradient id="aorta3D" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="60%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#0369a1" />
            </linearGradient>
            <linearGradient id="artery3D" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f87171" />
              <stop offset="100%" stopColor="#dc2626" />
            </linearGradient>
          </defs>

          {/* Vena Cava & Aortic Arches */}
          <path d="M65 30 C65 15 85 10 95 25 L95 55 L75 55 Z" fill="url(#aorta3D)" />
          <path d="M85 30 C95 10 120 15 120 40 L110 60 L90 55 Z" fill="url(#artery3D)" />

          {/* Superior Aorta branches */}
          <rect x="75" y="10" width="8" height="15" rx="3" fill="#0284c7" />
          <rect x="92" y="8" width="7" height="18" rx="3" fill="#dc2626" />
          <rect x="103" y="12" width="7" height="16" rx="3" fill="#dc2626" />

          {/* Main Cardiac Muscular Body */}
          <path
            d="M50 65 C40 85 45 115 80 148 C115 115 135 85 120 60 C110 45 85 50 80 65 C75 50 58 45 50 65 Z"
            fill="url(#heart3D)"
          />

          {/* Coronary Vessels */}
          <path
            d="M75 65 Q85 90 75 110 Q70 125 78 140"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M80 80 Q95 100 100 120"
            fill="none"
            stroke="#fecaca"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.75"
          />

          {/* Specular 3D Highlight */}
          <ellipse cx="65" cy="75" rx="10" ry="16" fill="#ffffff" opacity="0.25" transform="rotate(-20 65 75)" />
        </svg>
      );

    case "blood":
      return (
        <svg viewBox="0 0 160 160" className="w-full h-full drop-shadow-md">
          <defs>
            <radialGradient id="rbc3D" cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#93c5fd" />
              <stop offset="40%" stopColor="#3b82f6" />
              <stop offset="85%" stopColor="#1d4ed8" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </radialGradient>
          </defs>

          {/* Background Erythrocyte */}
          <ellipse cx="115" cy="55" rx="26" ry="18" fill="url(#rbc3D)" transform="rotate(-25 115 55)" opacity="0.85" />
          <ellipse cx="115" cy="55" rx="12" ry="7" fill="#1e3a8a" transform="rotate(-25 115 55)" opacity="0.6" />

          {/* Main Foreground Erythrocyte (Red Blood Cell) */}
          <ellipse cx="68" cy="95" rx="38" ry="26" fill="url(#rbc3D)" transform="rotate(-15 68 95)" />
          <ellipse cx="68" cy="95" rx="18" ry="11" fill="#1e3a8a" transform="rotate(-15 68 95)" opacity="0.5" />
          <ellipse cx="60" cy="88" rx="8" ry="4" fill="#ffffff" opacity="0.3" transform="rotate(-15 60 88)" />

          {/* Platelet / Small cell */}
          <ellipse cx="120" cy="115" rx="14" ry="10" fill="url(#rbc3D)" transform="rotate(30 120 115)" />
        </svg>
      );

    case "lungs":
      return (
        <svg viewBox="0 0 160 160" className="w-full h-full drop-shadow-md">
          <defs>
            <radialGradient id="lung3D" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#bae6fd" />
              <stop offset="50%" stopColor="#38bdf8" />
              <stop offset="90%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#075985" />
            </radialGradient>
          </defs>

          {/* Trachea */}
          <path d="M74 25 L86 25 L86 55 L98 70 L90 75 L80 62 L70 75 L62 70 L74 55 Z" fill="#94a3b8" />
          <line x1="75" y1="32" x2="85" y2="32" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="75" y1="40" x2="85" y2="40" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="75" y1="48" x2="85" y2="48" stroke="#ffffff" strokeWidth="1.5" />

          {/* Left Lung Lobe */}
          <path
            d="M68 62 C50 65 35 85 35 110 C35 135 55 145 72 140 C75 130 75 85 68 62 Z"
            fill="url(#lung3D)"
          />

          {/* Right Lung Lobe */}
          <path
            d="M92 62 C110 65 125 85 125 110 C125 135 105 145 88 140 C85 130 85 85 92 62 Z"
            fill="url(#lung3D)"
          />

          {/* Highlight */}
          <ellipse cx="50" cy="95" rx="8" ry="16" fill="#ffffff" opacity="0.25" />
          <ellipse cx="110" cy="95" rx="8" ry="16" fill="#ffffff" opacity="0.25" />
        </svg>
      );

    case "stomach":
      return (
        <svg viewBox="0 0 160 160" className="w-full h-full drop-shadow-md">
          <defs>
            <radialGradient id="stomach3D" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#fed7aa" />
              <stop offset="50%" stopColor="#f97316" />
              <stop offset="90%" stopColor="#c2410c" />
              <stop offset="100%" stopColor="#7c2d12" />
            </radialGradient>
          </defs>

          {/* Esophagus tube */}
          <path d="M60 25 C65 40 70 50 75 60 L88 56 C82 45 75 35 72 25 Z" fill="#cbd5e1" />

          {/* Gastric Body & Fundus J-Shape */}
          <path
            d="M75 58 C60 55 45 70 45 95 C45 130 85 145 110 135 C130 125 125 95 105 95 C88 95 85 115 68 112 C60 108 60 85 88 72 Z"
            fill="url(#stomach3D)"
          />

          {/* Duodenum tail */}
          <path d="M105 95 C118 95 125 85 128 75 L120 72 C116 80 112 85 105 87 Z" fill="#cbd5e1" />

          {/* 3D Specular Highlight */}
          <ellipse cx="60" cy="95" rx="6" ry="15" fill="#ffffff" opacity="0.25" transform="rotate(-15 60 95)" />
        </svg>
      );

    case "kidneys":
      return (
        <svg viewBox="0 0 160 160" className="w-full h-full drop-shadow-md">
          <defs>
            <radialGradient id="kidney3D" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#c4b5fd" />
              <stop offset="50%" stopColor="#8b5cf6" />
              <stop offset="90%" stopColor="#6d28d9" />
              <stop offset="100%" stopColor="#4c1d95" />
            </radialGradient>
          </defs>
          {/* Left Kidney */}
          <path
            d="M50 50 C32 65 32 105 52 120 C68 132 80 115 72 95 C65 80 70 65 50 50 Z"
            fill="url(#kidney3D)"
          />
          {/* Right Kidney */}
          <path
            d="M110 50 C128 65 128 105 108 120 C92 132 80 115 88 95 C95 80 90 65 110 50 Z"
            fill="url(#kidney3D)"
          />
        </svg>
      );

    case "brain":
      return (
        <svg viewBox="0 0 160 160" className="w-full h-full drop-shadow-md">
          <defs>
            <radialGradient id="brain3D" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#a5f3fc" />
              <stop offset="50%" stopColor="#06b6d4" />
              <stop offset="90%" stopColor="#0e7490" />
              <stop offset="100%" stopColor="#164e63" />
            </radialGradient>
          </defs>
          <path
            d="M80 40 C55 40 45 60 45 85 C45 110 65 125 80 125 C95 125 115 110 115 85 C115 60 105 40 80 40 Z"
            fill="url(#brain3D)"
          />
        </svg>
      );
  }
}


