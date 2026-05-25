import type { CandleData, ChipInfo, StockBasic, TimeFrame, ValuationInfo } from '@/data/stockData';

interface ApiEnvelope<T> {
  ok: boolean;
  data: T;
  meta?: Record<string, unknown>;
  error?: string;
}

export interface CandleResponse {
  candles: CandleData[];
  mode: 'historical' | 'sponsor_intraday' | 'observed_only';
  notice?: string;
  source?: string;
}

function apiBase(): string {
  return (import.meta.env.VITE_STOCK_API_BASE || '').replace(/\/$/, '');
}

export function isApiConfigured(): boolean {
  return Boolean(apiBase());
}

async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const base = apiBase();
  if (!base) {
    throw new Error('尚未設定 VITE_STOCK_API_BASE。請先部署 Cloudflare Worker 並設定環境變數。');
  }
  const response = await fetch(`${base}${path}`, { signal, headers: { Accept: 'application/json' } });
  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new Error(`API 回傳格式錯誤（HTTP ${response.status}）`);
  }
  if (!response.ok || !payload.ok) {
    throw new Error(payload.error || `行情 API 失敗（HTTP ${response.status}）`);
  }
  return payload.data;
}

export function fetchQuote(code: string, signal?: AbortSignal): Promise<StockBasic> {
  return apiGet<StockBasic>(`/quote?code=${encodeURIComponent(code.trim())}`, signal);
}

export function fetchCandles(code: string, tf: TimeFrame, signal?: AbortSignal): Promise<CandleResponse> {
  return apiGet<CandleResponse>(`/candles?code=${encodeURIComponent(code)}&tf=${tf}`, signal);
}

export function fetchValuation(code: string, signal?: AbortSignal): Promise<ValuationInfo> {
  return apiGet<ValuationInfo>(`/valuation?code=${encodeURIComponent(code)}`, signal);
}

export function fetchChip(code: string, signal?: AbortSignal): Promise<ChipInfo> {
  return apiGet<ChipInfo>(`/chips?code=${encodeURIComponent(code)}`, signal);
}
