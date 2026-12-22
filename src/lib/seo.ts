import type { Metadata } from "next";
import { FEATURED_CATEGORIES, FEATURED_QUESTIONS, findMappingByRouteSlug } from "./universe";

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://chegamju.vercel.app";

function buildOgUrl(params: Record<string, string | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v && v.trim()) qs.set(k, v.trim());
  }
  return `/api/og?${qs.toString()}`;
}

/** 1) Home (/) — Receipt Studio & Weekly Mindshare × Equity Ledger */
export function buildHomeMetadata(live?: {
  weekLabel?: string;
  krAlpha3m?: number;
  krCount?: number;
  topDivergenceName?: string;
}): Metadata {
  const title = "체감주 영수증 스캐너 — 실물 영수증을 주식으로 바꿨다면?";
  const description = live?.krCount
    ? `${live.weekLabel ?? "이번 주"} GenRank.com 한국어 상위 ${live.krCount}개 상장사 평균 코스피 대비 ${
        (live.krAlpha3m ?? 0) >= 0 ? "+" : ""
      }${live.krAlpha3m ?? 0}%p. 종이 영수증·결제 캡처를 로컬 OCR로 스캔하면 실제 지출액 비중과 AI 추천 점수 비중 주식 수익 전표를 즉시 인쇄합니다.`
    : "종이 영수증·결제 캡처를 브라우저 로컬 OCR로 스캔하면 GenRank.com 한국어 추천 순위와 상장 모회사 실제 주가로 수익 전표를 즉시 인쇄합니다.";

  const ogImage = buildOgUrl({
    mode: "editorial",
    kicker: `CHEGAMJU RECEIPT · ${live?.weekLabel ?? "GENRANK.COM"}`,
    title: "내 소비 영수증 속 브랜드, 주식으로 샀다면?",
    sub: "GenRank.com 한국어 추천 순위 × 상장 모회사 1·3·6개월 실제 주가 모의 체결 영수증",
    statLabel: live?.krAlpha3m != null ? "국내 상위 vs 코스피" : "실시간 대조",
    statValue:
      live?.krAlpha3m != null
        ? `${live.krAlpha3m >= 0 ? "+" : ""}${live.krAlpha3m}%p`
        : "44개 상장사",
    tone: (live?.krAlpha3m ?? 0) >= 0 ? "pine" : "neg",
  });

  return {
    title,
    description,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      locale: "ko_KR",
      url: "/",
      siteName: "체감주",
      title,
      description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

/** 2) Brand Detail (/b/[slug]) — Per-company live rank, 3M return, canonical & dynamic OG */
export function buildBrandMetadata(
  slug: string,
  live?: {
    ret3m?: number;
    alpha3m?: number;
    benchmarkName?: string;
    topCategoryKo?: string;
    topRank?: number;
    weekLabel?: string;
  }
): Metadata {
  const mapping = findMappingByRouteSlug(slug);
  if (!mapping) {
    return {
      title: "종목을 찾을 수 없습니다",
      description: "요청하신 상장 브랜드 정보를 체감주에서 찾지 못했습니다.",
    };
  }

  const retText =
    live?.ret3m != null ? `3개월 ${live.ret3m >= 0 ? "+" : ""}${live.ret3m}%` : "실주가 대조";
  const rankText =
    live?.topCategoryKo && live?.topRank
      ? `${live.topCategoryKo} #${live.topRank}`
      : mapping.sectorKo;

  const title = `${mapping.companyKo} (${mapping.ticker}) — ${rankText} · ${retText}`;
  const description = `${mapping.companyKo}(${mapping.brandRelation})의 ${
    live?.weekLabel ?? "주간"
  } GenRank.com 추천 순위(${rankText}), 4주 추이, 근거 질문과 최근 3개월 실제 주가(${retText})를 대조합니다.`;

  const ogImage = buildOgUrl({
    mode: "editorial",
    kicker: `${mapping.sectorKo} · ${mapping.ticker} · ${rankText}`,
    title: `${mapping.companyKo}`,
    sub: `${mapping.brandRelation} — GenRank 추천 순위 × 실제 주가 대조`,
    statLabel: live?.benchmarkName ? `3개월 수익률 (${live.benchmarkName} 대비 ${live.alpha3m != null ? `${live.alpha3m >= 0 ? "+" : ""}${live.alpha3m}%p` : ""})` : "상장 시장",
    statValue: live?.ret3m != null ? `${live.ret3m >= 0 ? "+" : ""}${live.ret3m}%` : mapping.market,
    tone: (live?.ret3m ?? 0) >= 0 ? "pine" : "neg",
  });

  const path = `/b/${mapping.routeSlug}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      locale: "ko_KR",
      url: path,
      siteName: "체감주",
      title,
      description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

/** 3) Category Detail (/c/[key]) — Per-category live ranking delta, listed avg & dynamic OG */
export function buildCategoryMetadata(
  key: string,
  live?: {
    labelKo?: string;
    listedCount?: number;
    avg3m?: number | null;
    topBrand?: string;
    weekLabel?: string;
  }
): Metadata {
  const known = FEATURED_CATEGORIES.find((c) => c.key === key);
  const label = live?.labelKo || known?.labelKo || key;
  const avgStr =
    live?.avg3m != null ? `상장사 3개월 평균 ${live.avg3m >= 0 ? "+" : ""}${live.avg3m}%` : "상장 모회사 주가 대조";

  const title = `${label} — AI 체감 순위 × 상장사 주가 (${avgStr})`;
  const description = `GenRank.com '${label}' 카테고리의 ${
    live?.weekLabel ?? "주간"
  } 브랜드 순위 변동(전주 대비)${live?.topBrand ? `, 1위 ${live.topBrand}` : ""}과 상장 모회사 ${
    live?.listedCount ?? ""
  }곳의 실제 주가를 대조합니다.`;

  const ogImage = buildOgUrl({
    mode: "editorial",
    kicker: `CATEGORY LEDGER · ${key.toUpperCase()}`,
    title: `${label} 체감주`,
    sub: live?.topBrand
      ? `GenRank 1위 ${live.topBrand} 포함 · 카테고리 내 상장 모회사 주가 대조`
      : "카테고리별 AI 추천 순위 변동과 상장 모회사 실주가 대조",
    statLabel: "상장사 3개월 평균",
    statValue: live?.avg3m != null ? `${live.avg3m >= 0 ? "+" : ""}${live.avg3m}%` : "실시간 대조",
    tone: (live?.avg3m ?? 0) >= 0 ? "pine" : "neg",
  });

  const path = `/c/${encodeURIComponent(key)}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      locale: "ko_KR",
      url: path,
      siteName: "체감주",
      title,
      description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

/** 4) Question Detail (/q/[slug]) — Per-question 6-AI stock return showdown & dynamic OG */
export function buildQuestionMetadata(
  slug: string,
  live?: {
    text?: string;
    mentionedCount?: number;
    bestModel?: string;
    bestRet?: number | null;
    weekLabel?: string;
  }
): Metadata {
  const known = FEATURED_QUESTIONS.find((q) => q.slug === slug);
  const qText = live?.text || known?.text || slug;
  const bestNote =
    live?.bestModel && live?.bestRet != null
      ? ` · 최고 수익 AI ${live.bestModel} (${live.bestRet >= 0 ? "+" : ""}${live.bestRet}%)`
      : "";

  const title = `"${qText}" — 6개 AI 추천 상장사 수익률 대결`;
  const description = `GenRank.com 실제 질문 '${qText}'(${
    live?.weekLabel ?? "주간 측정"
  })에 답한 6개 AI 서비스별 추천 상장사 바스켓의 3개월 실제 주가 수익률을 비교합니다${bestNote}.`;

  const ogImage = buildOgUrl({
    mode: "editorial",
    kicker: "QUESTION × 6 AI PORTFOLIO SHOWDOWN",
    title: `"${qText}"`,
    sub: "6개 AI 서비스가 이 질문에 꺼낸 상장 브랜드의 실제 3개월 수익률 대결",
    statLabel: live?.bestModel ? `최고 수익 모델 (${live.bestModel})` : "6개 AI 비교",
    statValue: live?.bestRet != null ? `${live.bestRet >= 0 ? "+" : ""}${live.bestRet}%` : "LIVE",
    tone: (live?.bestRet ?? 0) >= 0 ? "pine" : "neg",
  });

  const path = `/q/${encodeURIComponent(slug)}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      locale: "ko_KR",
      url: path,
      siteName: "체감주",
      title,
      description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

/** 5) Shareable Receipt Report (/basket) — Dynamic thermal-receipt OG image for social sharing */
export function buildBasketMetadata(opts: {
  tickers?: string;
  budget?: number;
  period?: "1m" | "3m" | "6m";
  names?: string[];
  avgRet?: number;
  alpha?: number;
  finalValue?: number;
  weekLabel?: string;
}): Metadata {
  const count = opts.names?.length || (opts.tickers ? opts.tickers.split(",").filter(Boolean).length : 5);
  const rawBudget = opts.budget || 5_000_000;
  const budgetText =
    rawBudget >= 1_000_000
      ? `${Math.round(rawBudget / 10000).toLocaleString("ko-KR")}만 원`
      : `${rawBudget.toLocaleString("ko-KR")}원`;
  const finalText = opts.finalValue
    ? opts.finalValue >= 1_000_000
      ? `${Math.round(opts.finalValue / 10000).toLocaleString("ko-KR")}만 원`
      : `${opts.finalValue.toLocaleString("ko-KR")}원`
    : undefined;
  const pLabel = opts.period === "1m" ? "1개월" : opts.period === "6m" ? "6개월" : "3개월";
  const retText =
    opts.avgRet != null ? ` · ${pLabel} ${opts.avgRet >= 0 ? "+" : ""}${opts.avgRet}%` : "";
  const alphaText =
    opts.alpha != null ? ` (코스피 대비 ${opts.alpha >= 0 ? "+" : ""}${opts.alpha}%p)` : "";

  const title = `내 체감주 영수증 (${count}종목 · ${budgetText}${retText})`;
  const itemSummary = opts.names?.length ? opts.names.slice(0, 5).join(" · ") : `소비재 상장사 ${count}종목`;
  const description = `${itemSummary}를 ${pLabel} 전 ${budgetText}으로 매수했다면${
    opts.finalValue ? ` 현재 평가액 ${opts.finalValue.toLocaleString("ko-KR")}원` : ""
  }${retText}${alphaText}. GenRank.com 추천 순위와 실제 주가로 발급한 모의 체결 영수증입니다.`;

  const ogImage = buildOgUrl({
    mode: "receipt",
    kicker: `CHEGAMJU RECEIPT · ${opts.weekLabel ?? "GENRANK.COM"}`,
    title: `내 소비 영수증 ${count}종목 (${pLabel})`,
    sub: itemSummary,
    items: opts.names?.slice(0, 6).join("|"),
    budget: budgetText,
    finalValue: finalText,
    statLabel: `코스피 대비 초과수익`,
    statValue:
      opts.avgRet != null
        ? `${opts.avgRet >= 0 ? "+" : ""}${opts.avgRet}%`
        : budgetText,
    alpha: opts.alpha != null ? `${opts.alpha >= 0 ? "+" : ""}${opts.alpha}%p` : undefined,
    tone: (opts.avgRet ?? 0) >= 0 ? "pine" : "neg",
  });

  return {
    title,
    description,
    alternates: { canonical: "/basket" },
    openGraph: {
      type: "website",
      locale: "ko_KR",
      url: "/basket",
      siteName: "체감주",
      title,
      description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

/** 6) Methodology & Cache Status (/methodology) — Bespoke SEO + OG Image */
export function buildMethodologyMetadata(): Metadata {
  const title = "산출 기준 · 주간 캐시 상태 · API 연결 현황";
  const description =
    "체감주가 호출하는 GenRank.com API v2 경로 6종, 주간 측정 ID(run_id) 기반 자동 갱신 캐시, 체감 괴리 분류 기준과 오류·빈 화면 검증 경로를 공개합니다.";

  const ogImage = buildOgUrl({
    mode: "editorial",
    kicker: "METHODOLOGY & WEEKLY CACHE MONITOR",
    title: "체감주 산출 기준 · 캐시 구조",
    sub: "GenRank.com API v2 6개 경로 · 주간 측정 ID 자동 갱신 · Yahoo Finance 실주가 대조",
    statLabel: "추적 상장사",
    statValue: "44개 종목",
    tone: "ochre",
  });

  return {
    title,
    description,
    alternates: { canonical: "/methodology" },
    openGraph: {
      type: "website",
      locale: "ko_KR",
      url: "/methodology",
      siteName: "체감주",
      title,
      description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}
