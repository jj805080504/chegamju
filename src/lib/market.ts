import "server-only";

export interface DailyPoint {
  date: string; // YYYY-MM-DD
  close: number;
}

export interface MarketQuote {
  ticker: string;
  currency: string;
  price: number;
  dayChangePct: number;
  ret1w: number;
  ret1m: number;
  ret3m: number;
  ret6m: number;
  high6m: number;
  low6m: number;
  pos6m: number; // 0..100 position within 6-month range
  series: DailyPoint[];
  fetchedAt: string;
  ok: boolean;
  error?: string;
}

const MARKET_TTL_MS = 15 * 60 * 1000; // 15-minute server cache for live equity quotes

const marketGlobal = globalThis as unknown as {
  __marketCache?: Map<string, { quote: MarketQuote; ts: number }>;
};
if (!marketGlobal.__marketCache) marketGlobal.__marketCache = new Map();

function pct(latest: number, past: number): number {
  if (!past || !Number.isFinite(past) || !Number.isFinite(latest)) return 0;
  return Number((((latest - past) / past) * 100).toFixed(2));
}

export async function fetchMarketQuote(ticker: string): Promise<MarketQuote> {
  const key = ticker.toUpperCase();
  const cached = marketGlobal.__marketCache!.get(key);
  if (cached && Date.now() - cached.ts < MARKET_TTL_MS) {
    return cached.quote;
  }

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=6mo&interval=1d`;
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(6500),
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const json = await res.json();
    const result = json?.chart?.result?.[0];
    if (!result) throw new Error("Empty Yahoo Finance chart payload");

    const meta = result.meta ?? {};
    const timestamps: number[] = result.timestamp ?? [];
    const closesRaw: (number | null)[] = result.indicators?.quote?.[0]?.close ?? [];

    const points: DailyPoint[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const c = closesRaw[i];
      if (typeof c === "number" && Number.isFinite(c) && c > 0) {
        const dt = new Date(timestamps[i] * 1000).toISOString().slice(0, 10);
        points.push({ date: dt, close: Number(c.toFixed(2)) });
      }
    }

    if (points.length < 2) throw new Error("Insufficient price history");

    const latest = typeof meta.regularMarketPrice === "number" ? meta.regularMarketPrice : points[points.length - 1].close;
    const prevDay = points[points.length - 2].close;
    const idx1w = Math.max(0, points.length - 6);
    const idx1m = Math.max(0, points.length - 22);
    const idx3m = Math.max(0, points.length - 64);

    const allCloses = points.map((p) => p.close);
    const high6m = Math.max(...allCloses, latest);
    const low6m = Math.min(...allCloses, latest);
    const pos6m = high6m > low6m ? Math.round(((latest - low6m) / (high6m - low6m)) * 100) : 50;

    // Keep last ~66 trading days (~3.2 months) for clean sparklines & backtest curves
    const series = points.slice(-66);

    const quote: MarketQuote = {
      ticker,
      currency: meta.currency ?? (ticker.endsWith(".KS") || ticker.endsWith(".KQ") ? "KRW" : "USD"),
      price: Number(latest.toFixed(2)),
      dayChangePct: pct(latest, prevDay),
      ret1w: pct(latest, points[idx1w].close),
      ret1m: pct(latest, points[idx1m].close),
      ret3m: pct(latest, points[idx3m].close),
      ret6m: pct(latest, points[0].close),
      high6m: Number(high6m.toFixed(2)),
      low6m: Number(low6m.toFixed(2)),
      pos6m,
      series,
      fetchedAt: new Date().toISOString(),
      ok: true,
    };

    marketGlobal.__marketCache!.set(key, { quote, ts: Date.now() });
    return quote;
  } catch (err) {
    // Return graceful degraded record instead of breaking SSR
    return {
      ticker,
      currency: ticker.endsWith(".KS") || ticker.endsWith(".KQ") ? "KRW" : "USD",
      price: 0,
      dayChangePct: 0,
      ret1w: 0,
      ret1m: 0,
      ret3m: 0,
      ret6m: 0,
      high6m: 0,
      low6m: 0,
      pos6m: 50,
      series: [],
      fetchedAt: new Date().toISOString(),
      ok: false,
      error: err instanceof Error ? err.message : "시세 조회 실패",
    };
  }
}

export async function fetchMarketBatch(tickers: string[]): Promise<Record<string, MarketQuote>> {
  const unique = Array.from(new Set(tickers));
  const out: Record<string, MarketQuote> = {};
  const chunkSize = 12;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    const res = await Promise.all(chunk.map((t) => fetchMarketQuote(t)));
    for (const q of res) {
      out[q.ticker] = q;
    }
  }
  return out;
}

export function formatPrice(price: number, currency: string): string {
  if (!price || !Number.isFinite(price)) return "—";
  if (currency === "KRW") return `${Math.round(price).toLocaleString("ko-KR")}원`;
  if (currency === "JPY") return `¥${Math.round(price).toLocaleString("ko-KR")}`;
  if (currency === "EUR") return `€${price.toFixed(2)}`;
  return `$${price.toFixed(2)}`;
}
