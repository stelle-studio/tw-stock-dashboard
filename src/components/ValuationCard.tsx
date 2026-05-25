import { AlertTriangle, LoaderCircle } from 'lucide-react';
import type { ValuationInfo } from '@/data/stockData';

interface Props { valuation?: ValuationInfo; loading?: boolean; error?: string }

function Metric({ label, value, unit = '' }: { label: string; value: number | null | undefined; unit?: string }) {
  return <div className="bg-muted/20 rounded-xl p-4 border border-border/40"><p className="text-xs text-muted-foreground mb-2">{label}</p><p className="font-mono text-xl font-bold text-foreground">{value === null || value === undefined ? '—' : `${value.toFixed(2)}${unit}`}</p></div>;
}

export default function ValuationCard({ valuation, loading, error }: Props) {
  const assessment = valuation?.pe === null || valuation?.pe === undefined ? '資料不足' : valuation.pe < 15 ? '倍數相對低，仍須驗證獲利持續性' : valuation.pe > 30 ? '倍數偏高，需檢查成長是否足以支撐' : '估值落在中間區間，需配合成長與風險';
  return <div className="bg-card rounded-2xl border border-border p-5 flex flex-col gap-4">
    <div className="flex items-center justify-between"><div className="flex items-center gap-2"><div className="w-1.5 h-5 rounded-full bg-blue-400" /><span className="font-semibold">估值評估</span></div>{loading && <LoaderCircle size={14} className="animate-spin text-primary" />}</div>
    {error && <div className="flex gap-2 rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-200"><AlertTriangle size={14} className="shrink-0" />{error}</div>}
    <div className="grid grid-cols-3 gap-3"><Metric label="本益比 PE" value={valuation?.pe} unit="x" /><Metric label="股價淨值比 PB" value={valuation?.pb} unit="x" /><Metric label="殖利率" value={valuation?.dividendYield} unit="%" /></div>
    <div className="bg-muted/20 rounded-xl p-3 border border-border/40"><p className="text-xs text-muted-foreground leading-relaxed">{assessment}</p></div>
    <div className="text-[11px] text-muted-foreground flex justify-between"><span>來源：{valuation?.source || 'FinMind TaiwanStockPER'}</span><span>{valuation?.date || '—'}</span></div>
  </div>;
}
