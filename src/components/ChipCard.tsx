import { AlertTriangle, LoaderCircle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, ReferenceLine, Tooltip } from 'recharts';
import type { ChipInfo } from '@/data/stockData';

interface Props { chip?: ChipInfo; loading?: boolean; error?: string }
function formatLots(value: number) { return `${value > 0 ? '+' : ''}${value.toLocaleString()} 張`; }

export default function ChipCard({ chip, loading, error }: Props) {
  const total = chip ? chip.foreign + chip.invest + chip.dealer : 0;
  return <div className="bg-card rounded-2xl border border-border p-5 flex flex-col gap-4">
    <div className="flex items-center justify-between"><div className="flex items-center gap-2"><div className="w-1.5 h-5 rounded-full bg-cyan-400" /><span className="font-semibold">籌碼評估</span></div>{loading && <LoaderCircle size={14} className="animate-spin text-primary" />}</div>
    {error && <div className="flex gap-2 rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-200"><AlertTriangle size={14} className="shrink-0" />{error}</div>}
    <p className="text-xs text-muted-foreground">近五個可用交易日三大法人合計買賣超（張）</p>
    <div className="grid grid-cols-2 gap-3">
      {[['外資', chip?.foreign], ['投信', chip?.invest], ['自營商', chip?.dealer], ['合計', total]].map(([label, value]) => { const numeric = typeof value === 'number' ? value : 0; return <div key={String(label)} className="rounded-xl bg-muted/20 border border-border/40 p-3"><p className="text-[11px] text-muted-foreground">{label}</p><p className={`mt-1 font-mono text-sm font-bold ${numeric >= 0 ? 'text-red-400' : 'text-green-400'}`}>{chip ? formatLots(numeric) : '—'}</p></div>; })}
    </div>
    {chip?.fiveDayChip?.length ? <ResponsiveContainer width="100%" height={150}><BarChart data={chip.fiveDayChip} margin={{ top: 6, right: 0, left: -20, bottom: 0 }}><XAxis dataKey="date" tick={{ fill: '#6b7280', fontSize: 10 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: '#6b7280', fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ background: '#10151f', border: '1px solid rgba(255,255,255,.1)', borderRadius: 10 }} /><ReferenceLine y={0} stroke="rgba(255,255,255,.15)" /><Bar dataKey="foreign" name="外資" fill="rgba(239,68,68,.65)" /><Bar dataKey="invest" name="投信" fill="rgba(59,130,246,.7)" /><Bar dataKey="dealer" name="自營商" fill="rgba(6,182,212,.7)" /></BarChart></ResponsiveContainer> : <div className="h-28 flex items-center justify-center text-xs text-muted-foreground">尚無法人資料</div>}
    <div className="text-[11px] text-muted-foreground flex justify-between"><span>來源：{chip?.source || 'FinMind Institutional Investors'}</span><span>{chip?.latestDate || '—'}</span></div>
  </div>;
}
