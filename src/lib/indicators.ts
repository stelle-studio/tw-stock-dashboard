import type { CandleData, ChipInfo, StockBasic, TradingSignal, ValuationInfo } from '@/data/stockData';

export function movingAverage(values: number[], period: number): number | null {
  if (values.length < period) return null;
  const selected = values.slice(-period);
  return selected.reduce((sum, value) => sum + value, 0) / period;
}

export function withMovingAverages(candles: CandleData[]): CandleData[] {
  return candles.map((candle, index) => {
    const closes = candles.slice(0, index + 1).map(item => item.close);
    const ma5 = movingAverage(closes, 5);
    const ma10 = movingAverage(closes, 10);
    const ma20 = movingAverage(closes, 20);
    return {
      ...candle,
      ...(ma5 !== null ? { ma5: Number(ma5.toFixed(2)) } : {}),
      ...(ma10 !== null ? { ma10: Number(ma10.toFixed(2)) } : {}),
      ...(ma20 !== null ? { ma20: Number(ma20.toFixed(2)) } : {}),
    };
  });
}

export function calculateRsi(candles: CandleData[], period = 14): number | null {
  if (candles.length <= period) return null;
  let gains = 0;
  let losses = 0;
  const selected = candles.slice(-(period + 1));
  for (let i = 1; i < selected.length; i += 1) {
    const change = selected[i].close - selected[i - 1].close;
    if (change >= 0) gains += change;
    else losses += Math.abs(change);
  }
  if (losses === 0) return 100;
  const rs = (gains / period) / (losses / period);
  return Number((100 - 100 / (1 + rs)).toFixed(1));
}

function roundPrice(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value >= 1000) return Math.round(value);
  if (value >= 100) return Number(value.toFixed(1));
  return Number(value.toFixed(2));
}

function averageTrueRange(candles: CandleData[], period = 14): number | null {
  if (candles.length <= period) return null;
  const segment = candles.slice(-(period + 1));
  const ranges: number[] = [];
  for (let i = 1; i < segment.length; i += 1) {
    const c = segment[i];
    const prev = segment[i - 1];
    ranges.push(Math.max(c.high - c.low, Math.abs(c.high - prev.close), Math.abs(c.low - prev.close)));
  }
  return ranges.reduce((sum, r) => sum + r, 0) / ranges.length;
}

export function buildTradingSignal(
  quote: StockBasic | undefined,
  candles: CandleData[] | undefined,
  valuation: ValuationInfo | undefined,
  chip: ChipInfo | undefined,
): TradingSignal {
  if (!quote || !candles || candles.length < 20) {
    return {
      action: '資料不足', entryType: '資料不足', entryPrice: 0, stopLoss: 0, target1: 0, target2: 0,
      riskReward: 0, confidence: 0, reasons: [], warnings: ['日 K 歷史資料不足，暫不產生進出場判讀。'],
      nextSupport: 0, nextResistance: 0, rsi: null, ma20: null, ma60: null,
    };
  }

  const closes = candles.map(c => c.close);
  const price = quote.price || candles[candles.length - 1].close;
  const ma20 = movingAverage(closes, 20);
  const ma60 = movingAverage(closes, 60);
  const rsi = calculateRsi(candles);
  const atr = averageTrueRange(candles) || price * 0.03;
  const recent = candles.slice(-20);
  const support = Math.min(...recent.map(c => c.low));
  const resistance = Math.max(...recent.map(c => c.high));
  const avgVolume = recent.slice(0, -1).reduce((sum, c) => sum + c.volume, 0) / Math.max(recent.length - 1, 1);
  const latestVolume = recent[recent.length - 1].volume;
  const volumeRatio = avgVolume > 0 ? latestVolume / avgVolume : 1;
  const institutionNet = chip ? chip.foreign + chip.invest + chip.dealer : null;

  let score = 40;
  const reasons: string[] = [];
  const warnings: string[] = [];
  if (ma20 !== null && price > ma20) { score += 12; reasons.push('現價位於 MA20 之上'); }
  else { score -= 10; warnings.push('現價仍低於 MA20，趨勢尚未轉強'); }
  if (ma60 !== null && price > ma60) { score += 10; reasons.push('現價維持在 MA60 之上'); }
  if (rsi !== null && rsi >= 45 && rsi <= 68) { score += 8; reasons.push(`RSI ${rsi}，未落入明顯過熱區`); }
  if (rsi !== null && rsi > 75) { score -= 12; warnings.push(`RSI ${rsi} 偏熱，追價風險提高`); }
  if (volumeRatio >= 1.25) { score += 8; reasons.push(`成交量約為近 20 日均量 ${volumeRatio.toFixed(1)} 倍`); }
  if (institutionNet !== null && institutionNet > 0) { score += 10; reasons.push('近五日三大法人合計呈買超'); }
  if (institutionNet !== null && institutionNet < 0) { score -= 10; warnings.push('近五日三大法人合計呈賣超'); }
  if (valuation?.pe !== null && valuation?.pe !== undefined && valuation.pe > 0 && valuation.pe < 25) {
    score += 5;
    reasons.push(`最新揭露本益比 ${valuation.pe.toFixed(2)} 倍`);
  }
  score = Math.max(0, Math.min(100, score));

  let action: TradingSignal['action'] = '中性觀察';
  let entryType: TradingSignal['entryType'] = '回測支撐';
  if (score >= 72 && price <= resistance * 1.02) { action = '偏多觀察'; entryType = '突破確認'; }
  else if (score >= 58) { action = '等待回測'; entryType = '回測支撐'; }
  else if (score < 40) { action = '避免追價'; entryType = '弱勢觀望'; }

  const entryPrice = ma20 && price > ma20 * 1.04 ? ma20 : price;
  const stopLoss = Math.min(entryPrice - atr * 1.4, support);
  const risk = Math.max(entryPrice - stopLoss, atr);
  const target1 = entryPrice + risk * 1.5;
  const target2 = entryPrice + risk * 2.5;
  if (!warnings.length) warnings.push('規則式訊號不能替代事件風險、財報與部位控管。');

  return {
    action,
    entryType,
    entryPrice: roundPrice(entryPrice),
    stopLoss: roundPrice(stopLoss),
    target1: roundPrice(target1),
    target2: roundPrice(target2),
    riskReward: 2.5,
    confidence: score,
    reasons: reasons.slice(0, 5),
    warnings: warnings.slice(0, 4),
    nextSupport: roundPrice(support),
    nextResistance: roundPrice(resistance),
    rsi,
    ma20: ma20 === null ? null : roundPrice(ma20),
    ma60: ma60 === null ? null : roundPrice(ma60),
  };
}
