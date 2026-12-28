import { useMemo } from "react";
import { Layers, FileText, TrendingUp, TrendingDown, Minus, Calendar } from "lucide-react";
import { type LabPanelRow, formatLabDate } from "../../../lib/labPanels";
import type { LabReportUploadRow } from "../../../lib/labReportAnalysis";
import type { MultiPanelMetadata, BiomarkerTrendMap } from "../../../lib/labInsights";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

export type ReportScopeSelectorProps = {
  panels: LabPanelRow[];
  uploads?: LabReportUploadRow[];
  selectedReportId: string;
  onSelectReportId: (id: string) => void;
  multiPanelMeta: MultiPanelMetadata;
  biomarkerTrends?: BiomarkerTrendMap;
  className?: string;
};

export default function ReportScopeSelector({
  panels,
  uploads = [],
  selectedReportId,
  onSelectReportId,
  multiPanelMeta,
  biomarkerTrends,
  className = "",
}: ReportScopeSelectorProps) {
  const isComprehensive =
    selectedReportId === "all" || selectedReportId === "none" || !selectedReportId;

  // Build the list of selectable options
  const reportOptions = useMemo(() => {
    const list: Array<{ id: string; label: string; date: string; isAll?: boolean }> = [
      {
        id: "all",
        label: `All reports (${panels.length})`,
        date: multiPanelMeta.dateRange.spanText,
        isAll: true,
      },
    ];

    panels.forEach((p, idx) => {
      // Find matching upload filename if available
      const uploadMatch = uploads.find((u) => u.id === p.upload_id);
      const filename = uploadMatch?.original_filename;
      const formattedDate = formatLabDate(p.recorded_at);
      const label = filename
        ? `${filename} (${formattedDate})`
        : `Report #${panels.length - idx} (${formattedDate})`;

      list.push({
        id: p.upload_id || p.id,
        label,
        date: formattedDate,
      });
    });

    return list;
  }, [panels, uploads, multiPanelMeta]);

  if (panels.length <= 1) {
    return null;
  }

  return (
    <div className={`pt-scope ${className}`}>
      <Select value={isComprehensive ? "all" : selectedReportId} onValueChange={onSelectReportId}>
        <SelectTrigger aria-label="Report selection" className="h-11 rounded-xl border-slate-200 bg-white text-sm">
          {isComprehensive ? <Layers /> : <FileText />}
          <SelectValue placeholder="Select report" />
        </SelectTrigger>
        <SelectContent className="max-w-[min(90vw,420px)] rounded-xl border-slate-200 bg-white">
          {reportOptions.map((opt) => (
            <SelectItem key={opt.id} value={opt.id} className="break-all rounded-lg py-2">{opt.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span><Calendar /> {multiPanelMeta.dateRange.spanText}</span>
      <span>{multiPanelMeta.uniqueBiomarkersCount} biomarkers</span>
      {isComprehensive && multiPanelMeta.totalReports > 1 && (
        <>
          {multiPanelMeta.worseningCount > 0 && <span className="text-rose-700"><TrendingUp /> {multiPanelMeta.worseningCount} worsening</span>}
          {multiPanelMeta.improvingCount > 0 && <span className="text-emerald-700"><TrendingDown /> {multiPanelMeta.improvingCount} improving</span>}
          {multiPanelMeta.stableCount > 0 && <span><Minus /> {multiPanelMeta.stableCount} stable</span>}
        </>
      )}
    </div>
  );
}
