import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BarChart2, ChevronRight, LoaderCircle, Plus, RefreshCw, Search, Star, TrendingDown, TrendingUp, X } from 'lucide-react';
import { fetchQuote, isApiConfigured } from '@/api/twStockApi';
import { DEFAULT_WATCHLIST, KNOWN_STOCKS, getTheme, type StockBasic, type WatchStock } from '@/data/stockData';
import { buildTradingSignal } from '@/lib/indicators';
import { useLiveStock } from '@/hooks/useLiveStock';
import CandlestickChart from '@/components/CandlestickChart';
import ThemeCard from '@/components/ThemeCard';
import ValuationCard from '@/components/ValuationCard';
import ChipCard from '@/components/ChipCard';
import TradingCard from '@/components/TradingCard';

const STORAGE_KEY = 'twstock.watchlist.v2';
function readWatchList(): WatchStock[] { try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw) as WatchStock[] : DEFAULT_WATCHLIST; } catch { return DEFAULT_WATCHLIST; } }
function formatTime(value?: string) { if (!value) return '尚未更新'; const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-TW', { hour12: false }); }

function StockInfoCard({ stock, loading }: { stock?: StockBasic; loading?: boolean }) {
  if (!stock) return <div className="bg-card rounded-2xl border border-border p-8 flex items-center justify-center text-muted-foreground">{loading ? <LoaderCircle size={20} className="animate-spin" /> : '無即時行情資料'}</div>;
  const isUp = stock.change >= 0;
  return <div className="bg-card rounded-2xl border border-border p-5">
    <div className="flex flex-wrap items-start justify-between gap-3 mb-4"><div><div className="flex items-center gap-2 mb-1"><span className="font-mono text-sm text-muted-foreground bg-muted/40 px-2 py-0.5 rounded-lg">{stock.code}</span><span className="text-xl font-bold">{stock.name || stock.code}</span></div><div className="flex items-end gap-3 flex-wrap"><span className="text-4xl font-bold font-mono" style={{ color: isUp ? '#ef4444' : '#22c55e' }}>{stock.price.toLocaleString()}</span><div className={`flex items-center gap-1 text-base font-bold mb-1 ${isUp ? 'text-red-400' : 'text-green-400'}`}>{isUp ? <TrendingUp size={18} /> : <TrendingDown size={18} />}{isUp ? '+' : ''}{stock.change.toLocaleString()} ({isUp ? '+' : ''}{stock.changePercent.toFixed(2)}%)</div></div></div><div className="text-right text-xs text-muted-foreground"><p>{formatTime(stock.updatedAt)}</p><p className="mt-1 text-[10px] bg-red-500/10 border border-red-500/20 text-red-400 px-2 py-0.5 rounded-full">{stock.isRealtime ? '證交所盤中行情' : '最新可用行情'}</p></div></div>
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">{[['開盤', stock.open, ''], ['最高', stock.high, 'text-red-400'], ['最低', stock.low, 'text-green-400'], ['昨收', stock.prevClose, ''], ['成交量', `${stock.volume.toLocaleString()} 張`, 'text-blue-400']].map(([label, value, className]) => <div key={String(label)} className="bg-muted/20 rounded-xl p-2.5 text-center border border-border/30"><p className="text-[10px] text-muted-foreground mb-1">{label}</p><p className={`text-sm font-bold font-mono ${className || 'text-foreground'}`}>{typeof value === 'number' ? value.toLocaleString() : value}</p></div>)}</div>
  </div>;
}

function WatchItem({ item, quote, active, onClick, onRemove }: { item: WatchStock; quote?: StockBasic; active: boolean; onClick: () => void; onRemove: () => void }) {
  const pct = quote?.changePercent;
  const up = (pct ?? 0) >= 0;
  return <div onClick={onClick} className={`group flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer transition-all border ${active ? 'bg-primary/15 border-primary/40' : 'border-transparent hover:bg-muted/40 hover:border-border/60'}`}><div className="flex-1 min-w-0"><div className="flex items-center gap-2"><span className="font-mono text-xs text-muted-foreground">{item.code}</span><span className="text-sm font-medium truncate">{quote?.name || item.name}</span></div><div className="flex items-center gap-2 mt-0.5"><span className="font-mono text-base font-bold">{quote ? quote.price.toLocaleString() : '—'}</span>{pct !== undefined && <span className={`text-xs font-medium ${up ? 'text-red-400' : 'text-green-400'}`}>{up ? '+' : ''}{pct.toFixed(2)}%</span>}</div></div><button onClick={event => { event.stopPropagation(); onRemove(); }} className="opacity-0 group-hover:opacity-100 p-1 rounded-lg hover:bg-destructive/20 text-muted-foreground hover:text-destructive"><X size={13} /></button></div>;
}

export default function Index() {
  const [watchList, setWatchList] = useState<WatchStock[]>(readWatchList);
  const [selectedCode, setSelectedCode] = useState(() => readWatchList()[0]?.code || '2330');
  const [query, setQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [addError, setAddError] = useState('');
  const [adding, setAdding] = useState(false);
  const selected = useLiveStock(selectedCode);
  const [sidebarQuotes, setSidebarQuotes] = useState<Record<string, StockBasic>>({});
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(watchList)); }, [watchList]);
  useEffect(() => { if (selected.quote.data) setSidebarQuotes(prev => ({ ...prev, [selectedCode]: selected.quote.data! })); }, [selected.quote.data, selectedCode]);
  useEffect(() => {
    let cancelled = false;
    Promise.all(watchList.filter(w => w.code !== selectedCode).map(async item => { try { return await fetchQuote(item.code); } catch { return undefined; } })).then(quotes => { if (!cancelled) setSidebarQuotes(prev => ({ ...prev, ...Object.fromEntries(quotes.filter(Boolean).map(q => [q!.code, q!])) })); });
    return () => { cancelled = true; };
  }, [watchList, selectedCode]);
  const matching = useMemo(() => { const q = query.trim().toLowerCase(); return q ? KNOWN_STOCKS.filter(s => s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)).slice(0, 8) : KNOWN_STOCKS.slice(0, 10); }, [query]);
  const addByCode = useCallback(async (code: string, fallbackName = code) => {
    const normalized = code.trim().toUpperCase();
    if (!normalized) return;
    setAdding(true); setAddError('');
    try {
      const live = await fetchQuote(normalized);
      setWatchList(prev => prev.some(item => item.code === normalized) ? prev : [...prev, { code: normalized, name: live.name || fallbackName, addedAt: new Date().toISOString().slice(0, 10) }]);
      setSidebarQuotes(prev => ({ ...prev, [normalized]: live }));
      setSelectedCode(normalized); setShowSearch(false); setQuery('');
    } catch (error) { setAddError((error as Error).message); }
    finally { setAdding(false); }
  }, []);
  const remove = useCallback((code: string) => { setWatchList(prev => { const next = prev.filter(item => item.code !== code); if (selectedCode === code) setSelectedCode(next[0]?.code || ''); return next; }); }, [selectedCode]);
  const signal = useMemo(() => buildTradingSignal(selected.quote.data, selected.daily.data?.candles, selected.valuation.data, selected.chip.data), [selected.quote.data, selected.daily.data, selected.valuation.data, selected.chip.data]);
  const configured = isApiConfigured();

  return <div className="min-h-screen bg-background text-foreground flex flex-col">
    <header className="border-b border-border/60 bg-card/60 sticky top-0 z-50" style={{ backdropFilter: 'blur(12px)' }}><div className="flex items-center justify-between px-6 h-14"><div className="flex items-center gap-3"><div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center"><BarChart2 size={16} className="text-primary-foreground" /></div><span className="font-bold">台股研究儀表板</span><div className={`hidden sm:flex items-center gap-1 text-xs rounded-full px-3 py-1 border ${configured ? 'text-red-400 bg-red-500/10 border-red-500/20' : 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20'}`}><span className="w-1.5 h-1.5 rounded-full bg-current" />{configured ? '即時行情已啟用' : '待設定 API'}</div></div><div className="flex items-center gap-2 text-xs text-muted-foreground"><RefreshCw size={12} className={selected.quote.isFetching ? 'animate-spin' : ''} />{formatTime(selected.quote.data?.updatedAt)}</div></div></header>
    {!configured && <div className="border-b border-yellow-500/20 bg-yellow-500/10 px-6 py-3 text-sm text-yellow-200 flex items-start gap-2"><AlertTriangle size={16} className="mt-0.5 shrink-0" />目前仍為介面模式。部署附檔中的 Cloudflare Worker，並在前端 `.env` 設定 `VITE_STOCK_API_BASE` 後，即會讀取即時行情。</div>}
    <div className="flex flex-1 overflow-hidden"><aside className="w-64 shrink-0 border-r border-border/60 bg-card/30 flex flex-col" style={{ height: 'calc(100vh - 56px)', position: 'sticky', top: 56 }}><div className="p-4 border-b border-border/40"><div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><input value={query} onChange={event => { setQuery(event.target.value); setShowSearch(true); setAddError(''); }} onKeyDown={event => { if (event.key === 'Enter') void addByCode(query); }} onFocus={() => setShowSearch(true)} placeholder="輸入代號，例如 2330" className="w-full bg-muted/40 border border-border/60 rounded-xl pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40" /></div>{showSearch && <div className="mt-2 bg-card border border-border rounded-xl overflow-hidden shadow-2xl relative max-h-80 overflow-y-auto">{matching.map(stock => <button key={stock.code} onClick={() => void addByCode(stock.code, stock.name)} className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50 text-left border-b border-border/20"><span className="font-mono text-xs text-muted-foreground w-14">{stock.code}</span><span className="text-sm flex-1">{stock.name}</span><Plus size={12} className="text-muted-foreground" /></button>)}{query.trim() && !matching.some(stock => stock.code === query.trim().toUpperCase()) && <button onClick={() => void addByCode(query)} className="w-full flex items-center gap-2 px-4 py-3 text-xs text-primary hover:bg-muted/50"><Plus size={12} />直接查詢並新增「{query.trim().toUpperCase()}」</button>}{adding && <p className="px-4 py-3 text-xs text-muted-foreground">正在驗證行情代號…</p>}{addError && <p className="px-4 py-3 text-xs text-red-300">{addError}</p>}<button onClick={() => setShowSearch(false)} className="w-full text-xs text-muted-foreground py-2.5 border-t border-border/40">關閉搜尋</button></div>}</div><div className="flex items-center justify-between px-4 py-3"><div className="flex items-center gap-2"><Star size={13} className="text-yellow-400" /><span className="text-xs text-muted-foreground">觀察清單</span><span className="text-xs bg-muted/50 px-1.5 rounded-full">{watchList.length}</span></div></div><div className="flex-1 overflow-y-auto px-3 pb-4 flex flex-col gap-1">{watchList.map(item => <WatchItem key={item.code} item={item} quote={sidebarQuotes[item.code]} active={item.code === selectedCode} onClick={() => setSelectedCode(item.code)} onRemove={() => remove(item.code)} />)}</div><div className="px-4 py-3 border-t border-border/40"><p className="text-[10px] text-muted-foreground/70 text-center">資料供研究使用，不構成投資建議</p></div></aside>
      <main className="flex-1 overflow-y-auto" style={{ height: 'calc(100vh - 56px)' }}><div className="px-6 pt-4 pb-3 border-b border-border/30 bg-card/10"><div className="flex flex-wrap gap-2"><div className="bg-card/80 border border-border/60 rounded-xl px-4 py-2.5"><p className="text-[10px] text-muted-foreground">即時報價</p><p className="text-xs mt-1">TWSE MIS｜10 秒更新</p></div><div className="bg-card/80 border border-border/60 rounded-xl px-4 py-2.5"><p className="text-[10px] text-muted-foreground">歷史／估值／籌碼</p><p className="text-xs mt-1">FinMind｜依資料發布更新</p></div><div className="bg-card/80 border border-border/60 rounded-xl px-4 py-2.5"><p className="text-[10px] text-muted-foreground">分鐘 K</p><p className="text-xs mt-1">權限資料或本機觀測累積</p></div></div></div>{selectedCode ? <div className="p-6 flex flex-col gap-6 max-w-6xl mx-auto"><div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Star size={11} className="text-yellow-400" /><span>觀察清單</span><ChevronRight size={11} /><span className="font-mono bg-muted/40 px-1.5 py-0.5 rounded">{selectedCode}</span><ChevronRight size={11} /><span className="text-foreground font-medium">{selected.quote.data?.name || watchList.find(w => w.code === selectedCode)?.name}</span></div>{selected.quote.isError && <div className="rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-sm text-red-200">{(selected.quote.error as Error).message}</div>}<StockInfoCard stock={selected.quote.data} loading={selected.quote.isLoading} /><CandlestickChart code={selectedCode} quote={selected.quote.data} /><div className="grid grid-cols-1 lg:grid-cols-2 gap-6"><ThemeCard theme={getTheme(selectedCode)} /><ValuationCard valuation={selected.valuation.data} loading={selected.valuation.isLoading} error={selected.valuation.isError ? (selected.valuation.error as Error).message : undefined} /></div><div className="grid grid-cols-1 lg:grid-cols-2 gap-6"><ChipCard chip={selected.chip.data} loading={selected.chip.isLoading} error={selected.chip.isError ? (selected.chip.error as Error).message : undefined} /><TradingCard signal={signal} currentPrice={selected.quote.data?.price} /></div><div className="py-4 text-center border-t border-border/30"><p className="text-xs text-muted-foreground/60">⚠️ 即時價格只解決資料新鮮度，不等於可獲利訊號；操作判讀為規則式輔助，仍須自行控制部位與停損。</p></div></div> : <div className="flex h-96 items-center justify-center text-muted-foreground">請新增觀察股票</div>}</main>
    </div>
  </div>;
}
