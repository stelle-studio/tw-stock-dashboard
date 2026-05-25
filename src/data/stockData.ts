// ── 共用型別：所有行情卡片一律使用實際 API 回傳，不再內建假股價 ────────────────
export interface StockBasic {
  code: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  turnover?: number;
  high: number;
  low: number;
  open: number;
  prevClose: number;
  updatedAt?: string;
  market?: string;
  source?: string;
  isRealtime?: boolean;
  traded?: boolean;
}

export interface CandleData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  ma5?: number;
  ma10?: number;
  ma20?: number;
}

export type TimeFrame = '15' | '30' | '60' | 'D' | 'W' | 'M';

export interface ThemeTag {
  id: string;
  label: string;
  heat: number;
  color: string;
}

export interface ThemeInfo {
  category: string;
  tags: ThemeTag[];
  relatedStocks: string[];
  description: string;
  trend: 'up' | 'down' | 'neutral';
  basis: string;
}

export interface ValuationInfo {
  pe: number | null;
  pb: number | null;
  dividendYield: number | null;
  date: string;
  source: string;
}

export interface ChipDay {
  date: string;
  foreign: number;
  invest: number;
  dealer: number;
}

export interface ChipInfo {
  foreign: number;
  invest: number;
  dealer: number;
  fiveDayChip: ChipDay[];
  latestDate: string;
  source: string;
}

export interface TradingSignal {
  action: '偏多觀察' | '等待回測' | '中性觀察' | '避免追價' | '資料不足';
  entryType: '突破確認' | '回測支撐' | '弱勢觀望' | '資料不足';
  entryPrice: number;
  stopLoss: number;
  target1: number;
  target2: number;
  riskReward: number;
  confidence: number;
  reasons: string[];
  warnings: string[];
  nextSupport: number;
  nextResistance: number;
  rsi: number | null;
  ma20: number | null;
  ma60: number | null;
}

export interface WatchStock {
  code: string;
  name: string;
  price?: number;
  change?: number;
  changePercent?: number;
  addedAt: string;
}

export interface KnownStock { code: string; name: string }

// 僅供快速新增，選中股票後仍會向 API 取得實際行情。
export const KNOWN_STOCKS: KnownStock[] = [
  { code: '2330', name: '台積電' },
  { code: '2317', name: '鴻海' },
  { code: '2454', name: '聯發科' },
  { code: '2308', name: '台達電' },
  { code: '2382', name: '廣達' },
  { code: '2881', name: '富邦金' },
  { code: '2412', name: '中華電' },
  { code: '3711', name: '日月光投控' },
  { code: '2886', name: '兆豐金' },
  { code: '2303', name: '聯電' },
  { code: '2002', name: '中鋼' },
  { code: '2891', name: '中信金' },
  { code: '3008', name: '大立光' },
  { code: '2345', name: '智邦' },
  { code: '3481', name: '群創' },
  { code: '6285', name: '啟碁' },
  { code: '00631L', name: '元大台灣50正2' },
];

export const DEFAULT_WATCHLIST: WatchStock[] = [
  { code: '2330', name: '台積電', addedAt: new Date().toISOString().slice(0, 10) },
  { code: '3481', name: '群創', addedAt: new Date().toISOString().slice(0, 10) },
  { code: '00631L', name: '元大台灣50正2', addedAt: new Date().toISOString().slice(0, 10) },
];

// 題材屬於研究分類，不是行情 API 可直接客觀計算的即時數據。
// 熱度為人工追蹤欄位，畫面會明確揭露，不冒充市場即時熱度。
export const THEME_MAP: Record<string, ThemeInfo> = {
  '2330': {
    category: '半導體／先進製程',
    tags: [
      { id: 't1', label: 'AI 晶片', heat: 85, color: '#f97316' },
      { id: 't2', label: '先進封裝', heat: 80, color: '#8b5cf6' },
      { id: 't3', label: '先進製程', heat: 78, color: '#06b6d4' },
    ],
    relatedStocks: ['2454', '3711', '2303'],
    description: '人工設定的研究標籤；需再以營收、公告與法說內容驗證題材是否轉化為獲利。',
    trend: 'neutral',
    basis: '人工維護，非即時新聞熱度',
  },
  '3481': {
    category: '面板／電子零組件',
    tags: [
      { id: 't1', label: '面板循環', heat: 60, color: '#f97316' },
      { id: 't2', label: '題材交易', heat: 72, color: '#8b5cf6' },
      { id: 't3', label: '成交量', heat: 70, color: '#06b6d4' },
    ],
    relatedStocks: ['2409', '6116'],
    description: '價格可能快速受到題材與量能影響；需搭配成交量、法人與風險停損規則判斷。',
    trend: 'neutral',
    basis: '人工維護，非即時新聞熱度',
  },
  '00631L': {
    category: '槓桿型 ETF／台股指數',
    tags: [
      { id: 't1', label: '槓桿曝險', heat: 92, color: '#ef4444' },
      { id: 't2', label: '短線波動', heat: 88, color: '#f97316' },
      { id: 't3', label: '非長抱設計', heat: 95, color: '#eab308' },
    ],
    relatedStocks: ['0050', '00632R'],
    description: '槓桿 ETF 具每日報酬重設與波動耗損風險，交易規則比題材標籤更重要。',
    trend: 'neutral',
    basis: '產品特性提醒',
  },
  default: {
    category: '待分類',
    tags: [
      { id: 't1', label: '待驗證', heat: 0, color: '#6b7280' },
    ],
    relatedStocks: [],
    description: '尚未建立題材追蹤標籤。可先依公告、法說與月營收建立驗證框架。',
    trend: 'neutral',
    basis: '尚未建立研究資料',
  },
};

export function getTheme(code: string): ThemeInfo {
  return THEME_MAP[code] ?? THEME_MAP.default;
}
