import type { CandleData, StockBasic, TimeFrame } from '@/data/stockData';
import { withMovingAverages } from './indicators';

interface ObservedTick { ts: number; price: number; volume: number }

function storageKey(code: string): string { return `twstock.observed.${code}`; }

export function rememberQuote(quote: StockBasic): void {
  if (!quote.price || !quote.updatedAt || !quote.traded) return;
  const ts = new Date(quote.updatedAt).getTime();
  if (!Number.isFinite(ts)) return;
  const key = storageKey(quote.code);
  let existing: ObservedTick[] = [];
  try { existing = JSON.parse(localStorage.getItem(key) || '[]') as ObservedTick[]; } catch { existing = []; }
  const last = existing[existing.length - 1];
  if (last?.ts === ts) return;
  existing.push({ ts, price: quote.price, volume: quote.volume });
  const cutoff = Date.now() - 1000 * 60 * 60 * 24 * 7;
  localStorage.setItem(key, JSON.stringify(existing.filter(t => t.ts >= cutoff).slice(-3000)));
}

export function observedCandles(code: string, tf: Extract<TimeFrame, '15' | '30' | '60'>): CandleData[] {
  let ticks: ObservedTick[] = [];
  try { ticks = JSON.parse(localStorage.getItem(storageKey(code)) || '[]') as ObservedTick[]; } catch { ticks = []; }
  if (!ticks.length) return [];
  const minutes = Number(tf);
  const bucketMs = minutes * 60 * 1000;
  const buckets = new Map<number, ObservedTick[]>();
  ticks.forEach(tick => {
    const bucket = Math.floor(tick.ts / bucketMs) * bucketMs;
    const group = buckets.get(bucket) || [];
    group.push(tick);
    buckets.set(bucket, group);
  });
  const candles = Array.from(buckets.entries()).sort((a, b) => a[0] - b[0]).map(([time, group]) => {
    const prices = group.map(item => item.price);
    return {
      date: new Date(time).toLocaleString('zh-TW', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }),
      open: group[0].price,
      high: Math.max(...prices),
      low: Math.min(...prices),
      close: group[group.length - 1].price,
      volume: Math.max(group[group.length - 1].volume - group[0].volume, 0),
    };
  });
  return withMovingAverages(candles);
}
