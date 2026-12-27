import { PatientAvatar, ClinicalSearch, ClinicalHeader, ClinicalEmpty } from "./ClinicalUI";
import { useState } from "react";
import { useNavigate } from "react-router";
import {
  Users, ArrowUpRight, Video, Grid2X2, Rows3, MessageSquare,
} from "lucide-react";
import { usePatientRoster } from "./usePatientRoster";
import LinkPatientDialog from "./LinkPatientDialog";

export default function DoctorPatientsDirectory() {
  const navigate = useNavigate();
  const { patients, loading, error, reload } = usePatientRoster();
  const [sortBy, setSortBy] = useState<"recent" | "name">("recent");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const query = search.trim().toLowerCase();
  const filteredPatients = patients.filter(patient =>
    [patient.name, patient.condition, patient.patientId, ...patient.riskFlags].join(" ").toLowerCase().includes(query)
  );
  if (sortBy === "name") filteredPatients.sort((a,b) => a.name.localeCompare(b.name));

  return (
    <div className="clinic-page">
      <ClinicalHeader title="Patients" subtitle={loading ? "Loading your directory…" : error ? "Patient directory" : `${patients.length} linked patient${patients.length === 1 ? "" : "s"}`}>
        <LinkPatientDialog onLinked={reload} />
      </ClinicalHeader>
      <div className="clinic-controls mb-5">
        <ClinicalSearch value={search} onChange={setSearch} placeholder="Search by name, condition or ID" />
        <select value={sortBy} aria-label="Sort patients" onChange={e => setSortBy(e.target.value as typeof sortBy)} className="clinic-select">
          <option value="recent">Recently linked</option>
          <option value="name">Name A–Z</option>
        </select>
        <div className="clinic-segments">
          <button title="Grid View" aria-pressed={viewMode === "grid"} onClick={() => setViewMode("grid")}><Grid2X2 size={17} /></button>
          <button title="List View" aria-pressed={viewMode === "list"} onClick={() => setViewMode("list")}><Rows3 size={17} /></button>
        </div>
      </div>
      {loading ? (
        <div className="clinic-directory" role="status" aria-label="Loading patients">
          {[1,2,3].map(i => (
            <div key={i} className="clinic-panel space-y-4 p-6 motion-safe:animate-pulse">
              <div className="size-12 rounded-full bg-slate-100" />
              <div className="h-4 w-2/3 rounded bg-slate-100" />
              <div className="h-3 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : error ? (
        <section className="clinic-panel" role="alert">
          <ClinicalEmpty title="Couldn’t load your patients" icon={Users}>
            <p>{error}</p><button className="clinic-button" onClick={reload}>Retry</button>
          </ClinicalEmpty>
        </section>
      ) : !filteredPatients.length ? (
        <section className="clinic-panel">
          <ClinicalEmpty title={query ? "No matching patients" : "Start your directory"} icon={Users}>
            <p>{query ? "Check the spelling or try a shorter search." : "Link a patient to see their chart, past visits and care notes here."}</p>
            {query ? <button className="clinic-button" onClick={() => setSearch("")}>Clear search</button> : <LinkPatientDialog onLinked={reload} />}
          </ClinicalEmpty>
        </section>
      ) : (
        <div key={viewMode} className={`clinic-directory clinic-pop ${viewMode === "list" ? "clinic-directory-list" : ""}`}>
          {filteredPatients.map(patient => (
            <article key={patient.patientId} className="clinic-panel">
              <div className="flex min-w-0 items-center gap-3">
                <PatientAvatar name={patient.name} />
                <div className="min-w-0">
                  <h2 className="truncate">{patient.name}</h2>
                  <p className="truncate">{patient.condition || "Linked patient"}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 justify-between">
                <p>Last visit · {patient.lastVisitLabel || "—"}</p>
                <span data-status={patient.vitals.status} className="clinic-status">{patient.vitals.status}</span>
              </div>
              <div className="flex items-center gap-2">
                <button className="clinic-link mr-auto" onClick={() => navigate(`/doctor/patient/${patient.patientId}`)}>View chart <ArrowUpRight size={16} /></button>
                <button className="clinic-button" onClick={() => navigate(`/doctor/messages?patientId=${patient.patientId}`)} title={`Message ${patient.name}`}><MessageSquare size={17} /></button>
                <button className="clinic-button" onClick={() => navigate("/doctor/teleconsult")} title="Open teleconsultation queue"><Video size={17} /></button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
