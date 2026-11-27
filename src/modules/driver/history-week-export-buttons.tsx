import { ClipboardCopy, FileDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { DriverHistory } from "./api";
import { formatDriverWeekExportText, historyWeekSummaryLine, historyWeekTitle, printDriverWeekExport } from "./history-week-export";

type Props = {
  history: DriverHistory;
  conductorName?: string | null;
};

export function HistoryWeekExportButtons({ history, conductorName }: Props) {
  const disabled = history.weekTotals.trips === 0;
  const hint = `${historyWeekTitle(history)} · ${historyWeekSummaryLine(history)}`;

  const copy = async () => {
    const text = formatDriverWeekExportText(history, conductorName);
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Cuadre semanal copiado");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      if (ok) toast.success("Cuadre semanal copiado");
      else toast.error("No se pudo copiar");
    }
  };

  const pdf = () => {
    try {
      printDriverWeekExport(history, conductorName);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo generar el PDF");
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" size="sm" disabled={disabled} onClick={() => void copy()} title={hint}>
          <ClipboardCopy className="h-4 w-4" /> Copiar semana
        </Button>
        <Button variant="outline" size="sm" disabled={disabled} onClick={pdf} title={hint}>
          <FileDown className="h-4 w-4" /> PDF semana
        </Button>
      </div>
      {!disabled ? <p className="max-w-[14rem] text-right text-[11px] leading-snug text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
