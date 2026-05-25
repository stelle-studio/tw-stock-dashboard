# 台股研究儀表板：即時化改版

本版已將 Skywork 原始預覽樣板改為「真實資料來源架構」。原始檔案中的固定股價、隨機產生 K 線、固定法人與估值資料均不再作為畫面資料來源。

## 資料來源與限制

| 模組 | 資料來源 | 更新性質 | 備註 |
| --- | --- | --- | --- |
| 個股即時行情 | TWSE MIS 基本市況報導 | 前端每 10 秒刷新 | 交易時段顯示即時狀態；盤後顯示最新可用行情 |
| 日／週／月 K | FinMind `TaiwanStockPrice` | 資料源發布後更新 | 週／月由日 K 彙整 |
| PER／PBR／殖利率 | FinMind `TaiwanStockPER` | 資料源發布後更新 | 不再顯示無來源的 ROE／EPS 同業比較 |
| 法人籌碼 | FinMind `TaiwanStockInstitutionalInvestorsBuySell` | 資料源發布後更新 | 顯示近 5 交易日三大法人加總 |
| 15／30／60 分 K | FinMind `TaiwanStockKBar` 或瀏覽器即時觀測 | 視方案而定 | 無 KBar 權限時，只累積開啟網頁期間的報價形成 K 棒 |
| 題材熱度 | 人工研究標籤 | 非即時數據 | 介面已明確揭露，避免誤導 |

## 部署步驟

### 1. 部署 Cloudflare Worker

1. 在 Cloudflare Workers 建立新 Worker。
2. 將 `worker/tw-stock-proxy.js` 全文貼入並部署。
3. 在 Worker 的 **Settings → Variables and Secrets** 設定：
   - `FINMIND_TOKEN`：FinMind token，作為 Secret。
   - `ALLOWED_ORIGIN`：正式前端網站網址，例如 `https://你的網站.pages.dev`；測試期可暫不設定。
   - `ENABLE_FINMIND_KBAR`：只有帳戶可取得分 K 資料時才填 `true`。
4. 瀏覽 `https://你的-worker網址/api/health`，應看到 JSON 回應。

### 2. 設定前端 API 網址

1. 將 `.env.example` 複製為 `.env`。
2. 將網址改為你的 Worker 路徑，例如：

```env
VITE_STOCK_API_BASE=https://your-worker.workers.dev/api
```

### 3. 本機測試

```bash
npm install
npm run dev
```

### 4. 建置與發布

```bash
npm run build
```

將 `dist/` 部署到 Cloudflare Pages、Netlify 或 Vercel 即可。

## 本版改動的核心檔案

- `src/pages/home/Index.tsx`：即時行情首頁、觀察清單與資料狀態。
- `src/api/twStockApi.ts`：前端 API 呼叫層。
- `src/hooks/useLiveStock.ts`：即時報價輪詢與研究資料載入。
- `src/lib/indicators.ts`：由真實日 K 與法人資料生成規則式判讀。
- `src/lib/intraday.ts`：無付費分鐘 K 時，累積本機即時觀測 K 棒。
- `src/components/*`：卡片改為接收 API 資料，不再讀取模擬常數。
- `worker/tw-stock-proxy.js`：避免在瀏覽器暴露 token，並代理官方／FinMind 資料。

## 決策品質提醒

即時報價只代表資料刷新速度，不等於勝率提高。短線工具最容易造成的錯誤，是把價格跳動誤認為可重複獲利的訊號。本版把「操作建議」改成可被質疑的規則式判讀，並保留警示與停損價格，而非輸出無條件的買進建議。
