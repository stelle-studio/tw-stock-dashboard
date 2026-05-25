import { useMemo, useState } from 'react';
import { AlertTriangle, Database, LoaderCircle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell } from 'recharts';
import { useQuery } from '@tanstack/react-query';
import { fetchCandles } from '@/api/twStockApi';
import type { CandleData, StockBasic, TimeFrame } from '@/data/stockData';
import { observedCandles } from '@/lib/intraday';
import { withMovingAverages } from '@/lib/indicators';

const TIME_FRAMES: { key: TimeFrame; label: string }[] = [
  { key: '15', label: '15分' },
  { key: '30', label: '30分' },
  { key: '60', label: '60分' },
  { key: 'D', label: '日K' },
  { key: 'W', label: '週K' },
  { key: 'M', label: '月K' },
];

interface ChartProps { code: string; quote?: StockBasic }
interface SVGChartProps { data: (CandleData & { isUp: boolean })[]; width: number; height: number }

function CandleChart({ data, width, height }: SVGChartProps) {
  const PADDING = { top: 8, right: 12, bottom: 28, left: 56 };
  const chartW = width - PADDING.left - PADDING.right;
  const chartH = height - PADDING.top - PADDING.bottom;
  const [hovered, setHovered] = useState<number | null>(null);
  if (!data.length || chartW <= 0 || chartH <= 0) return null;
  const prices = data.flatMap(d => [d.high, d.low]);
  const minP = Math.min(...prices) * 0.996;
  const maxP = Math.max(...prices) * 1.004;
  const range = maxP - minP || 1;
  const toY = (p: number) => PADDING.top + ((maxP - p) / range) * chartH;
  const slotW = chartW / data.length;
  const bodyW = Math.max(slotW * 0.55, 1.5);
  const yTicks = Array.from({ length: 5 }, (_, i) => minP + (range * i) / 4);
  const xStep = Math.max(1, Math.floor(data.length / 6));

  return (
    <svg width={width} height={height} className="select-none">
      {yTicks.map((p, i) => {
        const y = toY(p);
        return <g key={i}><line x1={PADDING.left} y1={y} x2={width - PADDING.right} y2={y} stroke="rgba(255,255,255,0.05)" /><text x={PADDING.left - 4} y={y + 4} textAnchor="end" fill="#6b7280" fontSize={10}>{p >= 1000 ? p.toFixed(0) : p.toFixed(1)}</text></g>;
      })}
      {data.map((d, i) => {
        const cx = PADDING.left + (i + 0.5) * slotW;
        const bodyTop = toY(Math.max(d.open, d.close));
        const bodyBot = toY(Math.min(d.open, d.close));
        const color = d.isUp ? '#ef4444' : '#22c55e';
        return (
          <g key={`${d.date}-${i}`} onMouseEnter={() => setHovered(i)} onMouseLeave={() => setHovered(null)}>
            <line x1={cx} y1={toY(d.high)} x2={cx} y2={toY(d.low)} stroke={color} strokeWidth={1.2} />
            <rect x={cx - bodyW / 2} y={bodyTop} width={bodyW} height={Math.max(bodyBot - bodyTop, 1)} fill={hovered === i ? color : color + 'cc'} rx={0.5} />
          </g>
        );
      })}
      {(['ma5', 'ma10', 'ma20'] as const).map((key, lineIndex) => {
        const colors = ['#eab308', '#3b82f6', '#a855f7'];
        return data.map((d, i) => {
          if (!d[key] || i === 0 || !data[i - 1][key]) return null;
          const x1 = PADDING.left + (i - 0.5) * slotW;
          const x2 = PADDING.left + (i + 0.5) * slotW;
          return <line key={`${key}-${i}`} x1={x1} y1={toY(data[i - 1][key]!)} x2={x2} y2={toY(d[key]!)} stroke={colors[lineIndex]} strokeWidth={1.5} strokeLinecap="round" />;
        });
      })}
      {data.map((d, i) => i % xStep === 0 ? <text key={`x-${i}`} x={PADDING.left + (i + 0.5) * slotW} y={height - 6} textAnchor="middle" fill="#6b7280" fontSize={10}>{d.date.slice(-11)}</text> : null)}
      {hovered !== null && (() => {
        const d = data[hovered];
        const cx = PADDING.left + (hovered + 0.5) * slotW;
        const tipW = 150; const tipH = 118;
        const tipX = cx + tipW + 8 > width ? cx - tipW - 8 : cx + 8;
        return <g>
          <line x1={cx} y1={PADDING.top} x2={cx} y2={height - PADDING.bottom} stroke="rgba(255,255,255,0.12)" strokeDasharray="4 3" />
          <rect x={tipX} y={PADDING.top} width={tipW} height={tipH} rx={8} fill="rgba(15,20,30,0.96)" stroke="rgba(255,255,255,0.1)" />
          <text x={tipX + 10} y={25} fill="#9ca3af" fontSize={10}>{d.date}</text>
          {[['開盤', d.open], ['最高', d.high], ['最低', d.low], ['收盤', d.close], ['成交量', d.volume.toLocaleString()]].map(([l, v], row) => <g key={String(l)}><text x={tipX + 10} y={43 + row * 15} fill="#9ca3af" fontSize={10}>{l}</text><text x={tipX + tipW - 10} y={43 + row * 15} textAnchor="end" fill="#e2e8f0" fontSize={10} fontFamily="monospace">{v}</text></g>)}
        </g>;
      })()}
    </svg>
  );
}

function AutoSizeSVG({ data }: { data: (CandleData & { isUp: boolean })[] }) {
  const [dims, setDims] = useState({ w: 800, h: 300 });
  return <div ref={el => { if (el) { const r = el.getBoundingClientRect(); if (r.width && Math.abs(r.width - dims.w) > 2) setDims({ w: r.width, h: 300 }); } }} style={{ width: '100%', height: 300 }}><CandleChart data={data} width={dims.w} height={dims.h} /></div>;
}

export default function CandlestickChart({ code, quote }: ChartProps) {
  const [tf, setTf] = useState<TimeFrame>('D');
  const query = useQuery({
    queryKey: ['candles', code, tf],
    queryFn: ({ signal }) => fetchCandles(code, tf, signal),
    enabled: Boolean(code),
    staleTime: tf === 'D' || tf === 'W' || tf === 'M' ? 1000 * 60 * 10 : 1000 * 30,
    refetchInterval: tf === '15' || tf === '30' || tf === '60' ? 30_000 : false,
    retry: 1,
  });

  const data = useMemo(() => {
    const remote = query.data?.candles || [];
    const observed = tf === '15' || tf === '30' || tf === '60' ? observedCandles(code, tf) : [];
    const chosen = remote.length ? remote : observed;
    return withMovingAverages(chosen).slice(-60).map(c => ({ ...c, isUp: c.close >= c.open }));
  }, [query.data, tf, code, quote?.updatedAt]);
  const volumeData = data.map(item => ({ date: item.date, vol: item.volume, isUp: item.isUp }));
  const isObserved = (tf === '15' || tf === '30' || tf === '60') && !query.data?.candles.length;

  return <div className="bg-card rounded-2xl border border-border overflow-hidden" style={{ boxShadow: '0 8px 30px -6px color-mix(in srgb, var(--primary) 10%, transparent)' }}>
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-border/60">
      <div className="flex items-center gap-2"><div className="w-1.5 h-5 rounded-full bg-primary" /><span className="font-semibold text-foreground">K 線分析</span>{query.isFetching && <LoaderCircle size={14} className="animate-spin text-primary" />}</div>
      <div className="flex gap-1">{TIME_FRAMES.map(frame => <button key={frame.key} onClick={() => setTf(frame.key)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${tf === frame.key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted/60'}`}>{frame.label}</button>)}</div>
    </div>
    {isObserved && <div className="mx-5 mt-4 flex items-start gap-2 rounded-xl border border-yellow-500/25 bg-yellow-500/10 p-3 text-xs text-yellow-200"><AlertTriangle size={14} className="shrink-0 mt-0.5" /><span>分鐘 K 目前為本瀏覽器開啟後累積的盤中觀測資料。要取得完整歷史分鐘 K，需在 Worker 啟用 FinMind 分 K 權限。</span></div>}
    {query.isError && <div className="mx-5 mt-4 flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-200"><AlertTriangle size={14} className="shrink-0 mt-0.5" /><span>{(query.error as Error).message}</span></div>}
    {!query.isError && !query.isLoading && !data.length && <div className="flex h-72 flex-col items-center justify-center gap-2 text-muted-foreground"><Database size={28} className="opacity-40" /><p className="text-sm">目前沒有可顯示的 K 線資料</p></div>}
    {data.length > 0 && <>
      <div className="px-2 pt-3 pb-1"><AutoSizeSVG data={data} /></div>
      <div className="px-3 pb-3"><p className="text-[10px] text-muted-foreground mb-1 pl-12">成交量</p><ResponsiveContainer width="100%" height={60}><BarChart data={volumeData} margin={{ top: 0, right: 12, left: 44, bottom: 0 }}><XAxis dataKey="date" hide /><YAxis hide /><Bar dataKey="vol" maxBarSize={14} radius={[2, 2, 0, 0]}>{volumeData.map((entry, i) => <Cell key={i} fill={entry.isUp ? 'rgba(239,68,68,0.55)' : 'rgba(34,197,94,0.55)'} />)}</Bar></BarChart></ResponsiveContainer></div>
      <div className="flex flex-wrap gap-4 px-5 pb-4 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><span className="w-4 h-0.5 bg-yellow-400" />MA5</span><span className="flex items-center gap-1.5"><span className="w-4 h-0.5 bg-blue-400" />MA10</span><span className="flex items-center gap-1.5"><span className="w-4 h-0.5 bg-purple-400" />MA20</span></div>
    </>}
  </div>;
}
