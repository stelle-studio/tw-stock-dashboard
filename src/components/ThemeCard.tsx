import { TrendingUp, TrendingDown, Minus, Flame, ShieldAlert } from 'lucide-react';
import type { ThemeInfo } from '@/data/stockData';

interface Props { theme: ThemeInfo }

export default function ThemeCard({ theme }: Props) {
  const TrendIcon = theme.trend === 'up' ? TrendingUp : theme.trend === 'down' ? TrendingDown : Minus;
  const trendLabel = theme.trend === 'up' ? '人工標示：升溫' : theme.trend === 'down' ? '人工標示：降溫' : '人工標示：待驗證';
  return <div className="bg-card rounded-2xl border border-border p-5 flex flex-col gap-4">
    <div className="flex items-center justify-between"><div className="flex items-center gap-2"><div className="w-1.5 h-5 rounded-full bg-orange-400" /><span className="font-semibold">題材研究</span></div><div className="flex items-center gap-1 text-xs text-muted-foreground"><TrendIcon size={14} />{trendLabel}</div></div>
    <div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">題材類型</span><span className="px-3 py-1 rounded-full text-xs font-semibold bg-primary/15 text-primary border border-primary/25">{theme.category}</span></div>
    <div><div className="flex items-center gap-2 mb-3"><Flame size={14} className="text-orange-400" /><span className="text-xs font-medium text-muted-foreground">人工研究標籤熱度</span></div><div className="flex flex-col gap-2">{theme.tags.map(tag => <div key={tag.id} className="flex items-center gap-3"><div className="px-2.5 py-1 rounded-full text-xs font-semibold min-w-[90px] text-center" style={{ backgroundColor: tag.color + '22', color: tag.color, border: `1px solid ${tag.color}44` }}>{tag.label}</div><div className="flex-1 h-2 bg-muted/40 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: `${tag.heat}%`, background: `linear-gradient(90deg, ${tag.color}88, ${tag.color})` }} /></div><span className="text-xs font-mono font-bold w-8 text-right" style={{ color: tag.color }}>{tag.heat || '—'}</span></div>)}</div></div>
    <div className="bg-muted/20 rounded-xl p-3 border border-border/40"><p className="text-xs text-muted-foreground leading-relaxed">{theme.description}</p></div>
    <div className="flex items-center gap-1.5 text-[11px] text-yellow-400"><ShieldAlert size={12} />{theme.basis}</div>
    {theme.relatedStocks.length > 0 && <div><span className="text-xs text-muted-foreground mb-2 block">同族群參考</span><div className="flex flex-wrap gap-2">{theme.relatedStocks.map(stock => <span key={stock} className="px-2.5 py-1 rounded-lg text-xs font-mono bg-muted/40 text-muted-foreground border border-border/40">{stock}</span>)}</div></div>}
  </div>;
}
