import { AlertTriangle, CheckCircle2, Clock, ShieldAlert, Target } from 'lucide-react';
import type { TradingSignal } from '@/data/stockData';

interface Props { signal: TradingSignal; currentPrice?: number }
const ACTION_STYLE: Record<TradingSignal['action'], { bg: string; text: string; border: string; glow: string }> = {
  '偏多觀察': { bg: 'bg-red-500/15', text: 'text-red-400', border: 'border-red-500/30', glow: '#ef4444' },
  '等待回測': { bg: 'bg-blue-500/15', text: 'text-blue-400', border: 'border-blue-500/30', glow: '#3b82f6' },
  '中性觀察': { bg: 'bg-yellow-500/15', text: 'text-yellow-400', border: 'border-yellow-500/30', glow: '#f59e0b' },
  '避免追價': { bg: 'bg-green-500/15', text: 'text-green-400', border: 'border-green-500/30', glow: '#22c55e' },
  '資料不足': { bg: 'bg-slate-500/15', text: 'text-slate-400', border: 'border-slate-500/30', glow: '#64748b' },
};
const ENTRY_LABEL: Record<TradingSignal['entryType'], string> = {
  '突破確認': '僅在價格與量能同步確認時考慮，避免單看漲幅追價',
  '回測支撐': '等待支撐與風險報酬改善，再評估分批進場',
  '弱勢觀望': '趨勢或籌碼尚未改善，不主動承擔下跌風險',
  '資料不足': '需先取得足夠歷史行情與法人資料',
};
function PriceLevel({ label, price, color, hint }: { label: string; price: number; color: string; hint: string }) {
  return <div className="flex items-center justify-between py-2 border-b border-border/30 last:border-0"><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} /><span className="text-xs text-muted-foreground">{label}</span></div><div className="flex items-center gap-3"><span className="text-[10px] text-muted-foreground">{hint}</span><span className="font-mono text-sm font-bold" style={{ color }}>{price > 0 ? price.toLocaleString() : '—'}</span></div></div>;
}
export default function TradingCard({ signal, currentPrice }: Props) {
  const style = ACTION_STYLE[signal.action];
  const pct = (price: number) => currentPrice && price ? `${(((price - currentPrice) / currentPrice) * 100).toFixed(1)}%` : '';
  return <div className="bg-card rounded-2xl border border-border overflow-hidden" style={{ boxShadow: `0 8px 30px -6px ${style.glow}22` }}>
    <div className={`flex items-center justify-between px-5 py-4 border-b border-border/60 ${style.bg}`}><div className="flex items-center gap-3"><div className="w-1.5 h-5 rounded-full" style={{ backgroundColor: style.glow }} /><span className="font-semibold">規則式操作判讀</span></div><div className={`px-4 py-1.5 rounded-full text-sm font-bold border ${style.bg} ${style.text} ${style.border}`}>{signal.action}</div></div>
    <div className="p-5 flex flex-col gap-5">
      <div className="flex items-center gap-3 bg-muted/20 rounded-xl px-4 py-3 border border-border/40"><Clock size={16} style={{ color: style.glow }} /><div><span className="text-sm font-semibold" style={{ color: style.glow }}>{signal.entryType}</span><p className="text-xs text-muted-foreground mt-0.5">{ENTRY_LABEL[signal.entryType]}</p></div></div>
      <div className="flex items-center gap-3"><span className="text-xs text-muted-foreground w-16">訊號分數</span><div className="flex-1 h-2 bg-muted/30 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: `${signal.confidence}%`, background: style.glow }} /></div><span className="font-mono text-sm font-bold" style={{ color: style.glow }}>{signal.confidence}</span></div>
      <div className="grid grid-cols-3 gap-3 text-center"><div className="bg-muted/20 rounded-xl p-3 border border-border/40"><p className="text-[10px] text-muted-foreground">RSI(14)</p><p className="font-mono font-bold mt-1">{signal.rsi ?? '—'}</p></div><div className="bg-muted/20 rounded-xl p-3 border border-border/40"><p className="text-[10px] text-muted-foreground">MA20</p><p className="font-mono font-bold mt-1">{signal.ma20 ?? '—'}</p></div><div className="bg-muted/20 rounded-xl p-3 border border-border/40"><p className="text-[10px] text-muted-foreground">MA60</p><p className="font-mono font-bold mt-1">{signal.ma60 ?? '—'}</p></div></div>
      <div><p className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1.5"><Target size={13} />風險規劃價格</p><PriceLevel label="觀察進場" price={signal.entryPrice} color="#94a3b8" hint="規則參考" /><PriceLevel label="風險停損" price={signal.stopLoss} color="#22c55e" hint={pct(signal.stopLoss)} /><PriceLevel label="目標一" price={signal.target1} color="#f97316" hint={pct(signal.target1)} /><PriceLevel label="目標二" price={signal.target2} color="#ef4444" hint={pct(signal.target2)} /></div>
      {signal.reasons.length > 0 && <div><p className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1.5"><CheckCircle2 size={13} className="text-red-400" />條件成立項目</p><ul className="flex flex-col gap-1.5">{signal.reasons.map((reason, index) => <li key={index} className="flex items-start gap-2 text-xs text-foreground/80"><span className="text-red-400">✓</span>{reason}</li>)}</ul></div>}
      <div className="bg-yellow-500/8 rounded-xl p-3 border border-yellow-500/20"><p className="text-xs font-medium text-yellow-400 mb-2 flex items-center gap-1.5"><AlertTriangle size={13} />限制與風險</p><ul className="flex flex-col gap-1">{signal.warnings.map((warning, index) => <li key={index} className="flex items-start gap-2 text-xs text-yellow-300/80"><ShieldAlert size={11} className="mt-0.5 shrink-0" />{warning}</li>)}</ul></div>
    </div>
  </div>;
}
