/**
 * Cloudflare Worker - 台股即時行情代理
 * Routes:
 *   GET /api/quote?code=2330       TWSE MIS 盤中行情，無需 FinMind token
 *   GET /api/candles?code=2330&tf=D|W|M|15|30|60
 *   GET /api/valuation?code=2330
 *   GET /api/chips?code=2330
 *
 * Worker secrets / variables:
 *   FINMIND_TOKEN        建議設定；歷史 K、估值、法人資料使用
 *   ENABLE_FINMIND_KBAR  若帳戶可使用 TaiwanStockKBar，設定為 true
 *   ALLOWED_ORIGIN       前端正式網址；開發階段可留空（允許 *）
 */
const FINMIND_BASE = 'https://api.finmindtrade.com/api/v4/data';
const MIS_BASE = 'https://mis.twse.com.tw/stock/api/getStockInfo.jsp';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    try {
      if (!url.pathname.startsWith('/api/')) return json({ ok: false, error: 'Not found' }, 404, cors);
      const route = url.pathname.slice(5);
      const code = sanitizeCode(url.searchParams.get('code'));
      if (route !== 'health' && !code) return json({ ok: false, error: '請提供合法股票代碼' }, 400, cors);
      if (route === 'health') return json({ ok: true, data: { service: 'tw-stock-proxy', finmind: Boolean(env.FINMIND_TOKEN), intradayKbar: env.ENABLE_FINMIND_KBAR === 'true' } }, 200, cors);
      if (route === 'quote') return json({ ok: true, data: await getRealtimeQuote(code) }, 200, cors);
      if (route === 'candles') return json({ ok: true, data: await getCandles(code, url.searchParams.get('tf') || 'D', env) }, 200, cors);
      if (route === 'valuation') return json({ ok: true, data: await getValuation(code, env) }, 200, cors);
      if (route === 'chips') return json({ ok: true, data: await getChips(code, env) }, 200, cors);
      return json({ ok: false, error: 'Unknown API route' }, 404, cors);
    } catch (error) {
      return json({ ok: false, error: error instanceof Error ? error.message : '伺服器錯誤' }, 502, cors);
    }
  },
};

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '*';
  const allowed = env.ALLOWED_ORIGIN || '*';
  return {
    'Access-Control-Allow-Origin': allowed === '*' ? '*' : (origin === allowed ? origin : allowed),
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
  };
}
function json(body, status, headers) { return new Response(JSON.stringify(body), { status, headers }); }
function sanitizeCode(value) { const code = String(value || '').trim().toUpperCase(); return /^[0-9A-Z]{4,8}$/.test(code) ? code : ''; }
function numeric(value) { const n = Number(String(value ?? '').replace(/,/g, '').replace(/^-$/, '')); return Number.isFinite(n) ? n : 0; }
function nullable(value) { const n = Number(String(value ?? '').replace(/,/g, '')); return Number.isFinite(n) && String(value ?? '').trim() !== '' ? n : null; }
function ymd(date) { return date.toISOString().slice(0, 10); }
function daysAgo(days) { const date = new Date(); date.setDate(date.getDate() - days); return ymd(date); }
function isFreshTaipeiTick(timestamp) {
  const quoteTime = new Date(timestamp).getTime();
  if (!Number.isFinite(quoteTime)) return false;
  const lag = Date.now() - quoteTime;
  return lag >= -30000 && lag <= 120000;
}

async function getRealtimeQuote(code) {
  const channels = `tse_${code}.tw|otc_${code}.tw`;
  const endpoint = `${MIS_BASE}?ex_ch=${encodeURIComponent(channels)}&json=1&delay=0&_=${Date.now()}`;
  const response = await fetch(endpoint, { headers: { Referer: 'https://mis.twse.com.tw/stock/index.jsp', Accept: 'application/json' } });
  if (!response.ok) throw new Error(`證交所即時行情連線失敗（${response.status}）`);
  const payload = await response.json();
  const item = (payload.msgArray || []).find(row => row.c === code && (row.n || row.nf));
  if (!item) throw new Error(`查無 ${code} 的上市／上櫃即時行情`);
  const previous = numeric(item.y);
  const tradedPrice = numeric(item.z);
  const price = tradedPrice || previous;
  const change = price - previous;
  const dateText = String(item.d || '').replaceAll('/', '');
  const date = /^\d{8}$/.test(dateText) ? `${dateText.slice(0, 4)}-${dateText.slice(4, 6)}-${dateText.slice(6, 8)}` : ymd(new Date());
  const time = /^\d{2}:\d{2}:\d{2}$/.test(item.t || '') ? item.t : '00:00:00';
  return {
    code,
    name: item.n || item.nf || code,
    market: item.ex || '',
    price,
    change: Number(change.toFixed(2)),
    changePercent: previous ? Number(((change / previous) * 100).toFixed(2)) : 0,
    open: numeric(item.o),
    high: numeric(item.h),
    low: numeric(item.l),
    prevClose: previous,
    volume: Math.round(numeric(item.v)),
    updatedAt: `${date}T${time}+08:00`,
    source: 'TWSE MIS',
    isRealtime: tradedPrice > 0 && isFreshTaipeiTick(`${date}T${time}+08:00`),
    traded: tradedPrice > 0,
  };
}

async function finmind(dataset, code, startDate, env) {
  const params = new URLSearchParams({ dataset, data_id: code, start_date: startDate });
  const headers = { Accept: 'application/json' };
  if (env.FINMIND_TOKEN) headers.Authorization = `Bearer ${env.FINMIND_TOKEN}`;
  const response = await fetch(`${FINMIND_BASE}?${params.toString()}`, { headers });
  const payload = await response.json();
  if (!response.ok || payload.status !== 200) {
    const message = payload.msg || payload.message || `${dataset} 資料讀取失敗`;
    throw new Error(message);
  }
  return Array.isArray(payload.data) ? payload.data : [];
}

function normalizeDaily(row) {
  return {
    date: String(row.date).slice(0, 10),
    open: numeric(row.open),
    high: numeric(row.max ?? row.high),
    low: numeric(row.min ?? row.low),
    close: numeric(row.close),
    volume: Math.round(numeric(row.Trading_Volume ?? row.volume) / 1000),
  };
}
function aggregate(candles, period) {
  const map = new Map();
  candles.forEach(candle => {
    const d = new Date(`${candle.date}T00:00:00+08:00`);
    let key;
    if (period === 'M') key = candle.date.slice(0, 7);
    else { const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day); key = ymd(d); }
    const item = map.get(key);
    if (!item) map.set(key, { ...candle, date: key });
    else { item.high = Math.max(item.high, candle.high); item.low = Math.min(item.low, candle.low); item.close = candle.close; item.volume += candle.volume; }
  });
  return Array.from(map.values());
}
function aggregateMinutes(rows, minutes) {
  const buckets = new Map();
  rows.forEach(row => {
    const timestamp = new Date(row.date || row.datetime || row.time).getTime();
    if (!Number.isFinite(timestamp)) return;
    const bucket = Math.floor(timestamp / (minutes * 60000)) * minutes * 60000;
    const candle = { date: new Date(bucket).toISOString(), open: numeric(row.open), high: numeric(row.max ?? row.high), low: numeric(row.min ?? row.low), close: numeric(row.close), volume: Math.round(numeric(row.volume ?? row.Trading_Volume) / 1000) };
    const item = buckets.get(bucket);
    if (!item) buckets.set(bucket, candle);
    else { item.high = Math.max(item.high, candle.high); item.low = Math.min(item.low, candle.low); item.close = candle.close; item.volume += candle.volume; }
  });
  return Array.from(buckets.values()).sort((a, b) => a.date.localeCompare(b.date));
}

async function getCandles(code, timeframe, env) {
  const tf = ['15', '30', '60', 'D', 'W', 'M'].includes(timeframe) ? timeframe : 'D';
  if (['15', '30', '60'].includes(tf)) {
    if (env.ENABLE_FINMIND_KBAR !== 'true') return { candles: [], mode: 'observed_only', notice: '未啟用 FinMind 分 K 權限，前端將累積開啟期間的即時報價。', source: 'TWSE MIS observed ticks' };
    try {
      const raw = await finmind('TaiwanStockKBar', code, daysAgo(14), env);
      return { candles: aggregateMinutes(raw, Number(tf)).slice(-120), mode: 'sponsor_intraday', source: 'FinMind TaiwanStockKBar' };
    } catch (error) {
      return { candles: [], mode: 'observed_only', notice: `分鐘 K 權限或資料無法取得：${error.message}`, source: 'TWSE MIS observed ticks' };
    }
  }
  const startDate = tf === 'M' ? daysAgo(1800) : tf === 'W' ? daysAgo(720) : daysAgo(260);
  const rows = await finmind('TaiwanStockPrice', code, startDate, env);
  const daily = rows.map(normalizeDaily).filter(c => c.close > 0).sort((a, b) => a.date.localeCompare(b.date));
  const candles = tf === 'W' || tf === 'M' ? aggregate(daily, tf) : daily;
  return { candles: candles.slice(-160), mode: 'historical', source: 'FinMind TaiwanStockPrice' };
}

async function getValuation(code, env) {
  const rows = await finmind('TaiwanStockPER', code, daysAgo(120), env);
  const latest = rows.filter(row => row.date).sort((a, b) => String(a.date).localeCompare(String(b.date))).at(-1);
  if (!latest) return { pe: null, pb: null, dividendYield: null, date: '', source: 'FinMind TaiwanStockPER' };
  return {
    pe: nullable(latest.PER ?? latest.pe),
    pb: nullable(latest.PBR ?? latest.pbr),
    dividendYield: nullable(latest.dividend_yield ?? latest.DividendYield ?? latest.yield),
    date: String(latest.date).slice(0, 10),
    source: 'FinMind TaiwanStockPER',
  };
}
function category(name) {
  const text = String(name || '').toLowerCase();
  if (text.includes('foreign') || text.includes('外資')) return 'foreign';
  if (text.includes('trust') || text.includes('投信')) return 'invest';
  if (text.includes('dealer') || text.includes('自營')) return 'dealer';
  return '';
}
function netLots(row) {
  const net = nullable(row.buy_sell ?? row.net ?? row.buy_sell_amount);
  const raw = net !== null ? net : numeric(row.buy) - numeric(row.sell);
  return Math.round(raw / 1000);
}
async function getChips(code, env) {
  const rows = await finmind('TaiwanStockInstitutionalInvestorsBuySell', code, daysAgo(35), env);
  const byDate = new Map();
  rows.forEach(row => {
    const date = String(row.date || '').slice(0, 10);
    const type = category(row.name ?? row.investor ?? row.category);
    if (!date || !type) return;
    const item = byDate.get(date) || { date, foreign: 0, invest: 0, dealer: 0 };
    item[type] += netLots(row);
    byDate.set(date, item);
  });
  const five = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date)).slice(-5);
  const sums = five.reduce((total, item) => ({ foreign: total.foreign + item.foreign, invest: total.invest + item.invest, dealer: total.dealer + item.dealer }), { foreign: 0, invest: 0, dealer: 0 });
  return { ...sums, fiveDayChip: five, latestDate: five.at(-1)?.date || '', source: 'FinMind Institutional Investors' };
}
