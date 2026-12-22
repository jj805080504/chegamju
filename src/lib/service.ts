import "server-only";
import { unstable_cache } from "next/cache";
import {
  fetchAllCategoriesKo,
  fetchCategoryRankings,
  fetchEntityOverview,
  fetchQuestionResults,
  fetchCategoryQuestions,
  genrankCategoryUrl,
  genrankEntityUrl,
  genrankQuestionUrl,
  formatWeekLabel,
  getGenRankCacheStats,
  type GenRankRun,
} from "./genrank";
import { fetchMarketBatch, fetchMarketQuote, type MarketQuote } from "./market";
import {
  STOCK_UNIVERSE,
  FEATURED_CATEGORIES,
  FEATURED_QUESTIONS,
  findMappingByEntityName,
  findMappingByRouteSlug,
  naverFinanceUrl,
  yahooFinanceUrl,
  dartSearchUrl,
  type StockBrandMapping,
} from "./universe";

export type QuadrantId = "mindshare-lead" | "dual-strength" | "market-lead" | "dual-lag";

export interface ChegamStockRow {
  routeSlug: string;
  companyKo: string;
  ticker: string;
  market: StockBrandMapping["market"];
  sector: StockBrandMapping["sector"];
  sectorKo: string;
  krxCode?: string;
  brandRelation: string;

  // Live GenRank metrics
  entityId: string;
  entitySlug: string;
  matchedBrandName: string;
  primaryCategoryKey: string;
  primaryCategoryKo: string;
  categoryRank: number;
  previousRank: number | null;
  rankDelta: number | null;
  genrankScore: number;
  matchedCategoryCount: number;
  genrankEntityUrl: string;
  genrankCategoryUrl: string;

  // Live Market metrics
  quote: MarketQuote;
  alpha1m: number;
  alpha3m: number;
  alpha6m: number;
  benchmarkName: string;

  divergenceScore: number;
  quadrant: QuadrantId;
  quadrantLabel: string;

  naverUrl: string | null;
  yahooUrl: string;
  dartUrl: string | null;
}

export interface QuestionSpreadFinding {
  slug: string;
  text: string;
  genrankQuestionUrl: string;
  bestModel: string;
  bestRet3m: number;
  worstModel: string;
  worstRet3m: number;
  spreadPct: number;
  modelCount: number;
}

export interface AggregateDiscovery {
  totalTracked: number;
  krCount: number;
  globalCount: number;
  kospi1m: number;
  kospi3m: number;
  kospi6m: number;
  nasdaq3m: number;
  krTopAvg3m: number;
  krTopAvg1m: number;
  globalAvg3m: number;
  krAlpha3m: number;
  krOutperformCount: number;
  rank1TotalCount: number;
  rank1NegativeCount: number;
  mindshareLeadCount: number;
  dualStrengthCount: number;
  topDivergence: ChegamStockRow | null;
  topDualStrength: ChegamStockRow | null;
  top1mMover: ChegamStockRow | null;
  rankRisersCount: number;
  questionSpread: QuestionSpreadFinding | null;
}

export interface HomeSnapshot {
  run: GenRankRun;
  weekLabel: string;
  stocks: ChegamStockRow[];
  kospi: MarketQuote;
  nasdaq: MarketQuote;
  discovery: AggregateDiscovery;
  degradedQuotes: number;
  cacheStats: ReturnType<typeof getGenRankCacheStats>;
  featuredCategories: typeof FEATURED_CATEGORIES;
  featuredQuestions: typeof FEATURED_QUESTIONS;
}

function classifyQuadrant(
  rank: number,
  score: number,
  ret3m: number,
  alpha3m: number
): { quadrant: QuadrantId; label: string; divergenceScore: number } {
  const highMindshare = rank <= 2 || score >= 180;
  const strongMarket = ret3m >= 0 || alpha3m >= 12;

  const mindshareStrength = Math.min(
    100,
    Math.round((Math.log10(Math.max(10, score)) / Math.log10(1300)) * 75 + (rank === 1 ? 25 : rank === 2 ? 15 : 6))
  );
  const marketCooling = Math.max(-40, Math.min(45, -ret3m));
  const divergenceScore = Number((mindshareStrength * 0.65 + marketCooling * 0.85).toFixed(1));

  if (highMindshare && !strongMarket) {
    return { quadrant: "mindshare-lead", label: "체감 선행 · 주가 미반영", divergenceScore };
  }
  if (highMindshare && strongMarket) {
    return { quadrant: "dual-strength", label: "체감 · 주가 동반 강세", divergenceScore };
  }
  if (!highMindshare && strongMarket) {
    return { quadrant: "market-lead", label: "주가 선반영 · 체감 보합", divergenceScore };
  }
  return { quadrant: "dual-lag", label: "체감 · 주가 동반 조정", divergenceScore };
}

async function computeHomeSnapshot(): Promise<HomeSnapshot> {
  // 1. Live GenRank categories + 6 key sector rankings + 1 flagship question for cross-AI spread discovery
  const [{ data: catData, run }, featuredQRes, ...sectorRankings] = await Promise.all([
    fetchAllCategoriesKo(),
    fetchQuestionResults("electric-cars-offer-value-money-ko").catch(() => null),
    fetchCategoryRankings("services-telecom", 15).catch(() => null),
    fetchCategoryRankings("services-financial", 15).catch(() => null),
    fetchCategoryRankings("products-vehicles", 15).catch(() => null),
    fetchCategoryRankings("products-home", 15).catch(() => null),
    fetchCategoryRankings("products-food-instant", 15).catch(() => null),
    fetchCategoryRankings("products-beauty-devices", 15).catch(() => null),
  ]);

  const entityHits = new Map<
    string,
    { id: string; slug: string; name: string; score: number; rank: number; catKey: string; catKo: string }[]
  >();
  for (const c of catData.categories ?? []) {
    const leaders = c.leaders ?? [];
    leaders.forEach((ld, idx) => {
      const k = ld.name.trim().toLowerCase();
      const arr = entityHits.get(k) ?? [];
      arr.push({
        id: ld.id,
        slug: ld.slug,
        name: ld.name,
        score: ld.score,
        rank: idx + 1,
        catKey: c.key,
        catKo: c.name_ko || c.name_en,
      });
      entityHits.set(k, arr);
    });
  }

  const prevRankById = new Map<string, { rank: number; prev: number | null; score: number; catKey: string; catKo: string }>();
  for (const sr of sectorRankings) {
    if (!sr?.data?.rankings) continue;
    const ck = sr.data.category.key;
    const cko = sr.data.category.name_ko;
    for (const r of sr.data.rankings) {
      if (!prevRankById.has(r.id)) {
        prevRankById.set(r.id, { rank: r.rank, prev: r.previous_rank, score: r.score, catKey: ck, catKo: cko });
      }
    }
  }

  // Collect extra tickers mentioned in the featured question (e.g., TSLA, 1211.HK) so we fetch once in one batch
  const extraQuestionTickers = new Set<string>();
  if (featuredQRes?.data?.responses) {
    for (const resp of featuredQRes.data.responses) {
      for (const ent of resp.entities ?? []) {
        const listed = findMappingByEntityName(ent.name);
        if (listed) extraQuestionTickers.add(listed.ticker);
      }
    }
  }

  // 2. Fetch ALL 44 universe tickers + extra question tickers + KOSPI + NASDAQ in parallel
  const allTickers = [...STOCK_UNIVERSE.map((u) => u.ticker), ...Array.from(extraQuestionTickers), "^KS11", "^IXIC"];
  const quotes = await fetchMarketBatch(allTickers);
  const kospi = quotes["^KS11"];
  const nasdaq = quotes["^IXIC"];

  const stocks: ChegamStockRow[] = [];
  let degradedQuotes = 0;

  for (const mapping of STOCK_UNIVERSE) {
    const matches: { id: string; slug: string; name: string; score: number; rank: number; catKey: string; catKo: string }[] = [];
    for (const gName of mapping.genrankNames) {
      const found = entityHits.get(gName.trim().toLowerCase());
      if (found) matches.push(...found);
    }

    const rankMatch = prevRankById.get(mapping.primaryEntityId);
    matches.sort((a, b) => b.score - a.score);
    const best = matches[0];

    const entityId = best?.id ?? mapping.primaryEntityId;
    const entitySlug = best?.slug ?? mapping.primaryEntitySlug;
    const matchedBrandName = best?.name ?? mapping.genrankNames[0];
    const primaryCategoryKey = best?.catKey ?? rankMatch?.catKey ?? mapping.primaryCategoryKey;
    const catObj = catData.categories?.find((c) => c.key === primaryCategoryKey);
    const primaryCategoryKo = best?.catKo ?? rankMatch?.catKo ?? catObj?.name_ko ?? primaryCategoryKey;
    const categoryRank = best?.rank ?? rankMatch?.rank ?? 1;
    const genrankScore = Number((best?.score ?? rankMatch?.score ?? 0).toFixed(1));

    const prevInfo = prevRankById.get(entityId) ?? rankMatch;
    const previousRank = prevInfo?.prev ?? null;
    const rankDelta = previousRank != null ? previousRank - prevInfo!.rank : null;

    const quote = quotes[mapping.ticker];
    if (!quote?.ok) degradedQuotes += 1;

    const isKr = mapping.market === "KRX" || mapping.market === "KOSDAQ";
    const bench = isKr ? kospi : nasdaq;
    const benchmarkName = isKr ? "코스피" : "나스닥";

    const alpha1m = quote?.ok && bench?.ok ? Number((quote.ret1m - bench.ret1m).toFixed(2)) : 0;
    const alpha3m = quote?.ok && bench?.ok ? Number((quote.ret3m - bench.ret3m).toFixed(2)) : 0;
    const alpha6m = quote?.ok && bench?.ok ? Number((quote.ret6m - bench.ret6m).toFixed(2)) : 0;

    const { quadrant, label, divergenceScore } = classifyQuadrant(
      categoryRank,
      genrankScore,
      quote?.ret3m ?? 0,
      alpha3m
    );

    const uniqueCats = new Set(matches.map((m) => m.catKey));

    stocks.push({
      routeSlug: mapping.routeSlug,
      companyKo: mapping.companyKo,
      ticker: mapping.ticker,
      market: mapping.market,
      sector: mapping.sector,
      sectorKo: mapping.sectorKo,
      krxCode: mapping.krxCode,
      brandRelation: mapping.brandRelation,
      entityId,
      entitySlug,
      matchedBrandName,
      primaryCategoryKey,
      primaryCategoryKo,
      categoryRank,
      previousRank,
      rankDelta,
      genrankScore,
      matchedCategoryCount: Math.max(1, uniqueCats.size),
      genrankEntityUrl: genrankEntityUrl(entitySlug),
      genrankCategoryUrl: genrankCategoryUrl(primaryCategoryKey),
      quote,
      alpha1m,
      alpha3m,
      alpha6m,
      benchmarkName,
      divergenceScore,
      quadrant,
      quadrantLabel: label,
      naverUrl: naverFinanceUrl(mapping.krxCode),
      yahooUrl: yahooFinanceUrl(mapping.ticker),
      dartUrl: mapping.krxCode ? dartSearchUrl(mapping.companyKo) : null,
    });
  }

  stocks.sort((a, b) => b.divergenceScore - a.divergenceScore);

  const validKr = stocks.filter((s) => (s.market === "KRX" || s.market === "KOSDAQ") && s.quote.ok);
  const validGlobal = stocks.filter((s) => (s.market === "US" || s.market === "GLOBAL") && s.quote.ok);
  const krTopAvg3m = validKr.length
    ? Number((validKr.reduce((acc, s) => acc + s.quote.ret3m, 0) / validKr.length).toFixed(2))
    : 0;
  const krTopAvg1m = validKr.length
    ? Number((validKr.reduce((acc, s) => acc + s.quote.ret1m, 0) / validKr.length).toFixed(2))
    : 0;
  const globalAvg3m = validGlobal.length
    ? Number((validGlobal.reduce((acc, s) => acc + s.quote.ret3m, 0) / validGlobal.length).toFixed(2))
    : 0;
  const krAlpha3m = kospi?.ok ? Number((krTopAvg3m - kospi.ret3m).toFixed(2)) : 0;
  const krOutperformCount = validKr.filter((s) => s.alpha3m > 0).length;

  const rank1Stocks = stocks.filter((s) => s.categoryRank <= 2 && s.quote.ok);
  const rank1NegativeCount = rank1Stocks.filter((s) => s.quote.ret3m < 0).length;

  const mindshareLeadList = stocks.filter((s) => s.quadrant === "mindshare-lead" && s.quote.ok);
  const dualStrengthList = stocks
    .filter((s) => s.quadrant === "dual-strength" && s.quote.ok)
    .sort((a, b) => b.alpha3m - a.alpha3m);
  const top1mMover = [...stocks].filter((s) => s.quote.ok).sort((a, b) => b.quote.ret1m - a.quote.ret1m)[0] ?? null;

  // Compute non-obvious cross-AI portfolio spread for the featured consumer question
  let questionSpread: QuestionSpreadFinding | null = null;
  if (featuredQRes?.data) {
    const qd = featuredQRes.data;
    const modelMap = new Map(qd.models.map((m) => [m.model_id, m.name]));
    const modelScores: { name: string; avg3m: number }[] = [];
    for (const resp of qd.responses ?? []) {
      const seen = new Set<string>();
      const rets: number[] = [];
      for (const ent of resp.entities ?? []) {
        const listed = findMappingByEntityName(ent.name);
        if (listed && !seen.has(listed.ticker)) {
          const q = quotes[listed.ticker];
          if (q?.ok) {
            seen.add(listed.ticker);
            rets.push(q.ret3m);
          }
        }
      }
      if (rets.length > 0) {
        const avg = Number((rets.reduce((a, b) => a + b, 0) / rets.length).toFixed(2));
        modelScores.push({ name: modelMap.get(resp.model_id) ?? resp.model_id, avg3m: avg });
      }
    }
    if (modelScores.length >= 2) {
      modelScores.sort((a, b) => b.avg3m - a.avg3m);
      const best = modelScores[0];
      const worst = modelScores[modelScores.length - 1];
      questionSpread = {
        slug: qd.question.slug,
        text: qd.question.text,
        genrankQuestionUrl: genrankQuestionUrl(qd.question.slug),
        bestModel: best.name,
        bestRet3m: best.avg3m,
        worstModel: worst.name,
        worstRet3m: worst.avg3m,
        spreadPct: Number((best.avg3m - worst.avg3m).toFixed(2)),
        modelCount: modelScores.length,
      };
    }
  }

  const discovery: AggregateDiscovery = {
    totalTracked: stocks.length,
    krCount: validKr.length,
    globalCount: validGlobal.length,
    kospi1m: kospi?.ret1m ?? 0,
    kospi3m: kospi?.ret3m ?? 0,
    kospi6m: kospi?.ret6m ?? 0,
    nasdaq3m: nasdaq?.ret3m ?? 0,
    krTopAvg3m,
    krTopAvg1m,
    globalAvg3m,
    krAlpha3m,
    krOutperformCount,
    rank1TotalCount: rank1Stocks.length,
    rank1NegativeCount,
    mindshareLeadCount: mindshareLeadList.length,
    dualStrengthCount: dualStrengthList.length,
    topDivergence: mindshareLeadList[0] ?? stocks[0] ?? null,
    topDualStrength: dualStrengthList[0] ?? null,
    top1mMover,
    rankRisersCount: stocks.filter((s) => (s.rankDelta ?? 0) > 0).length,
    questionSpread,
  };

  return {
    run,
    weekLabel: formatWeekLabel(run.week_start),
    stocks,
    kospi,
    nasdaq,
    discovery,
    degradedQuotes,
    cacheStats: getGenRankCacheStats(),
    featuredCategories: FEATURED_CATEGORIES,
    featuredQuestions: FEATURED_QUESTIONS,
  };
}

/**
 * Persistent Next.js Data Cache (15-min revalidation) on top of run_id-keyed weekly memory cache.
 * Eliminates Vercel serverless cold-start latency so `/` renders immediately with full live HTML.
 */
const getCachedHomeSnapshot = unstable_cache(
  async () => computeHomeSnapshot(),
  ["chegamju-home-snapshot-v2"],
  { revalidate: 900 }
);

export async function getHomeSnapshot(): Promise<HomeSnapshot> {
  return getCachedHomeSnapshot();
}

export async function getBrandDetail(routeSlug: string) {
  const mapping = findMappingByRouteSlug(routeSlug);
  if (!mapping) return null;

  const [{ data: overview, run }, quote, kospi, nasdaq] = await Promise.all([
    fetchEntityOverview(mapping.primaryEntityId),
    fetchMarketQuote(mapping.ticker),
    fetchMarketQuote("^KS11"),
    fetchMarketQuote("^IXIC"),
  ]);

  const isKr = mapping.market === "KRX" || mapping.market === "KOSDAQ";
  const benchmark = isKr ? kospi : nasdaq;
  const benchmarkName = isKr ? "코스피" : "나스닥";
  const alpha3m = quote.ok && benchmark.ok ? Number((quote.ret3m - benchmark.ret3m).toFixed(2)) : 0;
  const alpha1m = quote.ok && benchmark.ok ? Number((quote.ret1m - benchmark.ret1m).toFixed(2)) : 0;

  const listedCoMentions = (overview.co_mentions ?? [])
    .map((cm) => ({
      ...cm,
      listed: findMappingByEntityName(cm.name) ?? null,
      genrankUrl: genrankEntityUrl(cm.slug),
    }))
    .slice(0, 8);

  const rivalTickers = listedCoMentions
    .map((c) => c.listed?.ticker)
    .filter((t): t is string => Boolean(t) && t !== mapping.ticker);
  const rivalQuotes = rivalTickers.length ? await fetchMarketBatch(rivalTickers) : {};

  return {
    mapping,
    run,
    weekLabel: formatWeekLabel(run.week_start),
    overview,
    quote,
    benchmark,
    benchmarkName,
    alpha1m,
    alpha3m,
    listedCoMentions: listedCoMentions.map((c) => ({
      ...c,
      quote: c.listed ? rivalQuotes[c.listed.ticker] ?? null : null,
    })),
    genrankEntityUrl: genrankEntityUrl(overview.entity.slug || mapping.primaryEntitySlug),
    genrankCategoryUrl: genrankCategoryUrl(overview.categories?.[0]?.key || mapping.primaryCategoryKey),
    naverUrl: naverFinanceUrl(mapping.krxCode),
    yahooUrl: yahooFinanceUrl(mapping.ticker),
    dartUrl: mapping.krxCode ? dartSearchUrl(mapping.companyKo) : null,
  };
}

export async function getCategoryDetail(categoryKey: string) {
  const [{ data: rankingsData, run }, questionsRes, kospi, nasdaq] = await Promise.all([
    fetchCategoryRankings(categoryKey, 30),
    fetchCategoryQuestions(categoryKey, 10).catch(() => null),
    fetchMarketQuote("^KS11"),
    fetchMarketQuote("^IXIC"),
  ]);

  const enriched = rankingsData.rankings.map((item) => {
    const listed = findMappingByEntityName(item.name) ?? null;
    const rankDelta = item.previous_rank != null ? item.previous_rank - item.rank : null;
    return {
      ...item,
      rankDelta,
      listed,
      genrankUrl: genrankEntityUrl(item.slug),
    };
  });

  const tickers = enriched.map((e) => e.listed?.ticker).filter((t): t is string => Boolean(t));
  const quotes = tickers.length ? await fetchMarketBatch(tickers) : {};

  const rows = enriched.map((e) => {
    const q = e.listed ? quotes[e.listed.ticker] ?? null : null;
    const isKr = e.listed && (e.listed.market === "KRX" || e.listed.market === "KOSDAQ");
    const bench = isKr ? kospi : nasdaq;
    const alpha3m = q?.ok && bench?.ok ? Number((q.ret3m - bench.ret3m).toFixed(2)) : null;
    return { ...e, quote: q, alpha3m, benchmarkName: isKr ? "코스피" : "나스닥" };
  });

  const listedRows = rows.filter((r) => r.listed && r.quote?.ok);
  const avg3m = listedRows.length
    ? Number((listedRows.reduce((s, r) => s + (r.quote?.ret3m ?? 0), 0) / listedRows.length).toFixed(2))
    : null;

  return {
    run,
    weekLabel: formatWeekLabel(rankingsData.week_start || run.week_start),
    previousWeek: rankingsData.previous_week,
    category: rankingsData.category,
    totalBrands: rankingsData.total,
    rows,
    listedCount: listedRows.length,
    avg3m,
    kospi,
    questions: (questionsRes?.data.questions ?? []).map((q) => ({
      ...q,
      genrankUrl: genrankQuestionUrl(q.slug),
    })),
    genrankCategoryUrl: genrankCategoryUrl(categoryKey),
  };
}

function cleanMarkdownExcerpt(raw: string, maxLen = 240): string {
  const cleaned = raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/#{1,6}\s*/g, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/---+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

export async function getQuestionDetail(questionSlug: string) {
  const [{ data: qData, run }, kospi, nasdaq] = await Promise.all([
    fetchQuestionResults(questionSlug),
    fetchMarketQuote("^KS11"),
    fetchMarketQuote("^IXIC"),
  ]);

  const mentionedTickers = new Set<string>();
  const modelMap = new Map(qData.models.map((m) => [m.model_id, m]));

  const responsesWithListed = qData.responses.map((resp) => {
    const model = modelMap.get(resp.model_id);
    const entities = (resp.entities ?? []).map((ent) => {
      const listed = findMappingByEntityName(ent.name) ?? null;
      if (listed) mentionedTickers.add(listed.ticker);
      return { ...ent, listed, genrankUrl: genrankEntityUrl(ent.slug) };
    });
    return {
      modelId: resp.model_id,
      modelName: model?.name ?? resp.model_id,
      provider: model?.provider ?? "",
      weight: model?.weight ?? 0,
      excerpt: cleanMarkdownExcerpt(resp.response_text ?? "", 240),
      entities,
      citations: (resp.citations ?? []).slice(0, 4),
    };
  });

  const quotes = mentionedTickers.size ? await fetchMarketBatch(Array.from(mentionedTickers)) : {};

  const modelPortfolios = responsesWithListed.map((r) => {
    const seen = new Set<string>();
    const picked: { companyKo: string; routeSlug: string; ticker: string; ret3m: number; ret1m: number }[] = [];
    for (const e of r.entities) {
      if (e.listed && !seen.has(e.listed.ticker)) {
        const q = quotes[e.listed.ticker];
        if (q?.ok) {
          seen.add(e.listed.ticker);
          picked.push({
            companyKo: e.listed.companyKo,
            routeSlug: e.listed.routeSlug,
            ticker: e.listed.ticker,
            ret3m: q.ret3m,
            ret1m: q.ret1m,
          });
        }
      }
    }
    const avg3m = picked.length
      ? Number((picked.reduce((a, b) => a + b.ret3m, 0) / picked.length).toFixed(2))
      : null;
    const avg1m = picked.length
      ? Number((picked.reduce((a, b) => a + b.ret1m, 0) / picked.length).toFixed(2))
      : null;
    return {
      ...r,
      picked,
      avg3m,
      avg1m,
    };
  });

  return {
    run,
    weekLabel: formatWeekLabel(qData.week_start || run.week_start),
    question: qData.question,
    genrankQuestionUrl: genrankQuestionUrl(qData.question.slug || questionSlug),
    modelPortfolios,
    quotes,
    kospi,
    nasdaq,
    mentionedTickers: Array.from(mentionedTickers),
  };
}
