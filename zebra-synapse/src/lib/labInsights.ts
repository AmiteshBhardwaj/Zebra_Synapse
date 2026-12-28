import { BIOMARKER_DEFINITIONS, getBiomarkerDefinition } from "./biomarkerCatalog.ts";
import type { LabPanelRow } from "./labPanels";

type MetricStatus = "normal" | "borderline" | "high" | "low";

export type MetricAssessment = {
  key: string;
  label: string;
  value: number | null;
  unit: string;
  range: string;
  status: MetricStatus | "missing";
  summary: string;
  priority?: number;
};

export type TriggeredBiomarker = {
  key: string;
  label: string;
  value: number;
  unit: string;
  status: "high" | "low" | "borderline";
  reference?: string;
  trend?: {
    direction: "improving" | "worsening" | "stable" | "single_reading";
    deltaText: string;
    previousValue?: number;
    readingsCount?: number;
  };
};

export type BiomarkerHistoryPoint = {
  panelId: string;
  uploadId: string | null;
  recordedAt: string;
  value: number;
};

export type BiomarkerTrend = {
  key: string;
  label: string;
  unit: string;
  currentValue: number;
  previousValue: number | null;
  delta: number | null;
  percentChange: number | null;
  direction: "improving" | "worsening" | "stable" | "single_reading";
  status: "high" | "low" | "borderline" | "normal";
  readingsCount: number;
  history: BiomarkerHistoryPoint[];
  summaryNote?: string;
};

export type BiomarkerTrendMap = Record<string, BiomarkerTrend>;

export type MultiPanelMetadata = {
  totalReports: number;
  dateRange: {
    earliest: string;
    latest: string;
    spanText: string;
  };
  uniqueBiomarkersCount: number;
  worseningCount: number;
  improvingCount: number;
  stableCount: number;
  reportSources: Array<{
    id: string;
    uploadId: string | null;
    recordedAt: string;
    label: string;
  }>;
};

export type SynthesizedMultiPanel = {
  panel: LabPanelRow;
  trends: BiomarkerTrendMap;
  metadata: MultiPanelMetadata;
};

export type DiseasePrediction = {
  title: string;
  level: "low" | "moderate" | "high";
  rationale: string;
  nextStep: string;
  triggeredBiomarkers?: TriggeredBiomarker[];
};

export type NutritionPlan = {
  headline: string;
  focus: string;
  actions: string[];
};

export type WellnessTipCategory =
  | "Glycemic Health"
  | "Cardiovascular & Lipids"
  | "Immune & Inflammation"
  | "Liver & Metabolism"
  | "Renal & Hydration"
  | "Thyroid & Energy"
  | "Blood & Vitality"
  | "Digestive & Gut Health"
  | "Electrolytes & Bones"
  | "Lifestyle & Recovery";

export type WellnessTipImpact = "High Priority" | "Moderate Priority" | "Maintenance";

export type WellnessTip = {
  title: string;
  detail: string;
  category?: WellnessTipCategory;
  impactLevel?: WellnessTipImpact;
  triggeredBy?: string;
  actionSteps?: string[];
};

export type TrialMatch = {
  title: string;
  summary: string;
  query: string;
  searchUrl: string;
  studies: TrialStudy[];
};

export type TrialStudy = {
  nctId: string;
  title: string;
  href: string;
  status: string;
  fitNote: string;
};

type TrialCategoryConfig = TrialMatch;

function buildClinicalTrialsSearchUrl(query: string): string {
  return `https://clinicaltrials.gov/search?term=${encodeURIComponent(query)}`;
}

function buildStudy(
  nctId: string,
  title: string,
  status: string,
  fitNote: string,
): TrialStudy {
  return {
    nctId,
    title,
    href: `https://clinicaltrials.gov/study/${nctId}`,
    status,
    fitNote,
  };
}

function createTrialCategory(
  title: string,
  summary: string,
  query: string,
  studies: TrialStudy[],
): TrialCategoryConfig {
  return {
    title,
    summary,
    query,
    searchUrl: buildClinicalTrialsSearchUrl(query),
    studies,
  };
}

const GLUCOSE_TRIAL_CATEGORY = createTrialCategory(
  "Prediabetes and diabetes prevention studies",
  "Your glucose markers suggest a metabolism-focused category often used for prediabetes or diabetes-prevention research screening.",
  "prediabetes OR type 2 diabetes prevention",
  [
    buildStudy(
      "NCT07243821",
      "Metabolic Syndrome and Prediabetes",
      "Recruiting",
      "Fits elevated A1c or glucose patterns that can overlap with metabolic syndrome and prediabetes screening.",
    ),
    buildStudy(
      "NCT05426525",
      "Use of Empagliflozin to Treat Prediabetes",
      "Active, not recruiting",
      "Relevant when glucose markers are above ideal and the focus is delaying progression toward type 2 diabetes.",
    ),
    buildStudy(
      "NCT00004992",
      "Diabetes Prevention Program",
      "Completed",
      "Classic prevention reference for adults at high risk of diabetes based on impaired glucose tolerance.",
    ),
  ],
);

const LIPID_TRIAL_CATEGORY = createTrialCategory(
  "Cholesterol and cardiometabolic studies",
  "Your lipid markers point toward dyslipidemia and cardiometabolic-risk research categories used in cholesterol or triglyceride-focused studies.",
  "dyslipidemia OR hyperlipidemia prevention",
  [
    buildStudy(
      "NCT07223658",
      "Study of ARO-DIMERPA in Adult Participants With Mixed Hyperlipidemia",
      "Recruiting",
      "Useful when LDL and triglyceride elevations suggest a mixed hyperlipidemia pattern.",
    ),
    buildStudy(
      "NCT05852431",
      "To Evaluate the Efficacy and Safety of Pegozafermin in Subjects With Severe Hypertriglyceridemia",
      "Active, not recruiting",
      "Relevant when triglycerides are part of the patient-specific signal driving the match.",
    ),
    buildStudy(
      "NCT01737099",
      "Efficacy and Safety Study of DHA-O in Adults With Hypertriglyceridemia",
      "Completed",
      "Reference study for adults with elevated triglycerides and broader cardiometabolic risk.",
    ),
  ],
);

const KIDNEY_TRIAL_CATEGORY = createTrialCategory(
  "Kidney monitoring studies",
  "Creatinine-driven follow-up can overlap with chronic-kidney-disease research categories focused on progression, monitoring, or kidney-protection strategies.",
  "chronic kidney disease early monitoring",
  [
    buildStudy(
      "NCT06531824",
      "EASi-KIDNEY (The Studies of Heart & Kidney Protection With BI 690517 in Combination With Empagliflozin)",
      "Recruiting",
      "Relevant when kidney follow-up is needed and the concern is progression risk in chronic kidney disease.",
    ),
    buildStudy(
      "NCT06268873",
      "A Phase III Study to Investigate the Efficacy and Safety of Baxdrostat in Combination With Dapagliflozin on CKD Progression in Participants With CKD and High Blood Pressure.",
      "Active, not recruiting",
      "Fits patients whose renal follow-up sits alongside blood pressure and cardiorenal risk management.",
    ),
    buildStudy(
      "NCT05914259",
      "An Observational Study to Learn More How Chronic Kidney Disease Gradually Changes Over Time in Adults Using Electronic Healthcare Records",
      "Completed",
      "Helpful as a reference example for longitudinal CKD monitoring and disease-progression tracking.",
    ),
  ],
);

const ANEMIA_TRIAL_CATEGORY = createTrialCategory(
  "Anemia and iron deficiency studies",
  "Low hemoglobin can align with anemia and iron-deficiency research categories that study cause, treatment response, or symptom improvement.",
  "anemia OR iron deficiency",
  [
    buildStudy(
      "NCT06366698",
      "Intravenous Iron Versus Oral Iron for the Treatment of Iron Deficiency Anemia",
      "Recruiting",
      "Relevant when low hemoglobin raises questions about iron-replacement strategies and treatment response.",
    ),
    buildStudy(
      "NCT05985070",
      "Evaluating the Effectiveness of Various Iron Salts in Oral Iron Therapy for Iron Deficiency and Anemia in Healthy Adults",
      "Active, not recruiting",
      "Useful when the signal suggests iron-deficiency screening terms rather than a single fixed diagnosis.",
    ),
    buildStudy(
      "NCT05185024",
      "Daily Oral Iron Supplementation for Replenishment of Depleted Iron in Adults",
      "Completed",
      "Reference study for adult iron-deficiency correction tied to hemoglobin and ferritin recovery.",
    ),
  ],
);

const GENERIC_TRIAL_CATEGORY = createTrialCategory(
  "General preventive health studies",
  "No strong lab-driven category was detected, so this falls back to a broader prevention search rather than pinned trial records.",
  "preventive health adults",
  [],
);

function statusRank(status: MetricAssessment["status"]): number {
  switch (status) {
    case "high":
    case "low":
      return 3;
    case "borderline":
      return 2;
    case "normal":
      return 1;
    default:
      return 0;
  }
}

export function getLatestLabPanel(
  panels: LabPanelRow[],
): LabPanelRow | null {
  if (panels.length === 0) return null;
  return [...panels].sort((a, b) => {
    const aTime = new Date(`${a.recorded_at}T00:00:00`).getTime();
    const bTime = new Date(`${b.recorded_at}T00:00:00`).getTime();
    if (aTime !== bTime) return bTime - aTime;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  })[0];
}

function formatValue(value: number | null, unit: string): string {
  if (value == null) return "Not provided";
  return `${value} ${unit}`.trim();
}

function getPanelBiomarkerValue(panel: LabPanelRow, key: string): number | null {
  let raw: number | null = null;
  const biomarkerValue = panel.biomarkers?.[key];
  if (typeof biomarkerValue === "number") {
    raw = biomarkerValue;
  } else {
    const definition = getBiomarkerDefinition(key);
    if (definition?.legacyField) {
      const legacyValue = panel[definition.legacyField];
      if (typeof legacyValue === "number") raw = legacyValue;
    }
  }

  if (raw == null) return null;

  // Auto-correct common integer misread/missing decimal artifacts for existing saved records
  if ((key === "rbc_count" || key === "rbc") && raw >= 15 && raw <= 100) {
    return Number((raw / 10).toFixed(2));
  }
  if (key === "mchc" && raw >= 200 && raw <= 500) {
    return Number((raw / 10).toFixed(1));
  }
  if (key === "mch" && raw >= 200 && raw <= 500) {
    return Number((raw / 10).toFixed(1));
  }
  if (key === "mcv" && raw >= 500 && raw <= 1500) {
    return Number((raw / 10).toFixed(1));
  }
  if (key === "creatinine" && raw >= 40 && raw <= 250) {
    return Number((raw / 100).toFixed(2));
  }
  if (key === "hemoglobin_a1c" && raw >= 30 && raw <= 200) {
    return Number((raw / 10).toFixed(1));
  }
  if (key === "total_bilirubin" && raw >= 20 && raw <= 400) {
    return Number((raw / 100).toFixed(2));
  }

  return raw;
}

function evaluateConfiguredMetric(
  value: number,
  low?: number,
  high?: number,
  borderlineLow?: number,
  borderlineHigh?: number,
): MetricStatus {
  if (high != null && value > high) return "high";
  if (low != null && value < low) return "low";
  if (borderlineHigh != null && value >= borderlineHigh) return "borderline";
  if (borderlineLow != null && value <= borderlineLow) return "borderline";
  return "normal";
}

function metricSummary(label: string, status: MetricAssessment["status"], range: string): string {
  switch (status) {
    case "high":
      return `${label} is above the configured reference ${range}.`;
    case "low":
      return `${label} is below the configured reference ${range}.`;
    case "borderline":
      return `${label} is near the edge of the configured reference ${range}.`;
    case "normal":
      return `${label} is within the configured reference ${range}.`;
    default:
      return "Add this value to include it in your analysis.";
  }
}

function buildMetric(
  key: string,
  label: string,
  value: number | null,
  unit: string,
  range: string,
  evaluate: (v: number) => MetricStatus,
  summaries: Record<MetricStatus, string>,
): MetricAssessment {
  if (value == null) {
    return {
      key,
      label,
      value,
      unit,
      range,
      status: "missing",
      summary: "Add this value to include it in your analysis.",
    };
  }
  const status = evaluate(value);
  return {
    key,
    label,
    value,
    unit,
    range,
    status,
    summary: summaries[status],
  };
}

export function getMetricAssessments(panel: LabPanelRow): MetricAssessment[] {
  return BIOMARKER_DEFINITIONS.map((definition) => {
    const value = getPanelBiomarkerValue(panel, definition.key);
    const unit = definition.units[0] ?? "";
    const range = definition.reference ?? "Configured in report format";

    if (value == null) {
      return {
        key: definition.key,
        label: definition.label,
        value,
        unit,
        range,
        status: "missing",
        summary: "Add this value to include it in your analysis.",
        priority: definition.priority,
      };
    }

    const status = evaluateConfiguredMetric(
      value,
      definition.low,
      definition.high,
      definition.borderlineLow,
      definition.borderlineHigh,
    );

    return {
      key: definition.key,
      label: definition.label,
      value,
      unit,
      range,
      status,
      summary: metricSummary(definition.label, status, range),
      priority: definition.priority,
    };
  });
}

export function evaluateBiomarkerTrend(
  key: string,
  history: BiomarkerHistoryPoint[],
  def = getBiomarkerDefinition(key)
): BiomarkerTrend | null {
  if (!history || history.length === 0) return null;
  const sorted = [...history].sort((a, b) => new Date(`${a.recordedAt}T00:00:00`).getTime() - new Date(`${b.recordedAt}T00:00:00`).getTime());
  const latestPoint = sorted[sorted.length - 1];
  const previousPoint = sorted.length > 1 ? sorted[sorted.length - 2] : null;

  const label = def?.label ?? key;
  const unit = def?.units[0] ?? "";
  const currentValue = latestPoint.value;
  const previousValue = previousPoint ? previousPoint.value : null;
  const delta = previousValue != null ? Math.round((currentValue - previousValue) * 100) / 100 : null;
  const percentChange = previousValue != null && previousValue !== 0
    ? Math.round(((currentValue - previousValue) / Math.abs(previousValue)) * 1000) / 10
    : null;

  const currentStatus = evaluateConfiguredMetric(
    currentValue,
    def?.low,
    def?.high,
    def?.borderlineLow,
    def?.borderlineHigh
  );

  let direction: "improving" | "worsening" | "stable" | "single_reading" = "single_reading";
  if (previousValue != null && delta != null) {
    const prevStatus = evaluateConfiguredMetric(
      previousValue,
      def?.low,
      def?.high,
      def?.borderlineLow,
      def?.borderlineHigh
    );

    const higherIsBad = [
      "hemoglobin_a1c", "fasting_glucose", "postprandial_glucose", "total_cholesterol", "ldl",
      "triglycerides", "creatinine", "total_bilirubin", "sgpt", "sgot", "uric_acid",
      "crp", "high_sensitivity_crp", "procalcitonin", "esr", "amylase", "lipase", "alkaline_phosphatase", "ggt"
    ].includes(key);

    const higherIsGood = ["hdl", "albumin", "egfr"].includes(key);

    if (higherIsBad) {
      if (delta > 0.03 * (previousValue || 1) || (prevStatus === "normal" && currentStatus !== "normal")) {
        direction = "worsening";
      } else if (delta < -0.03 * (previousValue || 1) || (prevStatus !== "normal" && currentStatus === "normal")) {
        direction = "improving";
      } else {
        direction = "stable";
      }
    } else if (higherIsGood) {
      if (delta > 0.03 * (previousValue || 1) || (prevStatus !== "normal" && currentStatus === "normal")) {
        direction = "improving";
      } else if (delta < -0.03 * (previousValue || 1) || (prevStatus === "normal" && currentStatus !== "normal")) {
        direction = "worsening";
      } else {
        direction = "stable";
      }
    } else {
      const prevIsAbnormal = prevStatus === "high" || prevStatus === "low";
      const currIsAbnormal = currentStatus === "high" || currentStatus === "low";
      if (!prevIsAbnormal && currIsAbnormal) {
        direction = "worsening";
      } else if (prevIsAbnormal && !currIsAbnormal) {
        direction = "improving";
      } else {
        direction = "stable";
      }
    }
  }

  let summaryNote = "";
  if (sorted.length > 1 && delta != null && previousValue != null) {
    const sign = delta > 0 ? "+" : "";
    summaryNote = `${sign}${delta} ${unit} (${direction}) across ${sorted.length} panels`;
  }

  return {
    key,
    label,
    unit,
    currentValue,
    previousValue,
    delta,
    percentChange,
    direction,
    status: currentStatus as "high" | "low" | "borderline" | "normal",
    readingsCount: sorted.length,
    history: sorted,
    summaryNote,
  };
}

export function synthesizeMultiPanelData(panels: LabPanelRow[]): SynthesizedMultiPanel {
  if (!panels || panels.length === 0) {
    const emptyPanel: LabPanelRow = {
      id: "synthesized-comprehensive-panel",
      patient_id: "",
      upload_id: null,
      source_extraction_id: null,
      recorded_at: new Date().toISOString().split("T")[0],
      biomarkers: {},
      hemoglobin_a1c: null,
      fasting_glucose: null,
      total_cholesterol: null,
      ldl: null,
      hdl: null,
      triglycerides: null,
      hemoglobin: null,
      wbc: null,
      platelets: null,
      creatinine: null,
      notes: null,
      created_at: new Date().toISOString(),
    };
    return {
      panel: emptyPanel,
      trends: {},
      metadata: {
        totalReports: 0,
        dateRange: { earliest: "", latest: "", spanText: "No reports uploaded" },
        uniqueBiomarkersCount: 0,
        worseningCount: 0,
        improvingCount: 0,
        stableCount: 0,
        reportSources: [],
      },
    };
  }

  // Sort panels chronologically ascending (oldest to newest)
  const sortedPanels = [...panels].sort((a, b) => {
    const aTime = new Date(`${a.recorded_at}T00:00:00`).getTime();
    const bTime = new Date(`${b.recorded_at}T00:00:00`).getTime();
    if (aTime !== bTime) return aTime - bTime;
    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });

  const latestPanel = sortedPanels[sortedPanels.length - 1];
  const earliestPanel = sortedPanels[0];

  // Collect history points for all biomarkers across all panels
  const biomarkerHistories: Record<string, BiomarkerHistoryPoint[]> = {};

  for (const p of sortedPanels) {
    for (const def of BIOMARKER_DEFINITIONS) {
      const val = getPanelBiomarkerValue(p, def.key);
      if (val != null) {
        if (!biomarkerHistories[def.key]) {
          biomarkerHistories[def.key] = [];
        }
        biomarkerHistories[def.key].push({
          panelId: p.id,
          uploadId: p.upload_id,
          recordedAt: p.recorded_at,
          value: val,
        });
      }
    }
  }

  const trends: BiomarkerTrendMap = {};
  const mergedBiomarkers: Record<string, number> = {};
  let worseningCount = 0;
  let improvingCount = 0;
  let stableCount = 0;

  for (const [key, history] of Object.entries(biomarkerHistories)) {
    const trend = evaluateBiomarkerTrend(key, history);
    if (trend) {
      trends[key] = trend;
      mergedBiomarkers[key] = trend.currentValue;
      if (trend.direction === "worsening") worseningCount++;
      else if (trend.direction === "improving") improvingCount++;
      else if (trend.direction === "stable") stableCount++;
    }
  }

  const synthesizedPanel: LabPanelRow = {
    id: "synthesized-comprehensive-panel",
    patient_id: latestPanel.patient_id,
    upload_id: null,
    source_extraction_id: null,
    recorded_at: latestPanel.recorded_at,
    biomarkers: mergedBiomarkers,
    hemoglobin_a1c: mergedBiomarkers.hemoglobin_a1c ?? null,
    fasting_glucose: mergedBiomarkers.fasting_glucose ?? null,
    total_cholesterol: mergedBiomarkers.total_cholesterol ?? null,
    ldl: mergedBiomarkers.ldl ?? null,
    hdl: mergedBiomarkers.hdl ?? null,
    triglycerides: mergedBiomarkers.triglycerides ?? null,
    hemoglobin: mergedBiomarkers.hemoglobin ?? null,
    wbc: mergedBiomarkers.wbc ?? null,
    platelets: mergedBiomarkers.platelets ?? null,
    creatinine: mergedBiomarkers.creatinine ?? null,
    notes: `Comprehensive multi-report synthesis compiled from ${sortedPanels.length} uploaded lab reports.`,
    created_at: latestPanel.created_at,
  };

  const earDate = earliestPanel.recorded_at;
  const latDate = latestPanel.recorded_at;
  const spanText =
    sortedPanels.length === 1
      ? `${earDate}`
      : `${earDate} to ${latDate}`;

  const reportSources = sortedPanels.map((p, idx) => ({
    id: p.id,
    uploadId: p.upload_id,
    recordedAt: p.recorded_at,
    label: `Report ${idx + 1} (${p.recorded_at})`,
  }));

  const metadata: MultiPanelMetadata = {
    totalReports: sortedPanels.length,
    dateRange: {
      earliest: earDate,
      latest: latDate,
      spanText,
    },
    uniqueBiomarkersCount: Object.keys(mergedBiomarkers).length,
    worseningCount,
    improvingCount,
    stableCount,
    reportSources,
  };

  return {
    panel: synthesizedPanel,
    trends,
    metadata,
  };
}

export function getOverallStatus(
  panel: LabPanelRow,
  meta?: MultiPanelMetadata,
): {
  label: string;
  tone: "normal" | "attention";
  summary: string;
} {
  const metrics = getMetricAssessments(panel);
  const severe = metrics.filter((m) => m.status === "high" || m.status === "low");
  const mild = metrics.filter((m) => m.status === "borderline");

  const multiContext = meta && meta.totalReports > 1
    ? `Across ${meta.totalReports} uploaded reports (${meta.uniqueBiomarkersCount} biomarkers): `
    : "";

  if (severe.length > 0) {
    return {
      label: "Needs attention",
      tone: "attention",
      summary: `${multiContext}${severe.length} marker(s) are outside the usual range.`,
    };
  }
  if (mild.length > 0) {
    return {
      label: "Borderline findings",
      tone: "attention",
      summary: `${multiContext}${mild.length} marker(s) are borderline and worth tracking.`,
    };
  }
  return {
    label: "Stable",
    tone: "normal",
    summary: `${multiContext}Recorded markers are within the usual reference ranges.`,
  };
}

function buildTrigger(
  key: string,
  label: string,
  value: number,
  unit: string,
  status: "high" | "low" | "borderline",
  reference: string,
  trends?: BiomarkerTrendMap,
): TriggeredBiomarker {
  const trendData = trends?.[key];
  let trend: TriggeredBiomarker["trend"] = undefined;
  if (trendData && trendData.readingsCount > 1 && trendData.delta != null) {
    const sign = trendData.delta > 0 ? "+" : "";
    trend = {
      direction: trendData.direction,
      deltaText: `${sign}${trendData.delta} ${unit}`,
      previousValue: trendData.previousValue ?? undefined,
      readingsCount: trendData.readingsCount,
    };
  }
  return {
    key,
    label,
    value,
    unit,
    status,
    reference,
    trend,
  };
}

export function getDiseasePredictions(
  panel: LabPanelRow,
  trends?: BiomarkerTrendMap,
): DiseasePrediction[] {
  const list: DiseasePrediction[] = [];

  // Diabetes / Glucose
  const glucoseTriggers: TriggeredBiomarker[] = [];
  const a1cVal = panel.hemoglobin_a1c ?? panel.biomarkers?.hemoglobin_a1c;
  const gluVal = panel.fasting_glucose ?? panel.biomarkers?.fasting_glucose;

  if (a1cVal != null && a1cVal >= 5.7) {
    glucoseTriggers.push(
      buildTrigger(
        "hemoglobin_a1c",
        "Hemoglobin A1c",
        a1cVal,
        "%",
        a1cVal >= 6.5 ? "high" : "borderline",
        "< 5.7",
        trends,
      ),
    );
  }
  if (gluVal != null && gluVal >= 100) {
    glucoseTriggers.push(
      buildTrigger(
        "fasting_glucose",
        "Fasting Glucose",
        gluVal,
        "mg/dL",
        gluVal >= 126 ? "high" : "borderline",
        "70-99",
        trends,
      ),
    );
  }

  const glucoseWorsening = glucoseTriggers.some((t) => t.trend?.direction === "worsening");
  const glucoseImproving = glucoseTriggers.some((t) => t.trend?.direction === "improving");
  const glucoseTrendNote = glucoseWorsening
    ? " Upward trajectory across multiple reports suggests accelerating glycemic stress."
    : glucoseImproving
      ? " Trending downward toward normal bounds across recent uploads."
      : "";

  if (
    (a1cVal != null && a1cVal >= 6.5) ||
    (gluVal != null && gluVal >= 126)
  ) {
    list.push({
      title: "Diabetes-range glucose pattern",
      level: "high",
      rationale: `A1c or fasting glucose is in a range associated with diabetes.${glucoseTrendNote}`,
      nextStep: "Review the report with your clinician for confirmation and treatment planning.",
      triggeredBiomarkers: glucoseTriggers,
    });
  } else if (glucoseTriggers.length > 0) {
    list.push({
      title: "Prediabetes risk",
      level: "moderate",
      rationale: `Glucose markers are above ideal but below common diabetes thresholds.${glucoseTrendNote}`,
      nextStep: "Focus on weight, activity, sleep, and lower-refined-carbohydrate meals.",
      triggeredBiomarkers: glucoseTriggers,
    });
  }

  // Lipid / Cardiovascular
  const lipidTriggers: TriggeredBiomarker[] = [];
  const ldlVal = panel.ldl ?? panel.biomarkers?.ldl;
  const tgVal = panel.triglycerides ?? panel.biomarkers?.triglycerides;
  const hdlVal = panel.hdl ?? panel.biomarkers?.hdl;
  const tcVal = panel.total_cholesterol ?? panel.biomarkers?.total_cholesterol;

  if (ldlVal != null && ldlVal >= 100) {
    lipidTriggers.push(
      buildTrigger("ldl", "LDL Cholesterol", ldlVal, "mg/dL", ldlVal >= 160 ? "high" : "borderline", "< 100", trends),
    );
  }
  if (tgVal != null && tgVal >= 150) {
    lipidTriggers.push(
      buildTrigger("triglycerides", "Triglycerides", tgVal, "mg/dL", tgVal >= 200 ? "high" : "borderline", "< 150", trends),
    );
  }
  if (hdlVal != null && hdlVal < 40) {
    lipidTriggers.push(
      buildTrigger("hdl", "HDL Cholesterol", hdlVal, "mg/dL", "low", ">= 40", trends),
    );
  }
  if (tcVal != null && tcVal >= 200) {
    lipidTriggers.push(
      buildTrigger("total_cholesterol", "Total Cholesterol", tcVal, "mg/dL", tcVal >= 240 ? "high" : "borderline", "< 200", trends),
    );
  }

  const lipidWorsening = lipidTriggers.some((t) => t.trend?.direction === "worsening");
  const lipidImproving = lipidTriggers.some((t) => t.trend?.direction === "improving");
  const lipidTrendNote = lipidWorsening
    ? " Unfavorable progression detected across successive panels."
    : lipidImproving
      ? " Favorable reduction in lipid markers noted across recent uploads."
      : "";

  if (
    (ldlVal != null && ldlVal >= 160) ||
    (tgVal != null && tgVal >= 200) ||
    (hdlVal != null && hdlVal < 40)
  ) {
    list.push({
      title: "Cardiometabolic risk",
      level: "high",
      rationale: `Cholesterol and lipid markers suggest elevated cardiovascular risk.${lipidTrendNote}`,
      nextStep: "Discuss lipid management, exercise targets, and medication need with your clinician.",
      triggeredBiomarkers: lipidTriggers,
    });
  } else if (lipidTriggers.length > 0) {
    list.push({
      title: "Emerging lipid imbalance",
      level: "moderate",
      rationale: `Some lipid markers are above ideal and worth tracking.${lipidTrendNote}`,
      nextStep: "Reduce saturated fat, improve fiber intake, and recheck labs on schedule.",
      triggeredBiomarkers: lipidTriggers,
    });
  }

  // Hematologic / Anemia
  const hbVal = panel.hemoglobin ?? panel.biomarkers?.hemoglobin;
  if (hbVal != null && hbVal < 12) {
    const hbTrigger = buildTrigger("hemoglobin", "Hemoglobin", hbVal, "g/dL", "low", "12-17", trends);
    const hbTrendNote = hbTrigger.trend?.direction === "worsening"
      ? " Downward trend in hemoglobin across reports indicates worsening anemia."
      : hbTrigger.trend?.direction === "improving"
        ? " Hemoglobin is climbing toward normal bounds compared to earlier reports."
        : "";

    list.push({
      title: "Possible anemia pattern",
      level: "moderate",
      rationale: `Hemoglobin is below the usual reference range (12-17 g/dL).${hbTrendNote}`,
      nextStep: "Review iron studies, symptoms, and possible causes with your clinician.",
      triggeredBiomarkers: [hbTrigger],
    });
  }

  // Renal / Kidney Function
  const creatinineVal = panel.creatinine ?? panel.biomarkers?.creatinine;
  if (creatinineVal != null && creatinineVal > 1.3) {
    const crTrigger = buildTrigger("creatinine", "Creatinine", creatinineVal, "mg/dL", "high", "0.6-1.3", trends);
    const crTrendNote = crTrigger.trend?.direction === "worsening"
      ? " Upward movement in creatinine across panels warrants active kidney monitoring."
      : "";

    list.push({
      title: "Kidney function follow-up",
      level: "moderate",
      rationale: `Creatinine is above the usual reference range (0.6-1.3 mg/dL).${crTrendNote}`,
      nextStep: "Review hydration, medications, blood pressure, and kidney follow-up labs.",
      triggeredBiomarkers: [crTrigger],
    });
  }

  // Hepatic / Liver Function
  const liverTriggers: TriggeredBiomarker[] = [];
  const biliVal = panel.biomarkers?.total_bilirubin;
  const sgptVal = panel.biomarkers?.sgpt;
  const sgotVal = panel.biomarkers?.sgot;
  const albVal = panel.biomarkers?.albumin;
  const tpVal = panel.biomarkers?.total_protein;

  if (biliVal != null && biliVal > 1.2) {
    liverTriggers.push(
      buildTrigger("total_bilirubin", "Total Bilirubin", biliVal, "mg/dL", biliVal >= 3.0 ? "high" : "borderline", "0.2-1.3", trends),
    );
  }
  if (sgptVal != null && sgptVal > 35) {
    liverTriggers.push(
      buildTrigger("sgpt", "SGPT (ALT)", sgptVal, "U/L", sgptVal >= 60 ? "high" : "borderline", "< 35", trends),
    );
  }
  if (sgotVal != null && sgotVal > 35) {
    liverTriggers.push(
      buildTrigger("sgot", "SGOT (AST)", sgotVal, "U/L", sgotVal >= 60 ? "high" : "borderline", "17-59", trends),
    );
  }
  if (albVal != null && albVal < 3.5) {
    liverTriggers.push(
      buildTrigger("albumin", "Serum Albumin", albVal, "g/dL", albVal <= 2.5 ? "high" : "low", "3.5-5.0", trends),
    );
  }
  if (tpVal != null && tpVal < 6.3) {
    liverTriggers.push(
      buildTrigger("total_protein", "Total Protein", tpVal, "g/dL", tpVal <= 5.0 ? "high" : "low", "6.3-8.2", trends),
    );
  }

  if (liverTriggers.length > 0) {
    const isSevere = (biliVal != null && biliVal >= 3.0) || (albVal != null && albVal <= 2.5);
    const liverWorsening = liverTriggers.some((t) => t.trend?.direction === "worsening");
    const liverTrendNote = liverWorsening ? " Upward movement in liver enzymes across panels indicates active hepatic irritation." : "";

    list.push({
      title: "Hepatic function & liver enzyme elevation",
      level: isSevere ? "high" : "moderate",
      rationale: `Elevated Bilirubin/ALT or low Albumin levels indicate deranged liver function requiring clinical evaluation.${liverTrendNote}`,
      nextStep: "Consult a physician or gastroenterologist to evaluate liver enzyme patterns, diet, and clinical causes.",
      triggeredBiomarkers: liverTriggers,
    });
  }

  // Thyroid Profile
  const thyroidTriggers: TriggeredBiomarker[] = [];
  const tshVal = panel.biomarkers?.tsh;
  const t3Val = panel.biomarkers?.t3;
  const t4Val = panel.biomarkers?.t4;

  if (tshVal != null && (tshVal > 4.94 || tshVal < 0.35)) {
    thyroidTriggers.push(
      buildTrigger("tsh", "TSH", tshVal, "uIU/mL", tshVal > 4.94 ? "high" : "low", "0.35-4.94", trends),
    );
  }
  if (t4Val != null && (t4Val < 4.87 || t4Val > 11.72)) {
    thyroidTriggers.push(
      buildTrigger("t4", "T4", t4Val, "ug/dL", t4Val < 4.87 ? "low" : "high", "4.87-11.72", trends),
    );
  }
  if (t3Val != null && (t3Val < 0.58 || t3Val > 1.59)) {
    thyroidTriggers.push(
      buildTrigger("t3", "T3", t3Val, "ng/mL", t3Val < 0.58 ? "low" : "high", "0.58-1.59", trends),
    );
  }

  if (thyroidTriggers.length > 0) {
    list.push({
      title: "Thyroid function & hormone variation",
      level: "moderate",
      rationale: "Thyroid hormone levels (T3, T4, or TSH) deviate from standard endocrine reference ranges.",
      nextStep: "Review thyroid markers with your clinician for formal interpretation and endocrine follow-up.",
      triggeredBiomarkers: thyroidTriggers,
    });
  }

  // Electrolytes & Minerals
  const mineralTriggers: TriggeredBiomarker[] = [];
  const calciumVal = panel.biomarkers?.calcium;
  const sodiumVal = panel.biomarkers?.sodium;

  if (calciumVal != null && (calciumVal < 8.4 || calciumVal > 10.2)) {
    mineralTriggers.push(
      buildTrigger("calcium", "Calcium", calciumVal, "mg/dL", calciumVal < 8.4 ? "low" : "high", "8.4-10.2", trends),
    );
  }
  if (sodiumVal != null && (sodiumVal < 136 || sodiumVal > 145)) {
    mineralTriggers.push(
      buildTrigger("sodium", "Sodium", sodiumVal, "mmol/L", sodiumVal > 145 ? "high" : "low", "136-145", trends),
    );
  }

  if (mineralTriggers.length > 0) {
    list.push({
      title: "Electrolyte & mineral balance alert",
      level: "moderate",
      rationale: "Serum calcium or sodium levels deviate from optimal physiological reference bounds.",
      nextStep: "Review dietary calcium, hydration, and renal/parathyroid markers with your doctor.",
      triggeredBiomarkers: mineralTriggers,
    });
  }

  // Infection & Acute Inflammatory Response (e.g. Stomach / GI Infection, Sepsis, Acute Illness)
  const infectionTriggers: TriggeredBiomarker[] = [];
  const crpVal = panel.biomarkers?.crp ?? panel.biomarkers?.high_sensitivity_crp;
  const wbcVal = panel.wbc ?? panel.biomarkers?.wbc;
  const esrVal = panel.biomarkers?.esr;
  const pctVal = panel.biomarkers?.procalcitonin;
  const ferritinVal = panel.biomarkers?.ferritin;

  if (crpVal != null && crpVal >= 5.0) {
    infectionTriggers.push(
      buildTrigger("crp", "C-Reactive Protein (CRP)", crpVal, "mg/L", crpVal >= 10.0 ? "high" : "borderline", "< 5.0", trends),
    );
  }
  if (wbcVal != null && (wbcVal > 11000 || wbcVal < 4000)) {
    infectionTriggers.push(
      buildTrigger("wbc", "White Blood Cells", wbcVal, "/cmm", wbcVal > 11000 ? "high" : "low", "4000-11000", trends),
    );
  }
  if (esrVal != null && esrVal > 20) {
    infectionTriggers.push(
      buildTrigger("esr", "ESR", esrVal, "mm/hr", "high", "< 20", trends),
    );
  }
  if (pctVal != null && pctVal >= 0.1) {
    infectionTriggers.push(
      buildTrigger("procalcitonin", "Procalcitonin", pctVal, "ng/mL", pctVal >= 0.5 ? "high" : "borderline", "< 0.1", trends),
    );
  }
  if (ferritinVal != null && ferritinVal > 350) {
    infectionTriggers.push(
      buildTrigger("ferritin", "Ferritin (Acute Phase)", ferritinVal, "ng/mL", "high", "20-250", trends),
    );
  }

  if (infectionTriggers.length > 0) {
    const isAcute = (crpVal != null && crpVal >= 25.0) || (pctVal != null && pctVal >= 0.5) || ((crpVal != null && crpVal >= 10.0) && (wbcVal != null && wbcVal >= 11500));
    const infectionWorsening = infectionTriggers.some((t) => t.trend?.direction === "worsening");
    const infectionImproving = infectionTriggers.some((t) => t.trend?.direction === "improving");
    const infectionTrendNote = infectionWorsening
      ? " Upward trajectory in acute phase proteins suggests intensifying inflammatory activity."
      : infectionImproving
      ? " Inflammatory markers are receding compared to prior reports, indicating resolving inflammation."
      : "";

    list.push({
      title: isAcute ? "Acute Infection & Significant Inflammatory Response" : "Systemic Inflammatory & Immune Reaction",
      level: isAcute ? "high" : "moderate",
      rationale: isAcute
        ? `Markedly elevated C-Reactive Protein (${crpVal ? crpVal + " mg/L" : "elevated"}) and immune markers indicate active infection or significant systemic inflammation (such as acute gastroenteritis/stomach infection, bacterial, or inflammatory flare).${infectionTrendNote}`
        : `Elevated acute-phase reactants (CRP, ESR, or WBC) suggest an active inflammatory response requiring clinical correlation.${infectionTrendNote}`,
      nextStep: isAcute
        ? "Consult a physician or gastroenterologist promptly for infection evaluation, fluid/hydration check, and appropriate medical treatment."
        : "Ensure adequate rest, monitor body temperature and symptoms, and review report with your clinician.",
      triggeredBiomarkers: infectionTriggers,
    });
  }

  // Pancreatic & Upper Gastrointestinal Markers
  const giTriggers: TriggeredBiomarker[] = [];
  const amylaseVal = panel.biomarkers?.amylase;
  const lipaseVal = panel.biomarkers?.lipase;
  const alpVal = panel.biomarkers?.alkaline_phosphatase;
  const ggtVal = panel.biomarkers?.ggt;

  if (amylaseVal != null && amylaseVal > 110) {
    giTriggers.push(
      buildTrigger("amylase", "Serum Amylase", amylaseVal, "U/L", amylaseVal >= 250 ? "high" : "borderline", "28-100", trends),
    );
  }
  if (lipaseVal != null && lipaseVal > 60) {
    giTriggers.push(
      buildTrigger("lipase", "Serum Lipase", lipaseVal, "U/L", lipaseVal >= 180 ? "high" : "borderline", "10-60", trends),
    );
  }
  if (alpVal != null && alpVal > 125) {
    giTriggers.push(
      buildTrigger("alkaline_phosphatase", "Alkaline Phosphatase (ALP)", alpVal, "U/L", alpVal >= 200 ? "high" : "borderline", "30-120", trends),
    );
  }
  if (ggtVal != null && ggtVal > 50) {
    giTriggers.push(
      buildTrigger("ggt", "GGT", ggtVal, "U/L", ggtVal >= 100 ? "high" : "borderline", "9-48", trends),
    );
  }

  if (giTriggers.length > 0) {
    const isSevereGi = (lipaseVal != null && lipaseVal >= 180) || (amylaseVal != null && amylaseVal >= 250);
    list.push({
      title: isSevereGi ? "Acute Pancreatic & Abdominal Irritation" : "Gastrointestinal & Biliary Enzyme Elevation",
      level: isSevereGi ? "high" : "moderate",
      rationale: isSevereGi
        ? "Substantially elevated pancreatic enzymes (Amylase/Lipase) indicate acute pancreatic inflammation requiring prompt clinical assessment."
        : "Elevated digestive or biliary enzymes indicate gastrointestinal or hepatobiliary stress.",
      nextStep: "Avoid alcohol and high-fat foods, seek clinical review, and contact emergency care if experiencing severe abdominal pain.",
      triggeredBiomarkers: giTriggers,
    });
  }

  if (list.length === 0) {
    list.push({
      title: "No strong rule-based risk flags",
      level: "low",
      rationale: "The available markers do not cross the app's simple risk thresholds.",
      nextStep: "Continue routine monitoring and rely on your clinician for formal interpretation.",
    });
  }

  return list;
}

export type DietaryProfileInput = {
  dietaryPreference?: string | null;
  foodAllergies?: string[] | null;
  dietaryConditions?: string[] | null;
  dietaryNotes?: string | null;
};

export function getNutritionPlans(
  panel: LabPanelRow,
  trends?: BiomarkerTrendMap,
  dietaryProfile?: DietaryProfileInput,
): NutritionPlan[] {
  const plans: NutritionPlan[] = [];
  const dietPref = (dietaryProfile?.dietaryPreference || "").toLowerCase();
  const allergies = (dietaryProfile?.foodAllergies || []).map((a) => a.toLowerCase());
  const conditions = (dietaryProfile?.dietaryConditions || []).map((c) => c.toLowerCase());
  const isVeg = dietPref === "vegetarian" || dietPref === "vegan" || dietPref === "jain" || dietPref === "eggetarian";
  const isVegan = dietPref === "vegan";
  const isLactoseIntolerant = allergies.includes("lactose") || isVegan;
  const isGlutenFree = allergies.includes("gluten") || dietPref === "gluten-free";
  const hasGerd = conditions.includes("gerd");
  const hasIbs = conditions.includes("ibs");
  const hasGastritis = conditions.includes("gastritis");
  const hasHypertension = conditions.includes("hypertension");
  const hasGout = conditions.includes("gout");

  // 1. GERD / Acid Reflux Dedicated Protocol
  if (hasGerd) {
    plans.push({
      headline: "Acid Reflux & GERD Guardrails",
      focus: "Protect esophageal lining and eliminate nocturnal acid triggers.",
      actions: [
        "Avoid acidic and spicy triggers: citrus fruits, tomato sauces, vinegar, raw onions, and heavy chili powders.",
        "Limit reflux-triggering foods and drinks: coffee/caffeine, carbonated sodas, chocolate, and deep-fried dishes.",
        "Eat smaller, more frequent meals and stop eating at least 3 hours before lying down or going to sleep.",
      ],
    });
  }

  // 2. IBS & Gut Health Protocol
  if (hasIbs) {
    plans.push({
      headline: "Gentle Gut & IBS Strategy",
      focus: "Soothe intestinal sensitivity and minimize abdominal distension.",
      actions: [
        "Follow a low-FODMAP meal structure: limit excess onions, garlic, and high-fructose sweeteners if experiencing bloating.",
        "Choose well-tolerated fibers: cooked carrots, zucchini, peeled squash, and rolled oats over raw coarse vegetables.",
        "Chew food thoroughly, drink lukewarm water or ginger tea, and space meals evenly throughout the day.",
      ],
    });
  }

  // 3. Gastritis Protocol
  if (hasGastritis && !hasGerd) {
    plans.push({
      headline: "Gastric Soothing Protocol",
      focus: "Protect gastric mucosa and avoid acute acid irritation.",
      actions: [
        "Avoid black pepper, vinegar dressings, fried snacks, and strong caffeinated beverages.",
        "Opt for soothing, easy-to-digest staples: cooked oatmeal, bananas, stewed apples, and light broths.",
        "Never skip meals or leave the stomach completely empty for prolonged periods.",
      ],
    });
  }

  // 4. Acute Infection & Gut Recovery Protocol (Triggered by high CRP / systemic or stomach infection)
  const infectionCrp = panel.biomarkers?.crp ?? panel.biomarkers?.high_sensitivity_crp;
  const infectionWbc = panel.wbc ?? panel.biomarkers?.wbc;
  if ((infectionCrp != null && infectionCrp >= 10.0) || (infectionCrp != null && infectionCrp >= 5.0 && infectionWbc != null && infectionWbc > 11000)) {
    plans.push({
      headline: "Acute Infection & Gut Recovery Protocol",
      focus: "Soothe gastrointestinal irritation, replenish electrolytes, and protect the mucosal lining during acute infection recovery.",
      actions: [
        "Prioritize aggressive hydration: Sip oral rehydration solutions (ORS), tender coconut water, diluted electrolyte fluids, and light clear broths throughout the day.",
        "Follow gentle, low-residue gut recovery foods (BRAT principle): Cooked white rice, ripe bananas, stewed apples/applesauce, plain toast, and boiled potatoes.",
        "Temporarily eliminate GI irritants: Avoid milk/unfermented dairy, greasy/fried meals, caffeine, harsh acidic sauces, and strong spices until inflammation recedes.",
        "Gradually reintroduce soft, easy-to-digest proteins: Steamed eggs or silken tofu, followed by plain probiotic curd/yogurt as gastrointestinal tolerance improves.",
      ],
    });
  }

  // 4. Glucose / Diabetes Plan
  const glucoseVal = panel.fasting_glucose ?? panel.biomarkers?.fasting_glucose;
  const a1cVal = panel.hemoglobin_a1c ?? panel.biomarkers?.hemoglobin_a1c;
  const hasDiabetesCondition = conditions.includes("diabetes");
  if ((a1cVal != null && a1cVal >= 5.7) || (glucoseVal != null && glucoseVal >= 100) || hasDiabetesCondition) {
    const isWorsening =
      trends?.fasting_glucose?.direction === "worsening" ||
      trends?.hemoglobin_a1c?.direction === "worsening";
    const isImproving =
      trends?.fasting_glucose?.direction === "improving" ||
      trends?.hemoglobin_a1c?.direction === "improving";

    const proteinSources = isVegan
      ? "tofu, tempeh, lentils, edamame, and chia seeds"
      : isVeg
      ? "paneer, Greek yogurt, lentils, tofu, and legumes"
      : "lean poultry, fish, eggs, tofu, and lentils";

    const grainChoice = isGlutenFree
      ? "quinoa, brown rice, or certified gluten-free oats"
      : "whole grains, oats, or millets";

    const actions = [
      `Center meals on clean protein (${proteinSources}), non-starchy vegetables, and low-GI ${grainChoice}.`,
      "Reduce sugary drinks, fruit juices, refined desserts, and oversized simple carbohydrate portions.",
      "Aim for a 10 to 15 minute brisk walk immediately after heavy meals when possible.",
    ];

    if (isWorsening) {
      actions.push("Accelerate glycemic control: tighten post-meal walking and cut hidden refined sugars due to upward trend across reports.");
    } else if (isImproving) {
      actions.push("Maintain positive dietary momentum: recent glucose readings show improvement over earlier reports.");
    }

    plans.push({
      headline: "Glucose control",
      focus: "Lower glycemic load and steadier post-meal blood sugar.",
      actions,
    });
  }

  // 5. Lipid / Cardiovascular Improvement Plan
  const ldlVal = panel.ldl ?? panel.biomarkers?.ldl;
  const tgVal = panel.triglycerides ?? panel.biomarkers?.triglycerides;
  const hdlVal = panel.hdl ?? panel.biomarkers?.hdl;
  if ((ldlVal != null && ldlVal >= 100) || (tgVal != null && tgVal >= 150) || (hdlVal != null && hdlVal < 40)) {
    const isWorsening =
      trends?.ldl?.direction === "worsening" ||
      trends?.triglycerides?.direction === "worsening";
    const isImproving =
      trends?.ldl?.direction === "improving" ||
      trends?.triglycerides?.direction === "improving";

    const fatSources = allergies.includes("tree_nuts") || allergies.includes("peanuts")
      ? "olive oil, avocado, pumpkin seeds, and chia seeds"
      : "walnuts, almonds, olive oil, flaxseeds, and avocado";

    const actions = [
      `Increase soluble fiber from oats, beans, lentils, psyllium, and colorful vegetables.`,
      `Replace fried foods and saturated fats with heart-healthy lipids (${fatSources}${!isVeg && !isVegan && (dietPref === "omnivore" || dietPref === "pescatarian") ? " and omega-3 fish" : ""}).`,
      "Limit alcohol and added sugar if triglycerides are elevated.",
    ];

    if (isWorsening) {
      actions.push("Address upward lipid trajectory: strictly limit saturated fats and introduce 2 tbsp daily ground flaxseed or chia.");
    } else if (isImproving) {
      actions.push("Lipid profile shows favorable progress from prior panels: continue healthy unsaturated fat choices.");
    }

    plans.push({
      headline: "Lipid improvement",
      focus: "Improve LDL, HDL, and triglyceride balance.",
      actions,
    });
  }

  // 6. Hypertension / Low Sodium Plan
  if (hasHypertension) {
    plans.push({
      headline: "DASH & Low-Sodium Balance",
      focus: "Manage vascular tone and lower arterial pressure via sodium control.",
      actions: [
        "Cap daily sodium under 1,500–2,000 mg: avoid canned foods, salted snacks, pickles, and processed condiments.",
        "Emphasize potassium-rich foods like leafy greens, bananas, sweet potatoes, and avocados to counterbalance sodium.",
        "Season meals with fragrant herbs, garlic, lemon, and spices rather than added table salt.",
      ],
    });
  }

  // 7. Liver & Hepatic Support
  const biliVal = panel.biomarkers?.total_bilirubin;
  const sgptVal = panel.biomarkers?.sgpt;
  const albVal = panel.biomarkers?.albumin;
  if ((biliVal != null && biliVal > 1.2) || (sgptVal != null && sgptVal > 35) || (albVal != null && albVal < 3.5)) {
    plans.push({
      headline: "Liver & hepatic support",
      focus: "Lighten hepatic metabolic load and support liver cell recovery.",
      actions: [
        "Eliminate alcohol completely and avoid deep-fried, oily, or unhygienic foods.",
        "Emphasize antioxidant-rich foods like leafy greens, beets, berries, and cruciferous vegetables.",
        "Maintain clean hydration (2 to 2.5 liters water daily) and adequate light protein intake.",
      ],
    });
  }

  // 8. Calcium & Bone Support
  const calciumVal = panel.biomarkers?.calcium;
  if (calciumVal != null && calciumVal < 8.4) {
    const calciumFoods = isLactoseIntolerant || isVegan
      ? "fortified plant milks (almond/soy), ragi, sesame seeds (tahini), chia seeds, almonds, and dark leafy greens (bok choy, kale)"
      : "low-fat yogurt, milk, paneer, ragi, sesame seeds, almonds, and green leafy vegetables";

    plans.push({
      headline: "Calcium & bone support",
      focus: "Increase bioavailable dietary calcium and supportive co-factors.",
      actions: [
        `Include calcium-rich items: ${calciumFoods}.`,
        "Pair calcium sources with Vitamin D (safe sunlight exposure / clinician-advised supplements) for optimal intestinal absorption.",
        "Limit excess caffeine, soft drinks, and alcohol, which inhibit calcium retention.",
      ],
    });
  }

  // 9. Iron-supportive meals
  const hbVal = panel.hemoglobin ?? panel.biomarkers?.hemoglobin;
  if (hbVal != null && hbVal < 12) {
    const ironFoods = isVeg || isVegan
      ? "lentils, chickpeas, spinach, pumpkin seeds, moringa, ragi, and fortified oats"
      : "lean red meats, poultry, lentils, leafy greens, and pumpkin seeds";

    plans.push({
      headline: "Iron-supportive meals",
      focus: "Support low hemoglobin with nutrient-dense food choices.",
      actions: [
        `Include iron-rich foods: ${ironFoods}.`,
        `Pair non-heme iron with Vitamin C sources ${hasGerd ? "(bell peppers, broccoli, amla, non-acidic greens)" : "(citrus, berries, bell peppers, tomatoes)"} to maximize uptake.`,
        "Avoid drinking tea or coffee within 1 hour of iron-rich meals, as tannins hinder absorption.",
      ],
    });
  }

  // 10. Gout Protocol
  if (hasGout) {
    plans.push({
      headline: "Low-Purine Gout Diet",
      focus: "Reduce circulating uric acid and prevent crystal flare-ups.",
      actions: [
        "Avoid high-purine items: organ meats (liver, kidneys), red meat, sardines, anchovies, and shellfish.",
        "Eliminate high-fructose corn syrup beverages and strictly avoid beer and grain spirits.",
        `Maintain high water intake (3+ liters daily) and include cherries and ${isVegan || isLactoseIntolerant ? "vitamin-C rich plant foods" : "low-fat dairy if tolerated"}.`,
      ],
    });
  }

  if (plans.length === 0) {
    const dietLabel = dietPref ? (dietPref.charAt(0).toUpperCase() + dietPref.slice(1)) : "Balanced";
    plans.push({
      headline: `${dietLabel} Nutrition Strategy`,
      focus: `Keep current markers stable with ${dietPref || "heart-healthy"} nutrition aligned to your profile.`,
      actions: [
        `Keep meals minimally processed, rich in dietary fiber, and tailored to your ${dietPref || "balanced"} diet.`,
        `Distribute ${isVegan ? "clean plant protein (tofu, tempeh, lentils, edamame)" : isVeg ? "vegetarian protein (paneer, yogurt, lentils, tofu)" : "clean protein"} evenly across the day.`,
        "Stay consistently hydrated and repeat labs on schedule to catch trend changes early.",
      ],
    });
  }

  return plans;
}

function trendLabel({ label, delta, unit, direction }: BiomarkerTrend) {
  const change = delta == null ? "" : ` (${delta > 0 ? "+" : ""}${delta} ${unit})`;
  return `${label} · ${direction}${change}`;
}

export function getWellnessTips(
  panel: LabPanelRow,
  trends?: BiomarkerTrendMap,
  dietaryProfile?: DietaryProfileInput,
): WellnessTip[] {
  const tips: WellnessTip[] = [];
  const metrics = getMetricAssessments(panel);
  const activeMetrics = metrics.filter((m) => m.status !== "missing");

  // Sort out-of-range metrics first (high/low), then borderline
  const abnormalMetrics = [...activeMetrics]
    .filter((m) => m.status === "high" || m.status === "low" || m.status === "borderline")
    .sort((a, b) => statusRank(b.status) - statusRank(a.status));

  // 1. Longitudinal Trend Signals (if multi-report context is present)
  if (trends) {
    const worseningList = Object.values(trends).filter((t) => t.direction === "worsening");
    const improvingList = Object.values(trends).filter((t) => t.direction === "improving");

    if (worseningList.length > 0) {
      const names = worseningList.slice(0, 2).map((t) => t.label).join(" and ");
      const firstTrend = worseningList[0];
      tips.push({
        title: `Target upward shift in ${names}`,
        category: "Lifestyle & Recovery",
        impactLevel: "High Priority",
        triggeredBy: trendLabel(firstTrend),
        detail: `Longitudinal analysis across your uploaded reports indicates a worsening trajectory in ${names}. Targeted intervention can help reverse this upward trend before it establishes a higher baseline.`,
        actionSteps: [
          "Prioritize 7.5–8 hours of uninterrupted nocturnal sleep to regulate cortisol and inflammatory cytokines.",
          "Maintain daily baseline hydration (2.5L to 3L water) to optimize renal clearance and metabolic transport.",
          "Engage in 20–30 minutes of low-intensity continuous movement (zone 2 walking) every day.",
        ],
      });
    } else if (improvingList.length > 0) {
      const names = improvingList.slice(0, 2).map((t) => t.label).join(" and ");
      const firstTrend = improvingList[0];
      tips.push({
        title: `Sustain positive momentum in ${names}`,
        category: "Lifestyle & Recovery",
        impactLevel: "Maintenance",
        triggeredBy: trendLabel(firstTrend),
        detail: `Your consecutive lab reports demonstrate measurable improvement in ${names}. Your current dietary and movement habits are yielding tangible biological benefits.`,
        actionSteps: [
          "Maintain your current dietary structure and physical activity consistency.",
          "Keep logging periodic labs to confirm long-term baseline stabilization.",
        ],
      });
    }
  }

  // 2. Biomarker-Specific Targeted Tips
  for (const metric of abnormalMetrics) {
    const valStr = `${metric.value} ${metric.unit}`;
    const statusLabel = metric.status.toUpperCase();
    const triggerTag = `Triggered by ${metric.label}: ${valStr} (${statusLabel} • Reference: ${metric.range})`;
    const isHigh = metric.status === "high";
    const isLow = metric.status === "low";
    const priority: WellnessTipImpact = metric.status === "borderline" ? "Moderate Priority" : "High Priority";

    if (metric.key === "hemoglobin_a1c" || metric.key === "fasting_glucose") {
      tips.push({
        title: "Post-Meal Glucose Pacing & Fiber Priming",
        category: "Glycemic Health",
        impactLevel: priority,
        triggeredBy: triggerTag,
        detail: `Your ${metric.label} of ${valStr} indicates elevated glycemic load. Contracting skeletal muscles post-meal triggers GLUT4 translocation, clearing glucose directly from blood without requiring excess insulin.`,
        actionSteps: [
          "Take a 10–15 minute brisk walk within 30 minutes of completing your main meals.",
          "Eat non-starchy vegetables or salad first before consuming starches or carbohydrates to slow gastric emptying.",
          "Stop caloric intake 3 hours before sleep to reduce nocturnal hepatic gluconeogenesis and morning glucose spikes.",
        ],
      });
    } else if (metric.key === "ldl" || metric.key === "total_cholesterol") {
      tips.push({
        title: "Viscous Soluble Fiber & Lipid Clearance",
        category: "Cardiovascular & Lipids",
        impactLevel: priority,
        triggeredBy: triggerTag,
        detail: `Your ${metric.label} is ${valStr}. Viscous soluble fibers bind bile acids in the digestive tract, forcing the liver to consume circulating LDL cholesterol to synthesize fresh bile.`,
        actionSteps: [
          "Include 10–15g of soluble fiber daily from rolled oats, psyllium husk, chia seeds, lentils, and apples.",
          "Replace saturated fats (butter, ghee, palm oil, fatty meats) with monounsaturated extra virgin olive oil, avocados, and walnuts.",
          "Aim for 30 minutes of moderate aerobic cardiovascular exercise 5 days per week to support vascular endothelial health.",
        ],
      });
    } else if (metric.key === "triglycerides") {
      tips.push({
        title: "Triglyceride Reduction & Fructose Cutback",
        category: "Cardiovascular & Lipids",
        impactLevel: priority,
        triggeredBy: triggerTag,
        detail: `Triglycerides at ${valStr} reflect circulating VLDL particle density. Excess refined carbohydrates, liquid sugars, and alcohol are rapidly converted into liver triglycerides.`,
        actionSteps: [
          "Strictly eliminate liquid sugars, high-fructose syrups, fruit juices, sodas, and alcohol.",
          "Incorporate 2g daily omega-3 fatty acids from EPA/DHA rich foods (salmon, flaxseeds, chia seeds).",
          "Engage in 25–30 minutes of continuous zone-2 exercise (brisk walking, cycling) to stimulate lipolysis.",
        ],
      });
    } else if (metric.key === "hdl") {
      tips.push({
        title: "Reverse Cholesterol Transport & HDL Elevation",
        category: "Cardiovascular & Lipids",
        impactLevel: priority,
        triggeredBy: triggerTag,
        detail: `Your HDL Cholesterol is ${valStr}. HDL facilitates reverse cholesterol transport, shuttling excess cholesterol from arterial walls back to the liver for excretion.`,
        actionSteps: [
          "Incorporate regular aerobic conditioning and interval movement into your weekly routine.",
          "Consume healthy fats from almonds, walnuts, pumpkin seeds, and extra virgin olive oil.",
          "Eliminate exposure to secondhand smoke or vaping, which directly oxidizes HDL particles.",
        ],
      });
    } else if (metric.key === "crp" || metric.key === "wbc" || metric.key === "esr" || metric.key === "procalcitonin") {
      tips.push({
        title: "Systemic Anti-Inflammatory & Recovery Pacing",
        category: "Immune & Inflammation",
        impactLevel: priority,
        triggeredBy: triggerTag,
        detail: `Your ${metric.label} level (${valStr}) signals active systemic or localized inflammatory activity. Restorative pacing prevents further cellular oxidative stress.`,
        actionSteps: [
          "Prioritize deep recovery: avoid heavy max-effort resistance training during acute inflammatory elevation.",
          "Consume anti-inflammatory nutrients: turmeric/curcumin, blueberries, dark leafy greens, and green tea.",
          "Sip 2.5–3L of fluids daily (tender coconut water, clear broths, water with electrolytes) to flush inflammatory byproducts.",
        ],
      });
    } else if (metric.key === "sgpt" || metric.key === "sgot" || metric.key === "total_bilirubin" || metric.key === "ggt") {
      tips.push({
        title: "Hepatic Offloading & Liver Support",
        category: "Liver & Metabolism",
        impactLevel: priority,
        triggeredBy: triggerTag,
        detail: `Your ${metric.label} of ${valStr} reflects hepatocyte membrane permeability or biliary stress. Reducing chemical and dietary strain helps liver parenchymal tissue regenerate.`,
        actionSteps: [
          "Eliminate alcohol completely and avoid deep-fried, heavy greasy, or unhygienic foods.",
          "Avoid unmonitored overuse of OTC painkillers (such as acetaminophen/paracetamol) or unverified herbal extracts.",
          "Eat cruciferous vegetables (broccoli, Brussels sprouts, kale, cabbage) rich in glucosinolates to support Phase II detoxification.",
        ],
      });
    } else if (metric.key === "creatinine") {
      tips.push({
        title: "Renal Filtration Care & Hydration Protocol",
        category: "Renal & Hydration",
        impactLevel: priority,
        triggeredBy: triggerTag,
        detail: `Creatinine at ${valStr} reflects glomerular filtration dynamics. Proper hydration reduces pre-renal strain and helps maintain optimal renal perfusion.`,
        actionSteps: [
          "Track urine clarity: aim for pale yellow urine throughout the day by maintaining steady fluid intake.",
          "Avoid unmonitored NSAIDs (ibuprofen, naproxen) and heavy synthetic creatine supplements.",
          "Keep blood pressure well controlled under clinical supervision to protect delicate renal capillaries.",
        ],
      });
    } else if (metric.key === "uric_acid") {
      tips.push({
        title: "Uric Acid Clearance & Low-Purine Hydration",
        category: "Renal & Hydration",
        impactLevel: priority,
        triggeredBy: triggerTag,
        detail: `Uric Acid at ${valStr} increases the risk of monosodium urate crystal deposition in joints and kidneys.`,
        actionSteps: [
          "Drink at least 3 liters of water daily to encourage renal uric acid clearance.",
          "Limit purine-dense foods: organ meats, sardines, anchovies, heavy red meats, and beer.",
          "Include tart cherries or tart cherry extract, which contains anthocyanins that lower uric acid levels.",
        ],
      });
    } else if (metric.key === "hemoglobin" || metric.key === "rbc") {
      tips.push({
        title: isLow ? "Hemoglobin & Iron Synergy Optimization" : "Red Blood Cell Monitoring",
        category: "Blood & Vitality",
        impactLevel: priority,
        triggeredBy: triggerTag,
        detail: isLow
          ? `Your ${metric.label} of ${valStr} is below reference range. Hemoglobin carries oxygen to tissues; low levels cause fatigue and shortness of breath.`
          : `Your ${metric.label} of ${valStr} is above reference range. Ensure adequate hydration.`,
        actionSteps: isLow
          ? [
              "Pair iron-rich foods (spinach, lentils, dark greens, lean protein) with Vitamin C (lemon juice, bell peppers) to boost absorption by up to 300%.",
              "Do not drink tea, coffee, or calcium-rich milk within 60 minutes of meals, as polyphenols and calcium inhibit non-heme iron absorption.",
              "Track daily fatigue and discuss formal iron/ferritin studies with your doctor.",
            ]
          : [
              "Drink plenty of water to eliminate mild hemoconcentration caused by dehydration.",
              "Discuss high hematocrit or RBC findings with your healthcare provider.",
            ],
      });
    } else if (metric.key === "calcium") {
      tips.push({
        title: "Bone Density & Calcium Co-Factor Balance",
        category: "Electrolytes & Bones",
        impactLevel: priority,
        triggeredBy: triggerTag,
        detail: `Calcium at ${valStr} requires adequate Vitamin D3 and Magnesium co-factors for proper intestinal absorption and bone mineralization.`,
        actionSteps: [
          "Include bioavailable calcium sources (dark leafy greens, sesame seeds, almonds, ragi, fortified plant milk, or dairy).",
          "Get 15–20 minutes of safe morning sunlight exposure for natural cutaneous Vitamin D synthesis.",
          "Engage in weight-bearing physical activity (brisk walking, stair climbing, bodyweight squats) to stimulate bone remodeling.",
        ],
      });
    } else if (metric.key === "tsh" || metric.key === "t4" || metric.key === "t3") {
      tips.push({
        title: "Endocrine Harmony & Thyroid Co-Factor Support",
        category: "Thyroid & Energy",
        impactLevel: priority,
        triggeredBy: triggerTag,
        detail: `Thyroid marker ${metric.label} at ${valStr} governs basal metabolic rate, cellular oxygen consumption, and body temperature regulation.`,
        actionSteps: [
          "Ensure trace mineral co-factors: consume 1–2 Brazil nuts daily for organic selenium, plus pumpkin seeds for zinc.",
          "Maintain consistent sleep hygiene and manage stress, as chronic cortisol suppresses T4-to-T3 peripheral conversion.",
          "Take thyroid medications strictly on an empty stomach with plain water, away from calcium/iron supplements.",
        ],
      });
    } else if (metric.key === "amylase" || metric.key === "lipase") {
      tips.push({
        title: "Digestive Rest & Pancreatic Support",
        category: "Digestive & Gut Health",
        impactLevel: priority,
        triggeredBy: triggerTag,
        detail: `Elevated digestive enzyme ${metric.label} (${valStr}) suggests pancreatic or upper gastrointestinal irritation.`,
        actionSteps: [
          "Eat small, bland, easily digestible meals and avoid high-fat or fried foods.",
          "Refrain completely from alcohol and heavy spices until enzymes normalize.",
          "Seek prompt medical evaluation if experiencing persistent abdominal pain or nausea.",
        ],
      });
    }
  }

  // 3. Fallback / Maintenance Tips for Normal Reports
  if (tips.length === 0) {
    tips.push(
      {
        title: "Optimal Circadian Rhythm & Sleep Architecture",
        category: "Lifestyle & Recovery",
        impactLevel: "Maintenance",
        triggeredBy: "Report Status: All Extracted Biomarkers Within Normal Reference Bounds",
        detail: "All recorded biomarkers are stable. Maintaining 7–8 hours of consistent nocturnal sleep preserves metabolic sensitivity, metabolic clearance, and immune homeostasis.",
        actionSteps: [
          "Keep consistent sleep and wake times even on weekends.",
          "Get 10 minutes of direct morning sunlight within 1 hour of waking to anchor your circadian clock.",
        ],
      },
      {
        title: "Daily Zone-2 Aerobic & Metabolic Conditioning",
        category: "Cardiovascular & Lipids",
        impactLevel: "Maintenance",
        triggeredBy: "Report Status: Biomarker Baseline Healthy",
        detail: "Low-intensity steady-state cardio builds mitochondrial density and maintains vascular endothelial nitric oxide production.",
        actionSteps: [
          "Aim for 150 minutes per week of brisk walking, cycling, or swimming where you can comfortably converse.",
          "Incorporate 2 short resistance/bodyweight sessions per week for muscle mass preservation.",
        ],
      },
      {
        title: "Micronutrient-Dense Plant Diversity & Hydration",
        category: "Digestive & Gut Health",
        impactLevel: "Maintenance",
        triggeredBy: "Report Status: Optimal Biomarker Baseline",
        detail: "Eating 30+ unique plant foods per week supports gut microbiome diversity, short-chain fatty acid (SCFA) production, and systemic resilience.",
        actionSteps: [
          "Rotate colorful vegetables, legumes, seeds, nuts, and herbs in your weekly diet.",
          "Sip 2.5 liters of clean water daily to maintain physiological fluid balance.",
        ],
      },
    );
  }

  // Deduplicate tips by title
  const seen = new Set<string>();
  return tips.filter((tip) => {
    if (seen.has(tip.title)) return false;
    seen.add(tip.title);
    return true;
  });
}

export function getTrialMatches(panel: LabPanelRow): TrialMatch[] {
  const trials: TrialMatch[] = [];

  if (
    (panel.hemoglobin_a1c != null && panel.hemoglobin_a1c >= 5.7) ||
    (panel.fasting_glucose != null && panel.fasting_glucose >= 100)
  ) {
    trials.push(GLUCOSE_TRIAL_CATEGORY);
  }

  if (
    (panel.ldl != null && panel.ldl >= 100) ||
    (panel.triglycerides != null && panel.triglycerides >= 150)
  ) {
    trials.push(LIPID_TRIAL_CATEGORY);
  }

  if (panel.creatinine != null && panel.creatinine > 1.3) {
    trials.push(KIDNEY_TRIAL_CATEGORY);
  }

  if (panel.hemoglobin != null && panel.hemoglobin < 12) {
    trials.push(ANEMIA_TRIAL_CATEGORY);
  }

  if (trials.length === 0) {
    trials.push(GENERIC_TRIAL_CATEGORY);
  }

  return trials;
}

export function getMetricsForDashboard(panel: LabPanelRow, limit = 20) {
  return getMetricAssessments(panel)
    .filter((m) => m.status !== "missing")
    .sort((a, b) => {
      const statusDiff = statusRank(b.status) - statusRank(a.status);
      if (statusDiff !== 0) return statusDiff;
      return (b.priority ?? 0) - (a.priority ?? 0);
    })
    .slice(0, limit);
}

export function getMetricValueLabel(metric: MetricAssessment): string {
  return formatValue(metric.value, metric.unit);
}
