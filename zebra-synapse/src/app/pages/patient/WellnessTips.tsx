import { ShieldCheck, Sparkles, HelpCircle, CheckCircle2, Heart, Moon, Dumbbell, Activity, ShieldAlert, Check, Filter } from "lucide-react";
import { useMemo, useState } from "react";
import { usePatientLabReports } from "../../../hooks/usePatientLabReports";
import { usePatientLabPanels } from "../../../hooks/usePatientLabPanels";
import { formatLabDate } from "../../../lib/labPanels";
import { getWellnessTips, type WellnessTip } from "../../../lib/labInsights";
import LabReportsRequiredPlaceholder from "../../components/patient/LabReportsRequiredPlaceholder";
import ReportScopeSelector from "../../components/patient/ReportScopeSelector";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";
import { useActiveReport } from "../../../hooks/useActiveReport";

type TipCategoryFilter = "all" | "high_priority" | "glycemic_cardiac" | "inflammation" | "organ_vitality";

export default function WellnessTips() {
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

  const [activeFilter, setActiveFilter] = useState<TipCategoryFilter>("all");

  const tips = useMemo(
    () => (activePanel ? getWellnessTips(activePanel, biomarkerTrends) : []),
    [activePanel, biomarkerTrends],
  );

  const filteredTips = useMemo(() => {
    if (activeFilter === "all") return tips;
    if (activeFilter === "high_priority") {
      return tips.filter((t) => t.impactLevel === "High Priority");
    }
    if (activeFilter === "glycemic_cardiac") {
      return tips.filter(
        (t) =>
          t.category === "Glycemic Health" ||
          t.category === "Cardiovascular & Lipids",
      );
    }
    if (activeFilter === "inflammation") {
      return tips.filter(
        (t) =>
          t.category === "Immune & Inflammation" ||
          t.category === "Lifestyle & Recovery",
      );
    }
    if (activeFilter === "organ_vitality") {
      return tips.filter(
        (t) =>
          t.category === "Liver & Metabolism" ||
          t.category === "Renal & Hydration" ||
          t.category === "Thyroid & Energy" ||
          t.category === "Blood & Vitality" ||
          t.category === "Digestive & Gut Health" ||
          t.category === "Electrolytes & Bones",
      );
    }
    return tips;
  }, [tips, activeFilter]);

  if (loading || panelsLoading) {
    return (
      <div className="pt-loading">
        <p className="text-sm text-slate-600">Loading wellness insights...</p>
      </div>
    );
  }

  if (!hasLabReports) {
    return (
      <LabReportsRequiredPlaceholder
        title="Wellness Tips"
        description="Actionable lifestyle and recovery tips grounded in your lab findings"
      />
    );
  }

  return (
    <div className="pt-page pt-insights">
      <header className="pt-heading">
        <div>
          <h1>Wellness Tips</h1>
          <p>{isAllReports ? `Habits for recovery, movement and sleep based on ${panels.length} report${panels.length === 1 ? "" : "s"}.` : `Habits for recovery, movement and sleep based on ${activePanel ? formatLabDate(activePanel.recorded_at) : "the selected report"}.`}</p>
        </div>
      </header>

      {/* Scope Selector Control */}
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
                <Sparkles className="h-5 w-5 text-primary" />
                <CardTitle className="text-base font-bold text-slate-900">No wellness tips yet</CardTitle>
              </div>
              <CardDescription className="text-xs text-slate-500 mt-1">
                Upload and process structured lab reports to unlock personalized recovery, sleep, movement, and nutrition habit suggestions.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="rounded-[20px] bg-white border border-slate-100 p-5 shadow-sm">
            <CardHeader className="p-0">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-primary" />
                <CardTitle className="text-base font-bold text-slate-900">What unlocks this section</CardTitle>
              </div>
              <CardDescription className="text-xs text-slate-500 mt-1">
                This view turns on when structured biomarkers are available from your lab panels.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      ) : (
        <div className="pt-briefer">
          {/* LEFT COLUMN: PERSONALIZED TIPS (SCROLLABLE LIST) */}
          <div className="min-w-0">
            {/* Filter Bar */}
            <div className="flex flex-col gap-3 mb-4">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  Recommendations ({filteredTips.length})
                </h2>
                <span className="text-[11px] text-slate-500 font-medium">
                  {isAllReports ? "All reports" : "Selected report"}
                </span>
              </div>

              {/* Category Filter Pills */}
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "all", label: `All (${tips.length})` },
                  { id: "high_priority", label: "High Priority" },
                  { id: "glycemic_cardiac", label: "Glycemic & Lipids" },
                  { id: "inflammation", label: "Immune & Recovery" },
                  { id: "organ_vitality", label: "Organ Health" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setActiveFilter(f.id as TipCategoryFilter)}
                    className={`px-3 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                      activeFilter === f.id
                        ? "bg-primary text-white shadow-xs"
                        : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-list">
              {filteredTips.length === 0 ? (
                <div className="rounded-[20px] bg-white border border-slate-100 p-8 text-center space-y-2">
                  <Filter className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-bold text-slate-800">No tips matching selected filter</p>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto">
                    Switch to "All" to view all personalized wellness recommendations generated for this report.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveFilter("all")}
                    className="px-3 py-1.5 rounded-xl bg-blue-50 text-primary font-semibold text-xs border border-blue-200 cursor-pointer mt-2"
                  >
                    Show All Tips
                  </button>
                </div>
              ) : (
                filteredTips.map((tip, index) => {
                  const isHighImpact = tip.impactLevel === "High Priority";
                  const isModerateImpact = tip.impactLevel === "Moderate Priority";

                  return (
                    <article
                      key={tip.title}
                      className={`rounded-[20px] border bg-white p-4 sm:p-5 text-slate-800 shadow-[0_2px_12px_rgba(0,0,0,0.02)] transition-all space-y-3 ${
                        isHighImpact
                          ? "border-amber-200/90 hover:border-amber-400 shadow-amber-500/5"
                          : isModerateImpact
                          ? "border-blue-200/90 hover:border-blue-400"
                          : "border-slate-100 hover:border-emerald-300"
                      }`}
                    >
                      {/* Top Badges & Category */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-blue-50 border border-blue-100 text-primary font-bold text-xs">
                            {index + 1}
                          </div>
                          <h3 className="text-base font-semibold text-slate-900">
                            {tip.title}
                          </h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {tip.category && (
                            <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-700 text-[11px] font-semibold">
                              {tip.category}
                            </Badge>
                          )}
                          <Badge
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                              isHighImpact
                                ? "border border-amber-300 bg-amber-50 text-amber-900"
                                : isModerateImpact
                                ? "border border-blue-300 bg-blue-50 text-primary"
                                : "border border-emerald-300 bg-emerald-50 text-emerald-800"
                            }`}
                          >
                            {tip.impactLevel || "Recommendation"}
                          </Badge>
                        </div>
                      </div>

                      {/* Triggered By Tag (Report Grounding) */}
                      {tip.triggeredBy && (
                        <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] tabular-nums text-slate-700">
                          <Activity className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span className="font-medium leading-relaxed">{tip.triggeredBy}</span>
                        </div>
                      )}

                      {/* Detailed Explanation */}
                      <p className="text-xs text-slate-600 leading-relaxed font-medium">
                        {tip.detail}
                      </p>

                      {/* Action Steps Checklist */}
                      {tip.actionSteps && tip.actionSteps.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 space-y-2">
                          <p className="text-xs font-semibold tracking-wide text-slate-500 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            Next steps
                          </p>
                          <ul className="space-y-1.5">
                            {tip.actionSteps.map((step, idx) => (
                              <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 font-medium">
                                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold mt-0.5">
                                  ✓
                                </span>
                                <span className="leading-snug">{step}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: APPLICATION & PROTOCOL CONTEXT */}
          <div className="pt-aside">
            {/* How to Use These Tips Card */}
            <div className="rounded-[20px] bg-white border border-slate-100 p-4 shadow-[0_2px_12px_rgba(0,0,0,0.02)] space-y-3 shrink-0">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-xs sm:text-sm border-b border-slate-100 pb-2.5">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                <span>How to Apply These Tips</span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="rounded-xl border border-slate-100 bg-[#f8fafc] p-2.5">
                  <p className="text-xs font-semibold tracking-wide text-slate-500">Current Source</p>
                  <p className="mt-0.5 font-bold text-slate-900 text-[11px]">
                    {isAllReports
                      ? `${multiPanelMeta.totalReports} reports (${multiPanelMeta.uniqueBiomarkersCount} biomarkers)`
                      : `Active Panel: ${formatLabDate(activePanel.recorded_at)}`}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-[#f8fafc] p-2.5">
                  <p className="text-xs font-semibold tracking-wide text-slate-500">Getting started</p>
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                    Focus on 1-2 high-priority habit adjustments first. Re-evaluate your biomarker trend line when uploading your next follow-up panel.
                  </p>
                </div>
              </div>
            </div>

            {/* Core Wellness Pillars Card */}
            <div className="rounded-[20px] bg-white border border-slate-100 p-4 shadow-[0_2px_12px_rgba(0,0,0,0.02)] space-y-2.5 flex-1">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-xs sm:text-sm border-b border-slate-100 pb-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <span>Daily habits</span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#f8fafc] border border-slate-100">
                  <Moon className="h-4 w-4 text-indigo-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900 text-[11px]">Recovery & Sleep</p>
                    <p className="text-[11px] text-slate-500">Circadian hygiene & stress reduction</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#f8fafc] border border-slate-100">
                  <Dumbbell className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900 text-[11px]">Daily Movement</p>
                    <p className="text-[11px] text-slate-500">Post-meal walks & conditioning</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#f8fafc] border border-slate-100">
                  <Heart className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900 text-[11px]">Cardiometabolic Care</p>
                    <p className="text-[11px] text-slate-500">Low sodium & glycemic balance</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
