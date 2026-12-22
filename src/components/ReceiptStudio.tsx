"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { AggregateDiscovery, ChegamStockRow } from "@/lib/service";
import type { MarketQuote } from "@/lib/market";
import { SECTORS, type SectorId } from "@/lib/universe";
import { MiniSparkline, EquityCurveChart } from "./Sparkline";
import { ActionCopyButton } from "./ActionCopyButton";

const STORAGE_KEY = "chegamju_receipt_v2";

type MomentTab = "popular" | "tech" | "money" | "daily" | "style";

const POPULAR_SLUGS = [
  "samsung-electronics",
  "apple",
  "kia",
  "hyundai-motor",
  "kb-financial",
  "kakaopay",
  "kt",
  "samyang-foods",
  "naver",
  "coupang",
  "netflix",
  "apr",
];

const LIFE_PRESETS: { id: string; label: string; slugs?: string[]; mode?: "divergence" | "kr-rank1" }[] = [
  {
    id: "worker",
    label: "자취 직장인 영수증",
    slugs: ["samsung-electronics", "kt", "kakaopay", "samyang-foods", "coupang", "netflix"],
  },
  {
    id: "family",
    label: "가족·신혼 영수증",
    slugs: ["lg-electronics", "kia", "kb-financial", "coway", "hanssem", "emart"],
  },
  { id: "divergence", label: "체감 선행·괴리 Top 5", mode: "divergence" },
  { id: "kr-rank1", label: "국내 1위 5선", mode: "kr-rank1" },
];

function formatWon(n: number): string {
  const abs = Math.abs(Math.round(n));
  const sign = n < 0 ? "-" : "";
  if (abs >= 10000) {
    const man = Math.round(abs / 10000);
    return `${sign}${man.toLocaleString("ko-KR")}만 원`;
  }
  return `${sign}${abs.toLocaleString("ko-KR")}원`;
}

function formatPriceLocal(price: number, currency: string): string {
  if (!price) return "—";
  if (currency === "KRW") return `${Math.round(price).toLocaleString("ko-KR")}원`;
  if (currency === "JPY") return `¥${Math.round(price).toLocaleString("ko-KR")}`;
  if (currency === "EUR") return `€${price.toFixed(2)}`;
  return `$${price.toFixed(2)}`;
}

function SawtoothEdge({ flip = false }: { flip?: boolean }) {
  const points = Array.from({ length: 42 }, (_, i) => {
    const x1 = i * 10;
    const x2 = x1 + 5;
    return flip ? `${x1},0 ${x2},9` : `${x1},9 ${x2},0`;
  }).join(" ");
  const full = flip ? `0,0 ${points} 420,0` : `0,9 ${points} 420,9`;
  return (
    <svg
      className="receipt-edge"
      viewBox="0 0 420 10"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polygon points={full} fill="#fffdf8" />
      <polyline points={points} fill="none" stroke="#1c1a17" strokeWidth="1" />
    </svg>
  );
}

export function ReceiptStudio({
  stocks,
  kospi,
  discovery,
  weekLabel,
  runId,
}: {
  stocks: ChegamStockRow[];
  kospi: MarketQuote;
  discovery: AggregateDiscovery;
  weekLabel: string;
  runId: string;
}) {
  const defaultSlugs = useMemo(() => {
    const valid = new Set(stocks.map((s) => s.routeSlug));
    const worker = LIFE_PRESETS[0].slugs!.filter((sl) => valid.has(sl));
    return worker.length >= 3 ? worker : stocks.slice(0, 5).map((s) => s.routeSlug);
  }, [stocks]);

  const [activePreset, setActivePreset] = useState<string>("worker");
  const [momentTab, setMomentTab] = useState<MomentTab>("popular");
  const [budget, setBudget] = useState<number>(5_000_000);
  const [period, setPeriod] = useState<"1m" | "3m" | "6m">("3m");
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(defaultSlugs);
  const [restoredFromSaved, setRestoredFromSaved] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState<{
    savedWeek: string;
    savedFinalValue: number;
    savedAvgRet: number;
  } | null>(null);

  // Full 44-stock catalog filter state
  const [marketFilter, setMarketFilter] = useState<"all" | "kr" | "global">("all");
  const [sectorFilter, setSectorFilter] = useState<"all" | SectorId>("all");
  const [quadrantFilter, setQuadrantFilter] = useState<"all" | ChegamStockRow["quadrant"]>("all");
  const [sortBy, setSortBy] = useState<"divergence" | "score" | "return" | "alpha">("divergence");
  const [query, setQuery] = useState<string>("");

  // Client-read diagnostic state (?state=empty|slow|error) so `/` stays pure instant ISR!
  const [diagnosticState, setDiagnosticState] = useState<string | null>(null);

  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const st = sp.get("state");
      if (st) setDiagnosticState(st);

      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          slugs?: string[];
          budget?: number;
          updatedWeek?: string;
          lastFinalValue?: number;
          lastAvgRet?: number;
        };
        if (Array.isArray(parsed.slugs) && parsed.slugs.length > 0) {
          const validSet = new Set(stocks.map((s) => s.routeSlug));
          const clean = parsed.slugs.filter((sl) => validSet.has(sl));
          if (clean.length > 0) {
            setSelectedSlugs(clean);
            setActivePreset("custom");
            setRestoredFromSaved(true);
            if (typeof parsed.lastFinalValue === "number" && typeof parsed.lastAvgRet === "number") {
              setSavedSnapshot({
                savedWeek: parsed.updatedWeek || weekLabel,
                savedFinalValue: parsed.lastFinalValue,
                savedAvgRet: parsed.lastAvgRet,
              });
            }
          }
        }
        if (typeof parsed.budget === "number" && parsed.budget >= 100_000) {
          setBudget(parsed.budget);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [stocks]);

  // Saved receipt sync moved below receipt calculation so lastFinalValue/lastAvgRet persist cleanly

  const getRet = (s: ChegamStockRow) =>
    period === "1m" ? s.quote.ret1m : period === "6m" ? s.quote.ret6m : s.quote.ret3m;
  const getAlpha = (s: ChegamStockRow) =>
    period === "1m" ? s.alpha1m : period === "6m" ? s.alpha6m : s.alpha3m;

  const pLabel = period === "1m" ? "1개월" : period === "6m" ? "6개월" : "3개월";

  // Everyday shelf items grouped by real consumer moments
  const shelfStocks = useMemo(() => {
    if (momentTab === "popular") {
      return POPULAR_SLUGS.map((sl) => stocks.find((s) => s.routeSlug === sl)).filter((s): s is ChegamStockRow =>
        Boolean(s)
      );
    }
    if (momentTab === "tech") {
      return stocks.filter(
        (s) => s.sector === "electronics" || ["apple", "sony", "alphabet", "microsoft"].includes(s.routeSlug)
      );
    }
    if (momentTab === "money") {
      return stocks.filter((s) => s.sector === "auto" || s.sector === "finance" || s.sector === "telecom");
    }
    if (momentTab === "daily") {
      return stocks.filter(
        (s) =>
          s.sector === "food" ||
          s.sector === "platform" ||
          s.sector === "living" ||
          ["coupang", "netflix", "starbucks"].includes(s.routeSlug)
      );
    }
    return stocks.filter(
      (s) => s.sector === "beauty" || ["fast-retailing-uniqlo", "nike", "adidas"].includes(s.routeSlug)
    );
  }, [stocks, momentTab]);

  const selectedStocks = useMemo(
    () =>
      selectedSlugs
        .map((sl) => stocks.find((s) => s.routeSlug === sl))
        .filter((s): s is ChegamStockRow => Boolean(s)),
    [selectedSlugs, stocks]
  );

  // Live equal-weight thermal receipt calculation
  const receipt = useMemo(() => {
    const valid = selectedStocks.filter((s) => s.quote.ok);
    const benchRet = period === "1m" ? kospi.ret1m : period === "6m" ? kospi.ret6m : kospi.ret3m;
    if (valid.length === 0) {
      return {
        avgRet: 0,
        finalValue: budget,
        pnl: 0,
        benchRet,
        alpha: 0,
        perStockAlloc: 0,
        portCurve: [],
        benchCurve: [],
        alertStock: null as ChegamStockRow | null,
      };
    }

    const avgRet = Number((valid.reduce((acc, s) => acc + getRet(s), 0) / valid.length).toFixed(2));
    const finalValue = Math.round(budget * (1 + avgRet / 100));
    const pnl = finalValue - budget;
    const alpha = Number((avgRet - benchRet).toFixed(2));
    const perStockAlloc = Math.round(budget / valid.length);

    // Spot the #1 mindshare-vs-price divergence alert inside THIS user's own receipt!
    const alertStock =
      [...valid].sort((a, b) => b.divergenceScore - a.divergenceScore).find((s) => s.quadrant === "mindshare-lead") ??
      [...valid].sort((a, b) => b.divergenceScore - a.divergenceScore)[0] ??
      null;

    const sliceLen = period === "1m" ? 22 : 64;
    const benchRaw = (kospi.series ?? []).slice(-sliceLen);
    const benchBase = benchRaw[0]?.close || 1;
    const benchCurve = benchRaw.map((p) => ({
      date: p.date,
      pct: Number((((p.close - benchBase) / benchBase) * 100).toFixed(2)),
    }));

    const minLen = Math.min(...valid.map((s) => Math.min(sliceLen, s.quote.series.length)));
    const portCurve: { date: string; pct: number }[] = [];
    if (minLen >= 2) {
      for (let i = 0; i < minLen; i++) {
        let sumPct = 0;
        let dateStr = "";
        for (const s of valid) {
          const ser = s.quote.series.slice(-minLen);
          const base = ser[0].close || 1;
          sumPct += ((ser[i].close - base) / base) * 100;
          dateStr = ser[i].date;
        }
        portCurve.push({ date: dateStr, pct: Number((sumPct / valid.length).toFixed(2)) });
      }
    }

    return {
      avgRet,
      finalValue,
      pnl,
      benchRet,
      alpha,
      perStockAlloc,
      portCurve,
      benchCurve,
      alertStock,
      avgRank: Number((valid.reduce((acc, s) => acc + s.categoryRank, 0) / valid.length).toFixed(1)),
      gradeLabel:
        alpha >= 15
          ? "소비 선구안 S등급 · 시장 방어형"
          : alpha >= 5
            ? "체감 방어 A등급 · 코스피 초과"
            : valid.filter((s) => s.quadrant === "mindshare-lead").length >= 2
              ? "선행 발굴형 · 체감-주가 괴리 집중"
              : "시장 동행형 · 균형 소비 영수증",
    };
  }, [selectedStocks, budget, period, kospi]);

  // Counter-factual: what happens if user adds the #1 missing AI-top stock to this receipt?
  const boosterPick = useMemo(() => {
    if (selectedStocks.length >= 10) return null;
    const pickedSet = new Set(selectedSlugs);
    const candidate = stocks
      .filter((s) => !pickedSet.has(s.routeSlug) && s.quote.ok && s.categoryRank <= 2)
      .sort((a, b) => getRet(b) - getRet(a))[0];
    if (!candidate) return null;
    const valid = selectedStocks.filter((s) => s.quote.ok);
    if (valid.length === 0) return null;
    const candRet = getRet(candidate);
    if (candRet <= receipt.avgRet + 1.5) return null;
    const newAvgRet = Number(((valid.reduce((acc, s) => acc + getRet(s), 0) + candRet) / (valid.length + 1)).toFixed(2));
    const gainPct = Number((newAvgRet - receipt.avgRet).toFixed(2));
    return { stock: candidate, candRet, newAvgRet, gainPct };
  }, [stocks, selectedSlugs, selectedStocks, period, receipt.avgRet]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          slugs: selectedSlugs,
          budget,
          updatedWeek: weekLabel,
          lastFinalValue: receipt.finalValue,
          lastAvgRet: receipt.avgRet,
        })
      );
    } catch {
      // ignore
    }
  }, [selectedSlugs, budget, weekLabel, receipt.finalValue, receipt.avgRet]);

  function downloadMondayReminderIcs() {
    const now = new Date();
    const day = now.getDay(); // 0=Sun, 1=Mon
    const daysToMon = day === 1 ? 7 : (8 - day) % 7 || 7;
    const target = new Date(now.getTime() + daysToMon * 86400_000);
    const yyyy = target.getFullYear();
    const mm = String(target.getMonth() + 1).padStart(2, "0");
    const dd = String(target.getDate()).padStart(2, "0");
    const shareFull = `https://chegamju.vercel.app${basketShareUrl}`;
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//CHEGAMJU//GenRank Weekly Check//KO",
      "BEGIN:VEVENT",
      `DTSTART;TZID=Asia/Seoul:${yyyy}${mm}${dd}T084000`,
      `DTEND;TZID=Asia/Seoul:${yyyy}${mm}${dd}T085500`,
      `SUMMARY:[체감주] 내 소비 영수증 ${selectedStocks.length}종목 주간 점검 (장 개장 전)`,
      `DESCRIPTION:GenRank.com 일요일 새 주간 측정 반영 내 영수증 확인: ${shareFull}`,
      `URL:${shareFull}`,
      "RRULE:FREQ=WEEKLY;BYDAY=MO",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chegamju-monday-check-${yyyy}${mm}${dd}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // Full 44-stock catalog filter
  const filtered = useMemo(() => {
    if (diagnosticState === "empty") return [];
    const q = query.trim().toLowerCase();
    return stocks
      .filter((s) => {
        if (marketFilter === "kr" && s.market !== "KRX" && s.market !== "KOSDAQ") return false;
        if (marketFilter === "global" && (s.market === "KRX" || s.market === "KOSDAQ")) return false;
        if (sectorFilter !== "all" && s.sector !== sectorFilter) return false;
        if (quadrantFilter !== "all" && s.quadrant !== quadrantFilter) return false;
        if (q) {
          const hay = `${s.companyKo} ${s.ticker} ${s.matchedBrandName} ${s.brandRelation} ${s.primaryCategoryKo}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "score") return b.genrankScore - a.genrankScore;
        if (sortBy === "return") return getRet(b) - getRet(a);
        if (sortBy === "alpha") return getAlpha(b) - getAlpha(a);
        return b.divergenceScore - a.divergenceScore;
      });
  }, [stocks, marketFilter, sectorFilter, quadrantFilter, query, sortBy, period, diagnosticState]);

  function toggleSlug(slug: string) {
    setActivePreset("custom");
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((x) => x !== slug) : prev.length < 10 ? [...prev, slug] : prev
    );
  }

  function applyPreset(preset: (typeof LIFE_PRESETS)[number]) {
    setActivePreset(preset.id);
    if (preset.slugs) {
      const valid = new Set(stocks.map((s) => s.routeSlug));
      setSelectedSlugs(preset.slugs.filter((sl) => valid.has(sl)));
    } else if (preset.mode === "divergence") {
      setSelectedSlugs(
        stocks
          .filter((s) => s.quadrant === "mindshare-lead" && s.quote.ok)
          .slice(0, 5)
          .map((s) => s.routeSlug)
      );
    } else if (preset.mode === "kr-rank1") {
      setSelectedSlugs(
        stocks
          .filter((s) => (s.market === "KRX" || s.market === "KOSDAQ") && s.categoryRank === 1 && s.quote.ok)
          .sort((a, b) => b.genrankScore - a.genrankScore)
          .slice(0, 5)
          .map((s) => s.routeSlug)
      );
    }
  }

  function resetFilters() {
    setMarketFilter("all");
    setSectorFilter("all");
    setQuadrantFilter("all");
    setQuery("");
    if (diagnosticState === "empty") setDiagnosticState(null);
  }

  const basketShareUrl = `/basket?tickers=${encodeURIComponent(
    selectedStocks.map((s) => s.ticker).join(",")
  )}&budget=${budget}&period=${period}`;

  const receiptPngUrl = useMemo(() => {
    const qs = new URLSearchParams({
      mode: "receipt",
      kicker: `CHEGAMJU RECEIPT · ${weekLabel}`,
      title: `내 소비 영수증 ${selectedStocks.length}종목 (${pLabel})`,
      sub: selectedStocks.slice(0, 5).map((s) => s.companyKo).join(" · "),
      items: selectedStocks.slice(0, 6).map((s) => `${s.companyKo} (${getRet(s) >= 0 ? "+" : ""}${getRet(s).toFixed(1)}%)`).join("|"),
      budget: formatWon(budget),
      finalValue: formatWon(receipt.finalValue),
      statValue: `${receipt.avgRet >= 0 ? "+" : ""}${receipt.avgRet}%`,
      alpha: `${receipt.alpha >= 0 ? "+" : ""}${receipt.alpha}%p`,
      tone: receipt.avgRet >= 0 ? "pine" : "neg",
    });
    return `/api/og?${qs.toString()}`;
  }, [selectedStocks, weekLabel, pLabel, budget, receipt]);

  const orderChecklistMemo = useMemo(() => {
    const lines = [
      `# 체감주 모의 체결 영수증 (${weekLabel})`,
      `- 출처: GenRank.com (https://www.genrank.com/ko-kr) × Yahoo Finance 실주가 대조`,
      `- 조건: 모의 투자금 ${budget.toLocaleString("ko-KR")}원 · ${selectedStocks.length}종목 균등 배분 · 기준 ${pLabel}`,
      `- 결과: 평가액 ${receipt.finalValue.toLocaleString("ko-KR")}원 (${receipt.avgRet >= 0 ? "+" : ""}${receipt.avgRet}%, 코스피 대비 ${receipt.alpha >= 0 ? "+" : ""}${receipt.alpha}%p)`,
      "",
      "## 영수증 편입 종목 · 장 시작 전 체크리스트",
      ...selectedStocks.map(
        (s) =>
          `- [ ] **${s.companyKo}** (${s.ticker}) — ${s.primaryCategoryKo} #${s.categoryRank} | ${pLabel} ${getRet(s) >= 0 ? "+" : ""}${getRet(s)}% | 브랜드 원문: ${s.genrankEntityUrl} | 카테고리 원문: ${s.genrankCategoryUrl}`
      ),
      "",
      "- ※ GenRank.com의 AI 추천 순위는 실적·품질 순위가 아니며 투자 권유가 아닙니다.",
    ];
    return lines.join("\n");
  }, [selectedStocks, budget, pLabel, receipt, weekLabel]);

  if (diagnosticState === "error") {
    return (
      <div className="status-banner" data-tone="error" role="alert">
        <div>
          <strong>GenRank.com API 또는 시세 서버 응답을 불러오지 못했습니다.</strong>
          <p style={{ margin: "4px 0 0", color: "var(--ink-secondary)" }}>
            일시적인 요청 한도 초과(HTTP 429) 또는 네트워크 지연일 수 있습니다. 잠시 후 다시 시도하거나 산출 기준
            페이지에서 주간 캐시 상태를 확인해 주세요.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/" className="btn-primary" style={{ width: "auto", padding: "0 18px" }}>
            다시 불러오기
          </Link>
          <Link href="/methodology" className="btn-secondary" style={{ width: "auto", padding: "0 16px" }}>
            캐시 상태 확인
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      {diagnosticState === "slow" && (
        <div className="status-banner" data-tone="slow" role="status">
          <span>
            <strong>응답 지연 안내:</strong> 외부 시세 서버 또는 GenRank API 응답이 평소보다 느립니다. 주간 캐시에
            저장된 최신 측정본({weekLabel})을 우선 표시합니다.
          </span>
          <Link href="/" className="inline-link">
            정상 화면으로 돌아가기
          </Link>
        </div>
      )}

      {/* === ABOVE-THE-FOLD PRIMARY ARTIFACT GENERATOR: EVERYDAY RECEIPT STUDIO === */}
      <section className="receipt-studio" id="receipt-studio" aria-label="체감주 영수증 발급기">
        {/* LEFT: 10-SECOND EVERYDAY BRAND CHECKLIST */}
        <div className="picker-panel">
          <div className="picker-head">
            <h2 className="picker-title">1. 요즘 내가 쓰는 브랜드 체크 ({selectedStocks.length}/10)</h2>
            <span className="num" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
              {restoredFromSaved ? "이전 영수증 복원됨" : "누르면 오른쪽 영수증이 즉시 바뀝니다"}
            </span>
          </div>

          <div className="studio-controls">
            <div className="seg-group">
              <span className="control-label">투자금</span>
              {[1_000_000, 5_000_000, 10_000_000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  className="pill-btn"
                  data-active={budget === amt}
                  onClick={() => setBudget(amt)}
                >
                  {amt / 10000}만 원
                </button>
              ))}
            </div>

            <div className="seg-group">
              <span className="control-label">기간</span>
              {(["1m", "3m", "6m"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  className="pill-btn"
                  data-active={period === p}
                  onClick={() => setPeriod(p)}
                >
                  {p === "1m" ? "1개월" : p === "3m" ? "3개월" : "6개월"}
                </button>
              ))}
            </div>
          </div>

          {/* 1-Click Life-Moment Presets */}
          <div className="preset-strip" role="group" aria-label="생활 영수증 빠른 선택">
            {LIFE_PRESETS.map((pr) => (
              <button
                key={pr.id}
                type="button"
                className="preset-btn"
                data-active={activePreset === pr.id}
                onClick={() => applyPreset(pr)}
              >
                {pr.label}
              </button>
            ))}
          </div>

          {/* Moment Category Tabs */}
          <div className="moment-tabs" role="tablist" aria-label="소비 영역별 브랜드">
            {(
              [
                ["popular", "자주 쓰는 12선"],
                ["tech", "폰·가전"],
                ["money", "차·은행·통신"],
                ["daily", "라면·커피·OTT"],
                ["style", "뷰티·패션"],
              ] as const
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                role="tab"
                aria-selected={momentTab === tabId}
                className="moment-tab"
                data-active={momentTab === tabId}
                onClick={() => setMomentTab(tabId)}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Tactile Brand Ticket Buttons */}
          <div className="brand-ticket-grid">
            {shelfStocks.map((s) => {
              const isSelected = selectedSlugs.includes(s.routeSlug);
              const r = getRet(s);
              return (
                <button
                  key={s.routeSlug}
                  type="button"
                  className="brand-ticket"
                  data-selected={isSelected}
                  onClick={() => toggleSlug(s.routeSlug)}
                  aria-pressed={isSelected}
                >
                  <div className="ticket-top">
                    <span className="ticket-brand">{s.companyKo}</span>
                    <span className="ticket-check">{isSelected ? "담김 ✓" : "+"}</span>
                  </div>
                  <div className="ticket-meta">
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {s.matchedBrandName}
                    </span>
                    <strong className={`num ${r >= 0 ? "pos" : "neg"}`} style={{ flexShrink: 0 }}>
                      {s.quote.ok ? `${r >= 0 ? "+" : ""}${r.toFixed(1)}%` : "—"}
                    </strong>
                  </div>
                </button>
              );
            })}
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
              marginTop: 12,
              paddingTop: 10,
              borderTop: "1px dotted var(--rule)",
              fontSize: 12,
              color: "var(--ink-muted)",
            }}
          >
            <span>전체 44개 상장사 중 최대 10종목까지 영수증에 인쇄할 수 있습니다.</span>
            <a href="#catalog" className="inline-link">
              44개 전체 검색·추가 ↓
            </a>
          </div>
        </div>

        {/* RIGHT: AUTHENTIC THERMAL PAPER RECEIPT / BROKERAGE ORDER TICKET */}
        <aside className="receipt-column" aria-label="내 체감주 모의 체결 영수증">
          <div className="thermal-receipt">
            <SawtoothEdge />
            <div className="receipt-body">
              <div className="receipt-head">
                <div className="receipt-kicker">CHEGAMJU ORDER RECEIPT · NO.{runId.slice(0, 6).toUpperCase()}</div>
                <h2 className="receipt-title">체감주 모의 체결 영수증</h2>
                <div className="receipt-submeta" style={{ wordBreak: "keep-all" }}>
                  <span style={{ whiteSpace: "nowrap" }}>
                    측정 주 <span className="num">{weekLabel}</span>
                  </span>{" "}
                  <span style={{ whiteSpace: "nowrap" }}>
                    · 출처{" "}
                    <a
                      href="https://www.genrank.com/ko-kr"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-link"
                    >
                      GenRank.com ↗
                    </a>
                  </span>
                </div>
              </div>

              <div className="receipt-verdict">
                <div className="receipt-verdict-top">
                  <span style={{ fontSize: 12, color: "var(--ink-secondary)", wordBreak: "keep-all" }}>
                    {pLabel} 전 {formatWon(budget)} 매수 시
                  </span>
                  <span className={`receipt-stamp ${receipt.alpha >= 0 ? "pos" : "neg"}`}>
                    코스피 대비 {receipt.alpha >= 0 ? "+" : ""}
                    {receipt.alpha}%p
                  </span>
                </div>

                <div className={`receipt-total-val ${receipt.pnl >= 0 ? "pos" : "neg"}`}>
                  {receipt.finalValue.toLocaleString("ko-KR")}원
                </div>

                <div className="receipt-subrow">
                  <span>모의 수익률 / 손익</span>
                  <strong className={`num ${receipt.avgRet >= 0 ? "pos" : "neg"}`}>
                    {receipt.avgRet >= 0 ? "+" : ""}
                    {receipt.avgRet}% ({receipt.pnl >= 0 ? "+" : ""}
                    {formatWon(receipt.pnl)})
                  </strong>
                </div>
                <div className="receipt-subrow">
                  <span>같은 기간 코스피(^KS11)</span>
                  <span className="num">
                    {receipt.benchRet >= 0 ? "+" : ""}
                    {receipt.benchRet}% ({selectedStocks.length}종목 균등)
                  </span>
                </div>
                {"gradeLabel" in receipt && receipt.gradeLabel && (
                  <div className="receipt-grade-bar">
                    <strong>{receipt.gradeLabel}</strong>
                    {"avgRank" in receipt && (
                      <span className="num" style={{ fontSize: 11, color: "var(--ink-muted)" }}>
                        평균 GenRank #{receipt.avgRank}위
                      </span>
                    )}
                  </div>
                )}
                {savedSnapshot && (
                  <div className="receipt-revisit-bar">
                    <span>
                      이전 저장({savedSnapshot.savedWeek.slice(0, 12)}) 대비{" "}
                      <strong
                        className={`num ${
                          receipt.finalValue - savedSnapshot.savedFinalValue >= 0 ? "pos" : "neg"
                        }`}
                      >
                        {receipt.finalValue - savedSnapshot.savedFinalValue >= 0 ? "+" : ""}
                        {formatWon(receipt.finalValue - savedSnapshot.savedFinalValue)}
                      </strong>
                    </span>
                  </div>
                )}
              </div>

              {/* Itemized Thermal Paper Receipt Lines */}
              <ul className="receipt-items">
                {selectedStocks.length === 0 ? (
                  <li style={{ padding: "14px 0", textAlign: "center", fontSize: 13, color: "var(--ink-muted)" }}>
                    왼쪽에서 쓰는 브랜드를 1개 이상 선택하면 영수증이 인쇄됩니다.
                  </li>
                ) : (
                  selectedStocks.map((s, idx) => {
                    const r = getRet(s);
                    const spnl = Math.round((receipt.perStockAlloc * r) / 100);
                    return (
                      <li key={s.routeSlug} className="receipt-item">
                        <div className="receipt-item-top">
                          <div style={{ display: "flex", alignItems: "baseline", gap: 6, minWidth: 0 }}>
                            <span className="num" style={{ fontSize: 11, color: "var(--ink-muted)" }}>
                              {String(idx + 1).padStart(2, "0")}.
                            </span>
                            <Link href={`/b/${s.routeSlug}`} className="stock-name">
                              {s.companyKo}
                            </Link>
                            <span className="ticker-tag">{s.ticker}</span>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                            <strong className={`num ${r >= 0 ? "pos" : "neg"}`}>
                              {r >= 0 ? "+" : ""}
                              {r.toFixed(1)}% ({spnl >= 0 ? "+" : ""}
                              {formatWon(spnl)})
                            </strong>
                            <button
                              type="button"
                              className="chip-remove"
                              aria-label={`${s.companyKo} 영수증에서 빼기`}
                              onClick={() => toggleSlug(s.routeSlug)}
                            >
                              ×
                            </button>
                          </div>
                        </div>

                        <div className="receipt-item-links">
                          <Link href={`/c/${s.primaryCategoryKey}`} className="inline-link" style={{ fontSize: 11.5 }}>
                            {s.primaryCategoryKo} #{s.categoryRank}
                          </Link>
                          <a
                            href={s.genrankEntityUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ext-link"
                          >
                            GenRank 브랜드 ↗
                          </a>
                          <a
                            href={s.genrankCategoryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ext-link"
                          >
                            GenRank 카테고리 ↗
                          </a>
                        </div>
                      </li>
                    );
                  })
                )}
              </ul>

              {/* Receipt's #1 Divergence Alert Pick */}
              {receipt.alertStock && (
                <div className="receipt-alert">
                  <div className="eyebrow" style={{ color: "var(--ochre)", marginBottom: 3 }}>
                    영수증 속 체감 선행 · 주가 괴리 1픽
                  </div>
                  <div>
                    <strong>{receipt.alertStock.companyKo}</strong>는{" "}
                    <Link href={`/c/${receipt.alertStock.primaryCategoryKey}`} className="inline-link">
                      {receipt.alertStock.primaryCategoryKo}
                    </Link>{" "}
                    <strong className="num">#{receipt.alertStock.categoryRank}</strong>이지만 최근 {pLabel} 주가는{" "}
                    <strong className={`num ${getRet(receipt.alertStock) >= 0 ? "pos" : "neg"}`}>
                      {getRet(receipt.alertStock) >= 0 ? "+" : ""}
                      {getRet(receipt.alertStock)}%
                    </strong>
                    입니다.
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 10px", marginTop: 6 }}>
                    <Link href={`/b/${receipt.alertStock.routeSlug}`} className="inline-link" style={{ fontSize: 12 }}>
                      종목 상세 근거 →
                    </Link>
                    {receipt.alertStock.naverUrl ? (
                      <a
                        href={receipt.alertStock.naverUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ext-link"
                      >
                        네이버증권 ↗
                      </a>
                    ) : (
                      <a
                        href={receipt.alertStock.yahooUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ext-link"
                      >
                        Yahoo ↗
                      </a>
                    )}
                    {receipt.alertStock.dartUrl && (
                      <a
                        href={receipt.alertStock.dartUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ext-link"
                      >
                        DART 공시 ↗
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* Counter-factual Missing AI #1 Booster Suggestion */}
              {boosterPick && (
                <div className="receipt-booster">
                  <div className="eyebrow" style={{ color: "var(--pine)", marginBottom: 3 }}>
                    가정 시뮬레이션 · 영수증 보완 1픽
                  </div>
                  <div style={{ fontSize: 12.5, lineHeight: 1.48 }}>
                    AI 상위{" "}
                    <strong>
                      {boosterPick.stock.companyKo} ({boosterPick.stock.primaryCategoryKo} #
                      {boosterPick.stock.categoryRank})
                    </strong>
                    를 추가하면 {pLabel} 수익률이{" "}
                    <strong className="num pos">+{boosterPick.gainPct}%p</strong> 개선(
                    <span className="num">
                      {boosterPick.newAvgRet >= 0 ? "+" : ""}
                      {boosterPick.newAvgRet}%
                    </span>
                    )됩니다.
                  </div>
                  <button
                    type="button"
                    className="booster-add-btn"
                    onClick={() => toggleSlug(boosterPick.stock.routeSlug)}
                  >
                    + {boosterPick.stock.companyKo} 영수증에 바로 추가
                  </button>
                </div>
              )}

              <EquityCurveChart
                portfolioSeries={receipt.portCurve}
                benchmarkSeries={receipt.benchCurve}
                benchmarkLabel="코스피 (^KS11)"
              />

              <div className="action-stack">
                <Link href={basketShareUrl} className="btn-primary">
                  내 영수증 공유 리포트 열기 →
                </Link>
                <a
                  href={receiptPngUrl}
                  download={`chegamju-receipt-${period}.png`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary"
                >
                  영수증 이미지(PNG) 저장 · 공유 ↗
                </a>
                <ActionCopyButton
                  label="장 시작 전 주문 체크리스트 복사 (.md)"
                  copiedLabel="체크리스트가 복사되었습니다 ✓"
                  textToCopy={orderChecklistMemo}
                  variant="secondary"
                />
                <button type="button" onClick={downloadMondayReminderIcs} className="btn-subtle">
                  매주 월요일 08:40 장 전 재방문 알림 (.ics 저장)
                </button>
              </div>

              <div className="receipt-barcode">
                ||||| || |||| ||| ||||| · CHEGAMJU × GENRANK.COM · 투자 권유 아님
              </div>
            </div>
            <SawtoothEdge flip />
          </div>
        </aside>
      </section>

      {/* === 3 SURPRISING LIVE DATA FINDINGS (IMPOSSIBLE WITHOUT CROSS-DOMAIN FUSION) === */}
      <section className="section" aria-label="이번 주 실데이터 3가지 의외의 사실">
        <div className="section-head">
          <h2 className="section-title">이번 주 실데이터에서 드러난 3가지 의외의 사실</h2>
          <span className="section-sub">
            측정 주 <strong className="num">{weekLabel}</strong> · GenRank.com API × Yahoo Finance 실주가 전수 대조
          </span>
        </div>

        <div className="findings-strip">
          {/* Finding 1 */}
          <article className="finding-col">
            <div>
              <div className="eyebrow">발견 01 · AI 1~2위 브랜드의 역전 괴리</div>
              <div className="finding-fig ochre">
                {discovery.rank1TotalCount}곳 중 {discovery.rank1NegativeCount}곳 주가 하락
              </div>
              <p className="finding-copy">
                AI가 카테고리 최상위(1~2위)로 추천하는 브랜드의 상장 모회사 중{" "}
                <strong className="num">
                  {Math.round((discovery.rank1NegativeCount / Math.max(1, discovery.rank1TotalCount)) * 100)}%
                </strong>
                는 최근 3개월 주가가 마이너스입니다.
                {discovery.topDivergence && (
                  <>
                    {" "}
                    가장 큰 괴리는 <strong>{discovery.topDivergence.companyKo}</strong>(
                    {discovery.topDivergence.primaryCategoryKo} #{discovery.topDivergence.categoryRank}, 3개월{" "}
                    <span className="num neg">{discovery.topDivergence.quote.ret3m}%</span>)입니다.
                  </>
                )}
              </p>
            </div>
            {discovery.topDivergence && (
              <div className="finding-links">
                <Link href={`/b/${discovery.topDivergence.routeSlug}`} className="inline-link">
                  {discovery.topDivergence.companyKo} 분석 →
                </Link>
                <a
                  href={discovery.topDivergence.genrankEntityUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ext-link"
                >
                  GenRank 브랜드 ↗
                </a>
                <a
                  href={discovery.topDivergence.genrankCategoryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ext-link"
                >
                  GenRank 카테고리 ↗
                </a>
              </div>
            )}
          </article>

          {/* Finding 2 */}
          <article className="finding-col">
            <div>
              <div className="eyebrow">발견 02 · 국내 체감주 vs 코스피 방어력</div>
              <div className={`finding-fig ${discovery.krAlpha3m >= 0 ? "pos" : "neg"}`}>
                코스피 대비 {discovery.krAlpha3m >= 0 ? "+" : ""}
                {discovery.krAlpha3m}%p
              </div>
              <p className="finding-copy">
                이번 주 GenRank 상위 국내 상장사 <strong className="num">{discovery.krCount}곳</strong>의 3개월 평균은{" "}
                <strong className={`num ${discovery.krTopAvg3m >= 0 ? "pos" : "neg"}`}>
                  {discovery.krTopAvg3m >= 0 ? "+" : ""}
                  {discovery.krTopAvg3m}%
                </strong>
                로 코스피(<span className="num">{discovery.kospi3m}%</span>)를{" "}
                <strong className="num">{discovery.krOutperformCount}곳</strong>이 웃돌았습니다. 같은 기간 해외 상장
                소비재 {discovery.globalCount}곳 평균은{" "}
                <strong className={`num ${discovery.globalAvg3m >= 0 ? "pos" : "neg"}`}>
                  {discovery.globalAvg3m >= 0 ? "+" : ""}
                  {discovery.globalAvg3m}%
                </strong>
                입니다.
              </p>
            </div>
            <div className="finding-links">
              <button
                type="button"
                className="inline-link"
                style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: 12 }}
                onClick={() => applyPreset(LIFE_PRESETS[3])}
              >
                국내 1위 5선 영수증에 담기 ↑
              </button>
              <a
                href="https://www.genrank.com/ko-kr"
                target="_blank"
                rel="noopener noreferrer"
                className="ext-link"
              >
                GenRank 전체 지수 ↗
              </a>
            </div>
          </article>

          {/* Finding 3 */}
          <article className="finding-col">
            <div>
              <div className="eyebrow">발견 03 · 같은 질문, AI별 추천 주가 격차</div>
              {discovery.questionSpread ? (
                <>
                  <div className="finding-fig pos">
                    모델 간 최대 {discovery.questionSpread.spreadPct}%p 격차
                  </div>
                  <p className="finding-copy">
                    &ldquo;{discovery.questionSpread.text}&rdquo; 질문에 답한 {discovery.questionSpread.modelCount}개 AI
                    추천 상장사 바스켓의 3개월 수익률이 <strong>{discovery.questionSpread.bestModel}</strong>(
                    <span className={`num ${discovery.questionSpread.bestRet3m >= 0 ? "pos" : "neg"}`}>
                      {discovery.questionSpread.bestRet3m >= 0 ? "+" : ""}
                      {discovery.questionSpread.bestRet3m}%
                    </span>
                    )와 <strong>{discovery.questionSpread.worstModel}</strong>(
                    <span className={`num ${discovery.questionSpread.worstRet3m >= 0 ? "pos" : "neg"}`}>
                      {discovery.questionSpread.worstRet3m >= 0 ? "+" : ""}
                      {discovery.questionSpread.worstRet3m}%
                    </span>
                    ) 사이에서 크게 갈렸습니다.
                  </p>
                </>
              ) : (
                <>
                  <div className="finding-fig">6개 AI 모델별 수익률 비교</div>
                  <p className="finding-copy">
                    아래 질문별 대결 페이지에서 GPT·Claude·Gemini·네이버 AI가 추천한 상장사 바스켓의 실제 수익률
                    격차를 확인할 수 있습니다.
                  </p>
                </>
              )}
            </div>
            {discovery.questionSpread && (
              <div className="finding-links">
                <Link href={`/q/${discovery.questionSpread.slug}`} className="inline-link">
                  6개 AI 수익률 대결 보기 →
                </Link>
                <a
                  href={discovery.questionSpread.genrankQuestionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ext-link"
                >
                  GenRank 질문 원문 ↗
                </a>
              </div>
            )}
          </article>
        </div>
      </section>

      {/* === SECONDARY: FULL 44-STOCK SEARCH & RECEIPT ADDER CATALOG === */}
      <section className="section" id="catalog">
        <div className="section-head">
          <h2 className="section-title">44개 전체 상장사 검색 · 영수증에 추가</h2>
          <span className="section-sub">
            표시 종목 <strong className="num">{filtered.length}</strong> / {stocks.length}개 · 측정 주 {weekLabel}
          </span>
        </div>

        <div className="controls-bar">
          <div className="controls-row">
            <input
              type="search"
              className="search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="종목명·브랜드·카테고리 검색 (예: 삼성, 불닭, 메디큐브, 통신)"
              aria-label="종목 또는 브랜드 검색"
            />
            <select
              className="select-input"
              value={marketFilter}
              onChange={(e) => setMarketFilter(e.target.value as typeof marketFilter)}
              aria-label="시장 필터"
            >
              <option value="all">전체 시장</option>
              <option value="kr">국내 KRX·코스닥</option>
              <option value="global">해외 상장</option>
            </select>
            <select
              className="select-input"
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value as "all" | SectorId)}
              aria-label="업종 필터"
            >
              <option value="all">모든 업종</option>
              {SECTORS.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.label}
                </option>
              ))}
            </select>
            <select
              className="select-input"
              value={quadrantFilter}
              onChange={(e) => setQuadrantFilter(e.target.value as typeof quadrantFilter)}
              aria-label="체감 구간 필터"
            >
              <option value="all">전체 구간</option>
              <option value="mindshare-lead">체감 선행 · 미반영</option>
              <option value="dual-strength">체감 · 주가 동반 강세</option>
              <option value="dual-lag">동반 조정</option>
            </select>
            <select
              className="select-input"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="정렬 기준"
            >
              <option value="divergence">체감 괴리 큰 순</option>
              <option value="score">GenRank 점수 순</option>
              <option value="alpha">지수 초과수익 순</option>
              <option value="return">주가 수익률 높은 순</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-box" role="status">
            <h3 className="empty-title">조건에 맞는 상장 브랜드가 없습니다</h3>
            <p className="empty-desc">
              {query
                ? `"${query}"와 일치하는 브랜드나 상장 모회사를 찾지 못했습니다. 검색어를 줄이거나 필터를 초기화해 보세요.`
                : "선택한 시장·업종·구간 조건에 해당하는 종목이 없습니다."}
            </p>
            <div style={{ display: "inline-flex", gap: 8 }}>
              <button
                type="button"
                onClick={resetFilters}
                className="btn-primary"
                style={{ width: "auto", padding: "0 20px" }}
              >
                필터 전체 초기화
              </button>
              {diagnosticState === "empty" && (
                <Link href="/" className="btn-secondary" style={{ width: "auto", padding: "0 20px" }}>
                  실제 데이터 보기
                </Link>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Compact Ledger */}
            <div className="ledger-wrap desktop-table">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>상장사 · 대표 브랜드</th>
                    <th>GenRank 순위 · 카테고리/브랜드 원문</th>
                    <th className="right">현재가</th>
                    <th className="right">{pLabel}</th>
                    <th className="right">지수 대비</th>
                    <th>추이</th>
                    <th>체감 구간</th>
                    <th className="right">영수증</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => {
                    const inReceipt = selectedSlugs.includes(s.routeSlug);
                    const r = getRet(s);
                    const al = getAlpha(s);
                    return (
                      <tr key={s.routeSlug} data-selected={inReceipt}>
                        <td>
                          <div className="stock-primary">
                            <div className="stock-name-row">
                              <Link href={`/b/${s.routeSlug}`} className="stock-name">
                                {s.companyKo}
                              </Link>
                              <span className="ticker-tag">{s.ticker}</span>
                            </div>
                            <span className="brand-sub">{s.matchedBrandName}</span>
                          </div>
                        </td>

                        <td>
                          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                            <span>
                              <Link href={`/c/${s.primaryCategoryKey}`} className="inline-link" style={{ fontSize: 12.5 }}>
                                {s.primaryCategoryKo}
                              </Link>{" "}
                              <strong className="num">#{s.categoryRank}</strong>
                              {s.rankDelta != null && s.rankDelta !== 0 && (
                                <span
                                  className={`num ${s.rankDelta > 0 ? "pos" : "neg"}`}
                                  style={{ fontSize: 11, marginLeft: 4 }}
                                >
                                  {s.rankDelta > 0 ? `▲${s.rankDelta}` : `▼${Math.abs(s.rankDelta)}`}
                                </span>
                              )}
                            </span>
                            <span style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                              점수 <span className="num">{s.genrankScore}</span> ·{" "}
                              <a
                                href={s.genrankEntityUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ext-link"
                              >
                                브랜드 ↗
                              </a>{" "}
                              ·{" "}
                              <a
                                href={s.genrankCategoryUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ext-link"
                              >
                                카테고리 ↗
                              </a>
                            </span>
                          </div>
                        </td>

                        <td className="right num" style={{ whiteSpace: "nowrap" }}>
                          {s.quote.ok ? formatPriceLocal(s.quote.price, s.quote.currency) : "지연"}
                        </td>

                        <td
                          className={`right num ${r >= 0 ? "pos" : "neg"}`}
                          style={{ fontWeight: 700, whiteSpace: "nowrap" }}
                        >
                          {s.quote.ok ? `${r >= 0 ? "+" : ""}${r.toFixed(1)}%` : "—"}
                        </td>

                        <td
                          className={`right num ${al >= 0 ? "pos" : "neg"}`}
                          style={{ fontSize: 12.5, whiteSpace: "nowrap" }}
                        >
                          {s.quote.ok ? `${al >= 0 ? "+" : ""}${al.toFixed(1)}%p` : "—"}
                        </td>

                        <td>
                          <MiniSparkline series={s.quote.series} positive={r >= 0} />
                        </td>

                        <td>
                          <span className={`quad-tag quad-${s.quadrant}`}>{s.quadrantLabel}</span>
                        </td>

                        <td className="right">
                          <button
                            type="button"
                            className="basket-toggle"
                            data-in={inReceipt}
                            onClick={() => toggleSlug(s.routeSlug)}
                          >
                            {inReceipt ? "담김 ✓" : "+ 영수증"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile 375px Cards */}
            <div className="mobile-cards">
              {filtered.map((s) => {
                const inReceipt = selectedSlugs.includes(s.routeSlug);
                const r = getRet(s);
                const al = getAlpha(s);
                return (
                  <article key={s.routeSlug} className="mobile-stock-card" data-selected={inReceipt}>
                    <div className="mobile-card-top">
                      <div>
                        <div className="stock-name-row">
                          <Link href={`/b/${s.routeSlug}`} className="stock-name">
                            {s.companyKo}
                          </Link>
                          <span className="ticker-tag">{s.ticker}</span>
                        </div>
                        <div className="brand-sub">
                          {s.matchedBrandName} · {s.primaryCategoryKo} #{s.categoryRank}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="basket-toggle"
                        data-in={inReceipt}
                        onClick={() => toggleSlug(s.routeSlug)}
                      >
                        {inReceipt ? "담김 ✓" : "+ 영수증"}
                      </button>
                    </div>

                    <div className="mobile-card-metrics">
                      <div>
                        <div style={{ color: "var(--ink-muted)" }}>GenRank 점수</div>
                        <strong className="num">{s.genrankScore}</strong>
                      </div>
                      <div>
                        <div style={{ color: "var(--ink-muted)" }}>{pLabel} 수익률</div>
                        <strong className={`num ${r >= 0 ? "pos" : "neg"}`}>
                          {s.quote.ok ? `${r >= 0 ? "+" : ""}${r.toFixed(1)}%` : "—"}
                        </strong>
                      </div>
                      <div>
                        <div style={{ color: "var(--ink-muted)" }}>{s.benchmarkName} 대비</div>
                        <strong className={`num ${al >= 0 ? "pos" : "neg"}`}>
                          {s.quote.ok ? `${al >= 0 ? "+" : ""}${al.toFixed(1)}%p` : "—"}
                        </strong>
                      </div>
                    </div>

                    <div className="mobile-card-foot">
                      <span className={`quad-tag quad-${s.quadrant}`}>{s.quadrantLabel}</span>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <Link href={`/b/${s.routeSlug}`} className="inline-link">
                          상세
                        </Link>
                        <a href={s.genrankEntityUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                          브랜드 ↗
                        </a>
                        <a href={s.genrankCategoryUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                          카테고리 ↗
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>
    </>
  );
}
