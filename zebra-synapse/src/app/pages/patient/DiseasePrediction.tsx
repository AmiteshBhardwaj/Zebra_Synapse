import { Info, ShieldAlert, TrendingUp, AlertTriangle } from "lucide-react";
import { useMemo } from "react";
import { usePatientLabReports } from "../../../hooks/usePatientLabReports";
import { usePatientLabPanels } from "../../../hooks/usePatientLabPanels";
import { useActiveReport } from "../../../hooks/useActiveReport";
import {
  getDiseasePredictions,
  getOverallStatus,
} from "../../../lib/labInsights";
import { formatLabDate } from "../../../lib/labPanels";
import LabReportsRequiredPlaceholder from "../../components/patient/LabReportsRequiredPlaceholder";
import ReportScopeSelector from "../../components/patient/ReportScopeSelector";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";

export default function DiseasePrediction() {
  const { hasLabReports, uploads, loading } = usePatientLabReports();
  const { panels, loading: panelsLoading, hasPanels } = usePatientLabPanels();
  const {
    activePanel,
    biomarkerTrends,
    multiPanelMeta,
    isAllReports,
    selectedReportId,
    setSelectedReportId,
  } = useActiveReport(panels);

  const predictions = useMemo(
    () => (activePanel ? getDiseasePredictions(activePanel, biomarkerTrends) : []),
    [activePanel, biomarkerTrends],
  );
  const overall = useMemo(
    () => (activePanel ? getOverallStatus(activePanel, multiPanelMeta) : null),
    [activePanel, multiPanelMeta],
  );

  if (loading || panelsLoading) {
    return (
      <div className="pt-loading">
        <p className="text-sm text-slate-600">Loading predictive models...</p>
      </div>
    );
  }

  if (!hasLabReports) {
    return (
      <LabReportsRequiredPlaceholder
        title="Disease Prediction"
        description="Risk assessments based on your lab-derived data"
      />
    );
  }

  return (
    <div className="pt-page pt-insights">
      <header className="pt-heading">
        <div>
          <h1>Disease Prediction</h1>
          <p>{isAllReports ? `Rule-based risk assessments from ${panels.length} lab report${panels.length === 1 ? "" : "s"}.` : `Rule-based risk assessments for ${activePanel ? formatLabDate(activePanel.recorded_at) : "the selected report"}.`}</p>
        </div>
      </header>

      {/* Scope Selector Control if multiple panels exist */}
      {hasPanels && panels.length > 1 && (
        <div className="shrink-0">
          <ReportScopeSelector
            panels={panels}
            uploads={uploads}
            selectedReportId={selectedReportId}
            onSelectReportId={setSelectedReportId}
            multiPanelMeta={multiPanelMeta}
            biomarkerTrends={biomarkerTrends}
          />
        </div>
      )}

      {/* 2. MAIN 2-COLUMN DASHBOARD */}
      {!hasPanels || !activePanel ? (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="rounded-[20px] bg-white border border-slate-100 p-5 shadow-sm">
            <CardHeader className="p-0">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-primary" />
                <CardTitle className="text-base font-bold text-slate-900">
                  Awaiting Structured Biomarkers
                </CardTitle>
              </div>
              <CardDescription className="text-xs text-slate-500 mt-1">
                We are waiting for structured panel extraction from your lab files. Risk prediction analysis will activate once structured values are available.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="rounded-[20px] bg-white border border-slate-100 p-5 shadow-sm">
            <CardHeader className="p-0">
              <div className="flex items-center gap-2">
                <Info className="h-5 w-5 text-primary" />
                <CardTitle className="text-base font-bold text-slate-900">Model Context</CardTitle>
              </div>
              <CardDescription className="text-xs text-slate-500 mt-1">
                Upload and process structured lab reports to unlock deterministic risk summaries.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      ) : (
        <div className="pt-briefer">
          {/* LEFT COLUMN: ACTIVE PREDICTIONS (SCROLLABLE LIST) */}
          <div className="min-w-0">
            <div className="flex items-center justify-between mb-2 shrink-0">
              <h2 className="text-base font-semibold text-slate-900">
                Risk indicators ({predictions.length})
              </h2>
              <span className="text-[11px] text-slate-500 font-medium">
                {isAllReports ? "All reports" : "Selected report"}
              </span>
            </div>

            <div className="pt-list">
              {predictions.length === 0 && <p className="pt-surface pt-muted">No risk indicators for this selection.</p>}
              {predictions.map((prediction) => {
                const isHigh = prediction.level === "high";
                const isMod = prediction.level === "moderate";
                const levelBadgeClass = isHigh
                  ? "border-rose-200 bg-rose-50 text-rose-800 font-bold"
                  : isMod
                  ? "border-amber-200 bg-amber-50 text-amber-800 font-bold"
                  : "border-blue-200 bg-blue-50 text-primary font-bold";

                return (
                  <article
                    key={prediction.title}
                    className="rounded-[20px] border border-slate-100 bg-white p-4 sm:p-4.5 text-slate-800 shadow-[0_2px_12px_rgba(0,0,0,0.02)] hover:border-blue-200 hover:shadow-md transition-all space-y-3"
                  >
                    {/* Header */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            isHigh
                              ? "bg-rose-50 text-rose-600"
                              : isMod
                              ? "bg-amber-50 text-amber-600"
                              : "bg-blue-50 text-primary"
                          }`}
                        >
                          <TrendingUp className="h-4.5 w-4.5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-bold text-slate-900">
                            {prediction.title}
                          </h3>
                          <p className="text-[11px] text-slate-500">
                            {isAllReports
                              ? `Based on ${multiPanelMeta.totalReports} lab report${multiPanelMeta.totalReports === 1 ? "" : "s"}`
                              : `Interpreted from structured panel dated ${formatLabDate(activePanel.recorded_at)}`}
                          </p>
                        </div>
                      </div>
                      <Badge className={`border text-[11px] capitalize shrink-0 px-2.5 py-0.5 rounded-full ${levelBadgeClass}`}>
                        {prediction.level} Risk
                      </Badge>
                    </div>

                    {/* Rationale */}
                    <div className="text-xs text-slate-600 leading-relaxed font-medium bg-[#f8fafc] border border-slate-100 rounded-xl p-3">
                      {prediction.rationale}
                    </div>

                    {/* Triggered Biomarkers Grid */}
                    {prediction.triggeredBiomarkers && prediction.triggeredBiomarkers.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold tracking-wide text-slate-500">
                          Related test results
                        </p>
                        <div className="pt-evidence">
                          {prediction.triggeredBiomarkers.map((bm) => (
                            <div
                              key={bm.key}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-[#f8fafc] px-3 py-2.5 text-xs shadow-2xs"
                            >
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <span className="font-bold text-slate-900">{bm.label}</span>
                                {bm.trend && (bm.trend.readingsCount ?? 0) > 1 && (
                                  <span
                                    className={`rounded px-1.5 py-0.2 text-[11px] font-semibold inline-flex items-center ${
                                      bm.trend.direction === "worsening"
                                        ? "bg-rose-50 text-rose-800"
                                        : bm.trend.direction === "improving"
                                        ? "bg-emerald-50 text-emerald-800"
                                        : "bg-slate-100 text-slate-700"
                                    }`}
                                  >
                                    {bm.trend.deltaText}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="font-bold text-slate-900 text-xs">
                                  {bm.value} <span className="text-[11px] text-slate-500 font-normal">{bm.unit}</span>
                                </span>
                                <span
                                  className={`rounded-md px-1.5 py-0.2 text-[11px] font-bold uppercase ${
                                    bm.status === "high"
                                      ? "bg-rose-50 text-rose-800 border border-rose-200"
                                      : bm.status === "low"
                                      ? "bg-blue-50 text-primary border border-blue-200"
                                      : "bg-amber-50 text-amber-800 border border-amber-200"
                                  }`}
                                >
                                  {bm.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Recommended Next Step */}
                    <div className="flex flex-col items-start gap-1 text-xs bg-[#f8fafc] border border-slate-100 rounded-xl px-3 py-2.5">
                      <span className="text-xs font-semibold tracking-wide text-slate-500 shrink-0">
                        Next step
                      </span>
                      <span className="text-slate-800 text-sm leading-relaxed">{prediction.nextStep}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* RIGHT COLUMN: CONTEXT & CLINICAL SAFEGUARDS */}
          <div className="pt-aside">
            {/* Decision Support Amber Card */}
            <div className="rounded-[20px] border border-amber-200 bg-amber-50/60 p-3.5 sm:p-4 text-xs space-y-1.5 shadow-2xs shrink-0">
              <div className="flex items-center gap-2 text-amber-950 font-bold">
                <ShieldAlert className="h-4 w-4 text-amber-800 shrink-0" />
                <span>Decision Support Only</span>
              </div>
              <p className="text-[11px] text-amber-900/80 leading-relaxed">
                These rule-based scores highlight biomarker patterns across your uploaded records. They do not diagnose disease and should always be reviewed with your clinician.
              </p>
            </div>

            {/* Model Context Card */}
            <div className="rounded-[20px] bg-white border border-slate-100 p-4 shadow-[0_2px_12px_rgba(0,0,0,0.02)] space-y-3">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-xs sm:text-sm border-b border-slate-100 pb-2.5">
                <Info className="h-4 w-4 text-primary" />
                <span>Predictive intelligence</span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="rounded-xl border border-slate-100 bg-[#f8fafc] p-2.5">
                  <p className="text-xs font-semibold tracking-wide text-slate-500">Overall Status</p>
                  <p className="mt-0.5 font-bold text-slate-900">{overall?.label ?? "Active Rule Synthesis"}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{overall?.summary}</p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-[#f8fafc] p-2.5">
                  <p className="text-xs font-semibold tracking-wide text-slate-500">Analysis Scope</p>
                  <p className="mt-0.5 font-bold text-slate-900 text-[11px]">
                    {isAllReports
                      ? `${multiPanelMeta.totalReports} reports (${multiPanelMeta.dateRange.spanText})`
                      : `Single Panel: ${formatLabDate(activePanel.recorded_at)}`}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-[#f8fafc] p-2.5">
                  <p className="text-xs font-semibold tracking-wide text-slate-500">Biomarker Coverage</p>
                  <p className="mt-0.5 font-bold text-slate-900 text-[11px]">
                    {multiPanelMeta.uniqueBiomarkersCount} distinct biomarkers
                  </p>
                </div>
              </div>
            </div>

            {/* Longitudinal Confidence Card */}
            <div className="rounded-[20px] bg-[#f8fafc] border border-slate-100 p-3.5 text-xs text-slate-600 space-y-1.5 shadow-2xs shrink-0">
              <div className="flex items-center gap-1.5 font-bold text-slate-800 text-[11px]">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                <span>Trends over time</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {multiPanelMeta.totalReports > 1
                  ? `Synthesizing across ${multiPanelMeta.totalReports} reports provides trend confidence and trajectory tracking.`
                  : "Add a second report to see how your results have changed."}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
