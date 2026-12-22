"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ChegamStockRow } from "@/lib/service";
import type { MarketQuote } from "@/lib/market";
import { EquityCurveChart } from "./Sparkline";
import { ActionCopyButton } from "./ActionCopyButton";
import { ApiErrorBanner, SlowResponseBanner } from "./StatusStates";
import { StockCatalog } from "./StockCatalog";
import { ReceiptScanner, type ScanCompletePayload } from "./ReceiptScanner";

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
  if (abs >= 1_000_000) return `${sign}${Math.round(abs / 10000).toLocaleString("ko-KR")}만 원`;
  return `${sign}${abs.toLocaleString("ko-KR")}원`;
}

function SawtoothEdge({ flip = false }: { flip?: boolean }) {
  const points = Array.from({ length: 42 }, (_, i) => {
    const x1 = i * 10;
    const x2 = x1 + 5;
    return flip ? `${x1},0 ${x2},9` : `${x1},9 ${x2},0`;
  }).join(" ");
  const full = flip ? `0,0 ${points} 420,0` : `0,9 ${points} 420,9`;
  return (
    <svg className="receipt-edge" viewBox="0 0 420 10" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={full} fill="#fffdf8" />
      <polyline points={points} fill="none" stroke="#1c1a17" strokeWidth="1" />
    </svg>
  );
}

export function ReceiptStudio({
  stocks,
  kospi,
  weekLabel,
  nextRunLabel,
  runId,
  findingsSlot,
}: {
  stocks: ChegamStockRow[];
  kospi: MarketQuote;
  weekLabel: string;
  nextRunLabel?: string;
  runId: string;
  findingsSlot?: React.ReactNode;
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
  const [weightMode, setWeightMode] = useState<"scanned" | "genrank" | "equal">("genrank");
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(defaultSlugs);
  const [scannedAmounts, setScannedAmounts] = useState<Record<string, number>>({});
  const [scanMeta, setScanMeta] = useState<{
    source: "ocr" | "sample-ocr" | "text";
    totalKrw: number;
    brandCount: number;
    elapsedMs: number;
  } | null>(null);
  const [restoredFromSaved, setRestoredFromSaved] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState<{
    savedWeek: string;
    savedBudget: number;
    savedFinalValue: number;
  } | null>(null);
  const [diagnosticState, setDiagnosticState] = useState<string | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);

  useEffect(() => {
    try {
      const st = new URLSearchParams(window.location.search).get("state");
      if (st) {
        setDiagnosticState(st);
        if (st === "empty") setCatalogOpen(true);
      }

      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          slugs?: string[];
          budget?: number;
          updatedWeek?: string;
          lastFinalValue?: number;
        };
        if (Array.isArray(parsed.slugs) && parsed.slugs.length > 0) {
          const validSet = new Set(stocks.map((s) => s.routeSlug));
          const clean = parsed.slugs.filter((sl) => validSet.has(sl));
          if (clean.length > 0) {
            setSelectedSlugs(clean);
            setActivePreset("custom");
            setRestoredFromSaved(true);
            if (typeof parsed.lastFinalValue === "number") {
              setSavedSnapshot({
                savedWeek: parsed.updatedWeek || weekLabel,
                savedBudget: typeof parsed.budget === "number" ? parsed.budget : 5_000_000,
                savedFinalValue: parsed.lastFinalValue,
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
  }, [stocks, weekLabel]);

  const getRet = (s: ChegamStockRow) =>
    period === "1m" ? s.quote.ret1m : period === "6m" ? s.quote.ret6m : s.quote.ret3m;
  const pLabel = period === "1m" ? "1개월" : period === "6m" ? "6개월" : "3개월";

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

  const companyNameBySlug = useMemo(
    () => Object.fromEntries(stocks.map((s) => [s.routeSlug, s.companyKo])),
    [stocks]
  );
  const tickerBySlug = useMemo(
    () => Object.fromEntries(stocks.map((s) => [s.routeSlug, s.ticker])),
    [stocks]
  );

  const hasScan = Boolean(scanMeta && Object.keys(scannedAmounts).length > 0);

  const receipt = useMemo(() => {
    const valid = selectedStocks.filter((s) => s.quote.ok);
    const benchRet = period === "1m" ? kospi.ret1m : period === "6m" ? kospi.ret6m : kospi.ret3m;
    const weightsBySlug: Record<string, number> = {};
    if (valid.length === 0) {
      return {
        avgRet: 0,
        equalRet: 0,
        genrankRet: 0,
        scannedRet: 0,
        weightSpread: 0,
        genrankVsScannedSpread: 0,
        genrankVsScannedWon: 0,
        finalValue: budget,
        pnl: 0,
        benchRet,
        alpha: 0,
        alphaWon: 0,
        weightsBySlug,
        portCurve: [],
        benchCurve: [],
        alertStock: null as ChegamStockRow | null,
        avgRank: 0,
        gradeLabel: "",
      };
    }

    // 3-way weighting: Actual scanned KRW spend vs Live GenRank API score vs Equal baseline
    const totalScore = valid.reduce((acc, s) => acc + Math.max(10, s.genrankScore), 0);
    const totalScanned = valid.reduce((acc, s) => acc + (scannedAmounts[s.routeSlug] || 0), 0);
    const effectiveMode = weightMode === "scanned" && totalScanned <= 0 ? "genrank" : weightMode;

    for (const s of valid) {
      if (effectiveMode === "scanned" && totalScanned > 0) {
        weightsBySlug[s.routeSlug] = (scannedAmounts[s.routeSlug] || 0) / totalScanned;
      } else if (effectiveMode === "genrank") {
        weightsBySlug[s.routeSlug] = Math.max(10, s.genrankScore) / totalScore;
      } else {
        weightsBySlug[s.routeSlug] = 1 / valid.length;
      }
    }

    const equalRet = Number((valid.reduce((acc, s) => acc + getRet(s), 0) / valid.length).toFixed(2));
    const genrankRet = Number(
      valid.reduce((acc, s) => acc + getRet(s) * (Math.max(10, s.genrankScore) / totalScore), 0).toFixed(2)
    );
    const scannedRet =
      totalScanned > 0
        ? Number(
            valid.reduce((acc, s) => acc + getRet(s) * ((scannedAmounts[s.routeSlug] || 0) / totalScanned), 0).toFixed(2)
          )
        : equalRet;
    const avgRet = Number(
      valid.reduce((acc, s) => acc + getRet(s) * (weightsBySlug[s.routeSlug] ?? 0), 0).toFixed(2)
    );
    const weightSpread = Number((avgRet - equalRet).toFixed(2));
    const genrankVsScannedSpread = Number((genrankRet - scannedRet).toFixed(2));
    const genrankVsScannedWon = Math.round((budget * genrankVsScannedSpread) / 100);
    const finalValue = Math.round(budget * (1 + avgRet / 100));
    const pnl = finalValue - budget;
    const alpha = Number((avgRet - benchRet).toFixed(2));
    const alphaWon = Math.round((budget * alpha) / 100);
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
        let weightedPct = 0;
        let dateStr = "";
        for (const s of valid) {
          const ser = s.quote.series.slice(-minLen);
          const base = ser[0].close || 1;
          weightedPct += (((ser[i].close - base) / base) * 100) * (weightsBySlug[s.routeSlug] ?? 0);
          dateStr = ser[i].date;
        }
        portCurve.push({ date: dateStr, pct: Number(weightedPct.toFixed(2)) });
      }
    }

    return {
      avgRet,
      equalRet,
      genrankRet,
      scannedRet,
      weightSpread,
      genrankVsScannedSpread,
      genrankVsScannedWon,
      finalValue,
      pnl,
      benchRet,
      alpha,
      alphaWon,
      weightsBySlug,
      portCurve,
      benchCurve,
      alertStock,
      avgRank: Number((valid.reduce((acc, s) => acc + s.categoryRank, 0) / valid.length).toFixed(1)),
      gradeLabel:
        alpha >= 15
          ? "소비 선구안 S등급 · 시장 방어"
          : alpha >= 5
            ? "체감 방어 A등급 · 코스피 초과"
            : valid.filter((s) => s.quadrant === "mindshare-lead").length >= 2
              ? "선행 발굴형 · 괴리 집중"
              : "시장 동행형 · 균형 영수증",
    };
  }, [selectedStocks, budget, period, weightMode, kospi, scannedAmounts]);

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
    return { stock: candidate, newAvgRet, gainPct: Number((newAvgRet - receipt.avgRet).toFixed(2)) };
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
        })
      );
    } catch {
      // ignore
    }
  }, [selectedSlugs, budget, weekLabel, receipt.finalValue]);

  function handleScanComplete(payload: ScanCompletePayload) {
    const validSet = new Set(stocks.map((s) => s.routeSlug));
    const matched = payload.result.items.filter((it) => validSet.has(it.routeSlug));
    if (matched.length === 0) return;

    const amountMap: Record<string, number> = {};
    let totalKrw = 0;
    for (const it of matched) {
      amountMap[it.routeSlug] = it.amountKrw;
      totalKrw += it.amountKrw;
    }

    setScannedAmounts(amountMap);
    setSelectedSlugs(matched.map((it) => it.routeSlug));
    setBudget(Math.max(5_000, totalKrw));
    setWeightMode("scanned");
    setActivePreset("scanned");
    setScanMeta({
      source: payload.source,
      totalKrw,
      brandCount: matched.length,
      elapsedMs: payload.elapsedMs,
    });
  }

  function handleClearScan() {
    setScannedAmounts({});
    setScanMeta(null);
    setWeightMode("genrank");
    if (budget < 500_000) setBudget(5_000_000);
  }

  function toggleSlug(slug: string) {
    setActivePreset("custom");
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((x) => x !== slug) : prev.length < 10 ? [...prev, slug] : prev
    );
  }

  function applyPreset(preset: (typeof LIFE_PRESETS)[number]) {
    setActivePreset(preset.id);
    setScannedAmounts({});
    setScanMeta(null);
    if (weightMode === "scanned") setWeightMode("genrank");
    if (budget < 500_000) setBudget(5_000_000);
    if (preset.slugs) {
      const valid = new Set(stocks.map((s) => s.routeSlug));
      setSelectedSlugs(preset.slugs.filter((sl) => valid.has(sl)));
    } else if (preset.mode === "divergence") {
      setSelectedSlugs(
        stocks.filter((s) => s.quadrant === "mindshare-lead" && s.quote.ok).slice(0, 5).map((s) => s.routeSlug)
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

  const basketShareUrl = `/basket?tickers=${encodeURIComponent(
    selectedStocks.map((s) => s.ticker).join(",")
  )}&budget=${budget}&period=${period}&weight=${weightMode === "equal" ? "equal" : "genrank"}`;

  const receiptPngUrl = useMemo(() => {
    const qs = new URLSearchParams({
      mode: "receipt",
      kicker: `CHEGAMJU RECEIPT · ${weekLabel}`,
      title: `내 소비 영수증 ${selectedStocks.length}종목 (${pLabel})`,
      sub: selectedStocks.slice(0, 5).map((s) => s.companyKo).join(" · "),
      items: selectedStocks
        .slice(0, 6)
        .map((s) => `${s.companyKo} (${getRet(s) >= 0 ? "+" : ""}${getRet(s).toFixed(1)}%)`)
        .join("|"),
      budget: formatWon(budget),
      finalValue: formatWon(receipt.finalValue),
      statValue: `${receipt.avgRet >= 0 ? "+" : ""}${receipt.avgRet}%`,
      alpha: `${receipt.alpha >= 0 ? "+" : ""}${receipt.alpha}%p`,
      tone: receipt.avgRet >= 0 ? "pine" : "neg",
    });
    return `/api/og?${qs.toString()}`;
  }, [selectedStocks, weekLabel, pLabel, budget, receipt]);

  const orderChecklistMemo = useMemo(() => {
    return [
      `# 체감주 모의 체결 영수증 (${weekLabel})`,
      `- 출처: GenRank.com (https://www.genrank.com/ko-kr) × Yahoo Finance 실주가 대조`,
      `- 조건: 모의 투자금 ${budget.toLocaleString("ko-KR")}원 · ${selectedStocks.length}종목 균등 배분 · 기준 ${pLabel}`,
      `- 결과: 평가액 ${receipt.finalValue.toLocaleString("ko-KR")}원 (${receipt.avgRet >= 0 ? "+" : ""}${receipt.avgRet}%, 코스피 대비 ${receipt.alpha >= 0 ? "+" : ""}${receipt.alpha}%p)`,
      "",
      "## 영수증 편입 종목 · 장 시작 전 체크리스트",
      ...selectedStocks.map(
        (s) =>
          `- [ ] **${s.companyKo}** (${s.ticker}) — ${s.primaryCategoryKo} #${s.categoryRank} | ${pLabel} ${getRet(s) >= 0 ? "+" : ""}${getRet(s)}% | 브랜드: ${s.genrankEntityUrl} | 카테고리: ${s.genrankCategoryUrl}`
      ),
      "",
      "- ※ AI 추천 순위는 실적·품질 순위가 아니며 투자 권유가 아닙니다.",
    ].join("\n");
  }, [selectedStocks, budget, pLabel, receipt, weekLabel]);

  function downloadMondayReminderIcs() {
    const now = new Date();
    const day = now.getDay();
    const daysToMon = day === 1 ? 7 : (8 - day) % 7 || 7;
    const target = new Date(now.getTime() + daysToMon * 86400_000);
    const ymd = `${target.getFullYear()}${String(target.getMonth() + 1).padStart(2, "0")}${String(
      target.getDate()
    ).padStart(2, "0")}`;
    const shareFull = `https://chegamju.vercel.app${basketShareUrl}`;
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//CHEGAMJU//GenRank Weekly Check//KO",
      "BEGIN:VEVENT",
      `DTSTART;TZID=Asia/Seoul:${ymd}T084000`,
      `DTEND;TZID=Asia/Seoul:${ymd}T085500`,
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
    a.download = `chegamju-monday-check-${ymd}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  if (diagnosticState === "error") {
    return <ApiErrorBanner />;
  }

  return (
    <>
      {diagnosticState === "slow" && (
        <SlowResponseBanner
          message={`외부 시세 서버 또는 GenRank API 응답이 평소보다 느립니다. 주간 캐시에 저장된 최신 측정본(${weekLabel})을 우선 표시합니다.`}
          showBackLink
        />
      )}

      <ReceiptScanner
        companyNameBySlug={companyNameBySlug}
        tickerBySlug={tickerBySlug}
        onScanComplete={handleScanComplete}
        onClearScan={handleClearScan}
        activeScanSummary={scanMeta}
      />

      <section className="receipt-studio" id="receipt-studio" aria-label="체감주 영수증 발급기">
        <div className="picker-panel">
          <div className="picker-head">
            <h2 className="picker-title">1. 직접 골라 담기 · 스캔 품목 편집 ({selectedStocks.length}/10)</h2>
            <span className="num" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
              {scanMeta
                ? `스캔 영수증 ${scanMeta.totalKrw.toLocaleString("ko-KR")}원 반영 중`
                : restoredFromSaved
                  ? "이전 영수증 복원됨"
                  : "누르면 오른쪽 영수증이 즉시 바뀝니다"}
            </span>
          </div>

          <div className="studio-controls">
            <div className="seg-group">
              <span className="control-label">투자금</span>
              {scanMeta && (
                <button
                  type="button"
                  className="pill-btn"
                  data-active={budget === scanMeta.totalKrw}
                  onClick={() => setBudget(scanMeta.totalKrw)}
                >
                  실제 지출 {scanMeta.totalKrw.toLocaleString("ko-KR")}원
                </button>
              )}
              {[1_000_000, 5_000_000, 10_000_000].map((amt) => (
                <button key={amt} type="button" className="pill-btn" data-active={budget === amt} onClick={() => setBudget(amt)}>
                  {amt / 10000}만 원
                </button>
              ))}
            </div>
            <div className="seg-group">
              <span className="control-label">기간</span>
              {(["1m", "3m", "6m"] as const).map((p) => (
                <button key={p} type="button" className="pill-btn" data-active={period === p} onClick={() => setPeriod(p)}>
                  {p === "1m" ? "1개월" : p === "3m" ? "3개월" : "6개월"}
                </button>
              ))}
            </div>
            <div className="seg-group">
              <span className="control-label">배분</span>
              {hasScan && (
                <button
                  type="button"
                  className="pill-btn"
                  data-active={weightMode === "scanned"}
                  onClick={() => setWeightMode("scanned")}
                >
                  실제 지출 비중
                </button>
              )}
              <button
                type="button"
                className="pill-btn"
                data-active={weightMode === "genrank"}
                onClick={() => setWeightMode("genrank")}
              >
                GenRank 점수 비례
              </button>
              <button
                type="button"
                className="pill-btn"
                data-active={weightMode === "equal"}
                onClick={() => setWeightMode("equal")}
              >
                균등 배분
              </button>
            </div>
          </div>

          <div className="preset-strip" role="group" aria-label="생활 영수증 빠른 선택">
            {LIFE_PRESETS.map((pr) => (
              <button key={pr.id} type="button" className="preset-btn" data-active={activePreset === pr.id} onClick={() => applyPreset(pr)}>
                {pr.label}
              </button>
            ))}
          </div>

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

          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 12, paddingTop: 10, borderTop: "1px dotted var(--rule)", fontSize: 12, color: "var(--ink-muted)" }}>
            <span>전체 44개 상장사 중 최대 10종목까지 영수증에 인쇄할 수 있습니다.</span>
            <button
              type="button"
              onClick={() => setCatalogOpen(true)}
              className="inline-link"
              style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: 12 }}
            >
              44개 전체 검색·추가 펼치기 ↓
            </button>
          </div>
        </div>

        <aside className="receipt-column" aria-label="내 체감주 모의 체결 영수증">
          {/* Mobile-only instant preset switcher right above the Thermal Receipt */}
          <div className="mobile-only-presets" role="group" aria-label="모바일 빠른 영수증 전환">
            {LIFE_PRESETS.map((pr) => (
              <button
                key={`m-${pr.id}`}
                type="button"
                className="preset-btn"
                data-active={activePreset === pr.id}
                onClick={() => applyPreset(pr)}
              >
                {pr.label}
              </button>
            ))}
          </div>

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
                    <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer" className="inline-link">
                      GenRank.com ↗
                    </a>
                  </span>
                </div>
                {nextRunLabel && (
                  <div className="num" style={{ marginTop: 4, fontSize: 11, fontWeight: 600, color: "var(--pine)" }}>
                    {nextRunLabel} · 내 영수증 자동 추적
                  </div>
                )}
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
                  <span>코스피(^KS11)</span>
                  <span className="num" style={{ whiteSpace: "nowrap" }}>
                    {receipt.benchRet >= 0 ? "+" : ""}
                    {receipt.benchRet}% (
                    {weightMode === "scanned" ? "실제 지출 비중" : weightMode === "genrank" ? "AI점수 비례" : "균등"})
                  </span>
                </div>
                {hasScan ? (
                  <div className="receipt-scan-compare">
                    <div className="receipt-subrow" style={{ fontSize: 11.5, gap: 6, flexWrap: "wrap", wordBreak: "keep-all" }}>
                      <span>AI 점수 비중 대조</span>
                      <strong
                        className={`num ${receipt.genrankVsScannedSpread >= 0 ? "pos" : "neg"}`}
                        style={{ whiteSpace: "nowrap" }}
                      >
                        AI비중 {receipt.genrankVsScannedSpread >= 0 ? "+" : ""}
                        {receipt.genrankVsScannedSpread}%p ({receipt.genrankVsScannedWon >= 0 ? "+" : ""}
                        {formatWon(receipt.genrankVsScannedWon)})
                      </strong>
                    </div>
                    <div className="receipt-subrow" style={{ fontSize: 11.5, gap: 6, flexWrap: "wrap", wordBreak: "keep-all" }}>
                      <span>코스피 방어 환산</span>
                      <strong className={`num ${receipt.alphaWon >= 0 ? "pos" : "neg"}`} style={{ whiteSpace: "nowrap" }}>
                        {receipt.alphaWon >= 0 ? "+" : ""}
                        {formatWon(receipt.alphaWon)} (아메리카노 {(Math.abs(receipt.alphaWon) / 4500).toFixed(1)}잔)
                      </strong>
                    </div>
                  </div>
                ) : (
                  weightMode === "genrank" && (
                    <div className="receipt-subrow" style={{ fontSize: 11.5 }}>
                      <span>AI점수 비례 vs 균등</span>
                      <strong className={`num ${receipt.weightSpread >= 0 ? "pos" : "neg"}`} style={{ whiteSpace: "nowrap" }}>
                        {receipt.weightSpread >= 0 ? "+" : ""}
                        {receipt.weightSpread}%p (균등 {receipt.equalRet >= 0 ? "+" : ""}
                        {receipt.equalRet}%)
                      </strong>
                    </div>
                  )
                )}
                {receipt.gradeLabel && (
                  <div className="receipt-grade-bar">
                    <strong>{receipt.gradeLabel}</strong>
                    <span className="num" style={{ fontSize: 11, color: "var(--ink-muted)", whiteSpace: "nowrap" }}>
                      평균 GenRank #{receipt.avgRank}위
                    </span>
                  </div>
                )}
                {!hasScan && savedSnapshot && savedSnapshot.savedBudget === budget && (
                  <div className="receipt-revisit-bar">
                    이전 저장({savedSnapshot.savedWeek.slice(0, 12)}) 대비{" "}
                    <strong className={`num ${receipt.finalValue - savedSnapshot.savedFinalValue >= 0 ? "pos" : "neg"}`}>
                      {receipt.finalValue - savedSnapshot.savedFinalValue >= 0 ? "+" : ""}
                      {formatWon(receipt.finalValue - savedSnapshot.savedFinalValue)}
                    </strong>
                  </div>
                )}
              </div>

              <ul className="receipt-items">
                {selectedStocks.length === 0 ? (
                  <li style={{ padding: "14px 0", textAlign: "center", fontSize: 13, color: "var(--ink-muted)" }}>
                    왼쪽에서 쓰는 브랜드를 1개 이상 선택하면 영수증이 인쇄됩니다.
                  </li>
                ) : (
                  selectedStocks.map((s, idx) => {
                    const r = getRet(s);
                    const w = receipt.weightsBySlug[s.routeSlug] ?? 0;
                    const alloc = Math.round(budget * w);
                    const spnl = Math.round((alloc * r) / 100);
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
                            <span className="ticker-tag">
                              {weightMode === "scanned" && scannedAmounts[s.routeSlug]
                                ? `${scannedAmounts[s.routeSlug].toLocaleString("ko-KR")}원 · ${Math.round(w * 100)}%`
                                : `${Math.round(w * 100)}%`}
                            </span>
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
                            {s.primaryCategoryKo} #{s.categoryRank} (점수 {s.genrankScore})
                          </Link>
                          <a href={s.genrankEntityUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                            GenRank 브랜드 원문 ↗
                          </a>
                          <a href={s.genrankCategoryUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                            GenRank 카테고리 원문 ↗
                          </a>
                        </div>
                      </li>
                    );
                  })
                )}
              </ul>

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
                      <a href={receipt.alertStock.naverUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                        네이버증권 ↗
                      </a>
                    ) : (
                      <a href={receipt.alertStock.yahooUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                        Yahoo ↗
                      </a>
                    )}
                    {receipt.alertStock.dartUrl && (
                      <a href={receipt.alertStock.dartUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                        DART 공시 ↗
                      </a>
                    )}
                  </div>
                </div>
              )}

              {boosterPick && (
                <div className="receipt-booster">
                  <div className="eyebrow" style={{ color: "var(--pine)", marginBottom: 3 }}>
                    가정 시뮬레이션 · 영수증 보완 1픽
                  </div>
                  <div style={{ fontSize: 12.5, lineHeight: 1.48 }}>
                    AI 상위 <strong>{boosterPick.stock.companyKo} ({boosterPick.stock.primaryCategoryKo} #{boosterPick.stock.categoryRank})</strong>를 추가하면 {pLabel} 수익률이{" "}
                    <strong className="num pos">+{boosterPick.gainPct}%p</strong> 개선(
                    <span className="num">{boosterPick.newAvgRet >= 0 ? "+" : ""}{boosterPick.newAvgRet}%</span>)됩니다.
                  </div>
                  <button type="button" className="booster-add-btn" onClick={() => toggleSlug(boosterPick.stock.routeSlug)}>
                    + {boosterPick.stock.companyKo} 영수증에 바로 추가
                  </button>
                </div>
              )}

              <EquityCurveChart portfolioSeries={receipt.portCurve} benchmarkSeries={receipt.benchCurve} benchmarkLabel="코스피 (^KS11)" />

              <div className="action-stack">
                <Link href={basketShareUrl} className="btn-primary">
                  내 영수증 공유 리포트 열기 →
                </Link>
                <a href={receiptPngUrl} download={`chegamju-receipt-${period}.png`} target="_blank" rel="noopener noreferrer" className="btn-secondary">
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

      {findingsSlot}

      <section className="section" id="catalog">
        <div className="catalog-toggle-bar">
          <div>
            <strong style={{ fontFamily: "var(--font-serif)", fontSize: 17 }}>
              44개 전체 상장사 검색 · 영수증 품목 추가
            </strong>
            <div style={{ fontSize: 12.5, color: "var(--ink-muted)", marginTop: 2 }}>
              국내 KRX·코스닥 34곳 + 해외 상장 소비재 10곳을 업종·괴리·검색어로 찾아 영수증에 담습니다.
            </div>
          </div>
          <button
            type="button"
            className="btn-secondary"
            style={{ width: "auto", padding: "0 16px", minHeight: 40 }}
            onClick={() => setCatalogOpen((prev) => !prev)}
            aria-expanded={catalogOpen}
          >
            {catalogOpen ? "목록 접기 ▲" : "44개 종목 펼쳐서 찾기 ▼"}
          </button>
        </div>

        {catalogOpen && (
          <StockCatalog
            stocks={stocks}
            period={period}
            weekLabel={weekLabel}
            selectedSlugs={selectedSlugs}
            onToggle={toggleSlug}
            forceEmpty={diagnosticState === "empty"}
            onClearForceEmpty={() => setDiagnosticState(null)}
          />
        )}
      </section>
    </>
  );
}
