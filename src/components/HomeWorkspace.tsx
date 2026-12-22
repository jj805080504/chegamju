"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ChegamStockRow } from "@/lib/service";
import type { MarketQuote } from "@/lib/market";
import { SECTORS, type SectorId } from "@/lib/universe";
import { MiniSparkline, EquityCurveChart, QuadrantScatter } from "./Sparkline";
import { ActionCopyButton } from "./ActionCopyButton";

const STORAGE_KEY = "chegamju_basket_v1";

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

export function HomeWorkspace({
  stocks,
  kospi,
  nasdaq,
  weekLabel,
  diagnosticState,
}: {
  stocks: ChegamStockRow[];
  kospi: MarketQuote;
  nasdaq: MarketQuote;
  weekLabel: string;
  diagnosticState?: string;
}) {
  const defaultSlugs = useMemo(() => {
    const leads = stocks.filter((s) => s.quadrant === "mindshare-lead" && s.quote.ok).slice(0, 5);
    return (leads.length >= 3 ? leads : stocks.slice(0, 5)).map((s) => s.routeSlug);
  }, [stocks]);

  const [budget, setBudget] = useState<number>(5_000_000);
  const [period, setPeriod] = useState<"1m" | "3m" | "6m">("3m");
  const [marketFilter, setMarketFilter] = useState<"all" | "kr" | "global">("all");
  const [sectorFilter, setSectorFilter] = useState<"all" | SectorId>("all");
  const [quadrantFilter, setQuadrantFilter] = useState<"all" | ChegamStockRow["quadrant"]>("all");
  const [sortBy, setSortBy] = useState<"divergence" | "score" | "return" | "alpha">("divergence");
  const [query, setQuery] = useState<string>("");
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(defaultSlugs);
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [restoredFromSaved, setRestoredFromSaved] = useState(false);

  // Restore saved watchlist on repeat Monday visits
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { slugs?: string[]; budget?: number };
        if (Array.isArray(parsed.slugs) && parsed.slugs.length > 0) {
          const validSet = new Set(stocks.map((s) => s.routeSlug));
          const clean = parsed.slugs.filter((sl) => validSet.has(sl));
          if (clean.length > 0) {
            setSelectedSlugs(clean);
            setRestoredFromSaved(true);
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

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ slugs: selectedSlugs, budget, updatedWeek: weekLabel }));
    } catch {
      // ignore
    }
  }, [selectedSlugs, budget, weekLabel]);

  const getRet = (s: ChegamStockRow) =>
    period === "1m" ? s.quote.ret1m : period === "6m" ? s.quote.ret6m : s.quote.ret3m;
  const getAlpha = (s: ChegamStockRow) =>
    period === "1m" ? s.alpha1m : period === "6m" ? s.alpha6m : s.alpha3m;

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

  const selectedStocks = useMemo(
    () => selectedSlugs.map((sl) => stocks.find((s) => s.routeSlug === sl)).filter((s): s is ChegamStockRow => Boolean(s)),
    [selectedSlugs, stocks]
  );

  // Equal-weight live backtest calculation
  const backtest = useMemo(() => {
    const valid = selectedStocks.filter((s) => s.quote.ok);
    if (valid.length === 0) {
      return { avgRet: 0, finalValue: budget, pnl: 0, benchRet: kospi.ret3m, alpha: 0, portCurve: [], benchCurve: [] };
    }
    const avgRet = Number((valid.reduce((acc, s) => acc + getRet(s), 0) / valid.length).toFixed(2));
    const finalValue = Math.round(budget * (1 + avgRet / 100));
    const pnl = finalValue - budget;
    const benchRet = period === "1m" ? kospi.ret1m : period === "6m" ? kospi.ret6m : kospi.ret3m;
    const alpha = Number((avgRet - benchRet).toFixed(2));

    // Align normalized daily return curve over the selected lookback window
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

    return { avgRet, finalValue, pnl, benchRet, alpha, portCurve, benchCurve };
  }, [selectedStocks, budget, period, kospi]);

  function toggleSlug(slug: string) {
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((x) => x !== slug) : prev.length < 10 ? [...prev, slug] : prev
    );
  }

  function applyPreset(kind: "divergence" | "kr-rank1" | "dual-strength") {
    if (kind === "divergence") {
      setSelectedSlugs(stocks.filter((s) => s.quadrant === "mindshare-lead" && s.quote.ok).slice(0, 5).map((s) => s.routeSlug));
    } else if (kind === "kr-rank1") {
      setSelectedSlugs(
        stocks
          .filter((s) => (s.market === "KRX" || s.market === "KOSDAQ") && s.categoryRank === 1 && s.quote.ok)
          .sort((a, b) => b.genrankScore - a.genrankScore)
          .slice(0, 5)
          .map((s) => s.routeSlug)
      );
    } else {
      setSelectedSlugs(
        stocks
          .filter((s) => s.quadrant === "dual-strength" && s.quote.ok)
          .sort((a, b) => b.alpha3m - a.alpha3m)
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
  }

  const basketShareUrl = `/basket?tickers=${encodeURIComponent(
    selectedStocks.map((s) => s.ticker).join(",")
  )}&budget=${budget}&period=${period}`;

  const researchMemo = useMemo(() => {
    const pLabel = period === "1m" ? "1개월" : period === "6m" ? "6개월" : "3개월";
    const lines = [
      `# 체감주 리서치 메모 (${weekLabel})`,
      `- 출처: GenRank.com (https://www.genrank.com/ko-kr) + Yahoo Finance 실주가 대조`,
      `- 모의 투자금: ${budget.toLocaleString("ko-KR")}원 (${selectedStocks.length}종목 균등 배분 / 기준 기간 ${pLabel})`,
      `- 모의 수익률: ${backtest.avgRet >= 0 ? "+" : ""}${backtest.avgRet}% (코스피 ${backtest.benchRet >= 0 ? "+" : ""}${backtest.benchRet}% 대비 ${backtest.alpha >= 0 ? "+" : ""}${backtest.alpha}%p)`,
      "",
      "## 편입 종목 체크리스트",
      ...selectedStocks.map(
        (s) =>
          `- [ ] **${s.companyKo}** (${s.ticker}) — ${s.primaryCategoryKo} #${s.categoryRank} (점수 ${s.genrankScore}) | ${pLabel} ${getRet(s) >= 0 ? "+" : ""}${getRet(s)}% | 상태: ${s.quadrantLabel} | GenRank: ${s.genrankEntityUrl}`
      ),
      "",
      "## 장 시작 전 확인 항목",
      "- [ ] DART 최근 분기 영업이익·매출 추이 교차 확인",
      "- [ ] GenRank 원문에서 추천 근거 질문과 인용 출처 확인",
      "- ※ AI 추천 순위는 실적·품질 순위가 아니며 투자 권유가 아닙니다.",
    ];
    return lines.join("\n");
  }, [selectedStocks, budget, period, backtest, weekLabel]);

  return (
    <section className="section" id="simulator">
      <div className="section-head">
        <h2 className="section-title">체감-주가 괴리 대조표 & 모의 바스켓</h2>
        <span className="section-sub">
          표시 종목 <strong className="num">{filtered.length}</strong> / {stocks.length}개 · 측정 주 {weekLabel}
        </span>
      </div>

      {diagnosticState === "slow" && (
        <div className="status-banner" data-tone="slow" role="status">
          <span>
            <strong>응답 지연 안내:</strong> 외부 시세 서버 또는 GenRank API 응답이 평소보다 느립니다. 주간 캐시에
            저장된 최신 측정본({weekLabel})을 우선 표시합니다.
          </span>
          <Link href="/" className="inline-link">정상 화면으로 돌아가기</Link>
        </div>
      )}

      {/* Interactive 4-Quadrant SVG Chart */}
      <QuadrantScatter
        stocks={filtered}
        period={period}
        selectedSlugs={selectedSlugs}
        hoveredSlug={hoveredSlug}
        onHover={setHoveredSlug}
        onToggle={toggleSlug}
      />

      <div className="workspace-grid">
        {/* LEFT COLUMN: Controls + Ledger Table / Mobile Cards */}
        <div>
          <div className="controls-bar">
            <div className="controls-row">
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

              <span className="control-label" style={{ marginLeft: 8 }}>시장</span>
              {(
                [
                  ["all", "전체"],
                  ["kr", "국내 KRX"],
                  ["global", "해외 상장"],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  className="pill-btn"
                  data-active={marketFilter === k}
                  onClick={() => setMarketFilter(k)}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="controls-row">
              <span className="control-label">구간</span>
              {(
                [
                  ["all", "전체 구간"],
                  ["mindshare-lead", "체감 선행 · 미반영"],
                  ["dual-strength", "체감 · 주가 동반 강세"],
                  ["dual-lag", "동반 조정"],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  className="pill-btn"
                  data-active={quadrantFilter === k}
                  onClick={() => setQuadrantFilter(k)}
                >
                  {lbl}
                </button>
              ))}
            </div>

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
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                aria-label="정렬 기준"
              >
                <option value="divergence">체감 괴리 큰 순</option>
                <option value="score">GenRank 점수 순</option>
                <option value="alpha">벤치마크 초과수익 순</option>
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
                <button type="button" onClick={resetFilters} className="btn-primary" style={{ width: "auto", padding: "0 20px" }}>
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
              {/* Desktop Financial Broadsheet Table */}
              <div className="ledger-wrap desktop-table">
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>상장사 · 대표 브랜드</th>
                      <th>GenRank 순위 · 출처</th>
                      <th className="right">현재가</th>
                      <th className="right">{period === "1m" ? "1개월" : period === "6m" ? "6개월" : "3개월"}</th>
                      <th className="right">지수 대비</th>
                      <th>추이</th>
                      <th>체감 구간</th>
                      <th className="right">바스켓</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((s) => {
                      const inBasket = selectedSlugs.includes(s.routeSlug);
                      const r = getRet(s);
                      const al = getAlpha(s);
                      return (
                        <tr
                          key={s.routeSlug}
                          data-selected={inBasket}
                          onMouseEnter={() => setHoveredSlug(s.routeSlug)}
                          onMouseLeave={() => setHoveredSlug(null)}
                        >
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
                                  <span className={`num ${s.rankDelta > 0 ? "pos" : "neg"}`} style={{ fontSize: 11, marginLeft: 4 }}>
                                    {s.rankDelta > 0 ? `▲${s.rankDelta}` : `▼${Math.abs(s.rankDelta)}`}
                                  </span>
                                )}
                              </span>
                              <span style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                                점수 <span className="num">{s.genrankScore}</span> ·{" "}
                                <a href={s.genrankEntityUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                                  GenRank 원문 ↗
                                </a>
                              </span>
                            </div>
                          </td>

                          <td className="right num" style={{ whiteSpace: "nowrap" }}>
                            {s.quote.ok ? formatPriceLocal(s.quote.price, s.quote.currency) : "지연"}
                          </td>

                          <td className={`right num ${r >= 0 ? "pos" : "neg"}`} style={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                            {s.quote.ok ? `${r >= 0 ? "+" : ""}${r.toFixed(1)}%` : "—"}
                          </td>

                          <td className={`right num ${al >= 0 ? "pos" : "neg"}`} style={{ fontSize: 12.5, whiteSpace: "nowrap" }}>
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
                              data-in={inBasket}
                              onClick={() => toggleSlug(s.routeSlug)}
                            >
                              {inBasket ? "담김 ✓" : "+ 담기"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile-First 375px Cards */}
              <div className="mobile-cards">
                {filtered.map((s) => {
                  const inBasket = selectedSlugs.includes(s.routeSlug);
                  const r = getRet(s);
                  const al = getAlpha(s);
                  return (
                    <article key={s.routeSlug} className="mobile-stock-card" data-selected={inBasket}>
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
                          data-in={inBasket}
                          onClick={() => toggleSlug(s.routeSlug)}
                        >
                          {inBasket ? "담김 ✓" : "+ 담기"}
                        </button>
                      </div>

                      <div className="mobile-card-metrics">
                        <div>
                          <div style={{ color: "var(--ink-muted)" }}>GenRank 점수</div>
                          <strong className="num">{s.genrankScore}</strong>
                        </div>
                        <div>
                          <div style={{ color: "var(--ink-muted)" }}>{period === "1m" ? "1개월" : period === "6m" ? "6개월" : "3개월"} 수익률</div>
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
                        <div style={{ display: "flex", gap: 10 }}>
                          <Link href={`/b/${s.routeSlug}`} className="inline-link">
                            상세 분석
                          </Link>
                          <a href={s.genrankEntityUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                            GenRank ↗
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* RIGHT STICKY RAIL: LIVE PORTFOLIO BACKTEST & IMMEDIATE NEXT ACTIONS */}
        <aside className="basket-rail" aria-label="나만의 체감주 모의 바스켓">
          <div className="eyebrow">
            PORTFOLIO BACKTEST · {selectedStocks.length}종목 균등 배분
          </div>
          <h3 className="rail-title">내 체감주 모의 바스켓</h3>
          <p className="rail-desc">
            {restoredFromSaved
              ? "지난 방문 때 저장해 둔 바스켓을 불러왔습니다. 왼쪽 표에서 종목을 자유롭게 바꾸세요."
              : "왼쪽 표에서 종목을 고르면 과거 실제 주가 기준 평가금액과 코스피 대비 차이를 즉시 계산합니다."}
          </p>

          {/* Budget Selector */}
          <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
            {[1_000_000, 5_000_000, 10_000_000].map((amt) => (
              <button
                key={amt}
                type="button"
                className="pill-btn"
                style={{ flex: 1, padding: "6px 4px", fontSize: 12.5 }}
                data-active={budget === amt}
                onClick={() => setBudget(amt)}
              >
                {amt / 10000}만 원
              </button>
            ))}
          </div>

          {/* 1-click Strategy Presets */}
          <div className="preset-row">
            <button type="button" className="preset-btn" onClick={() => applyPreset("divergence")}>
              체감 선행 Top 5
            </button>
            <button type="button" className="preset-btn" onClick={() => applyPreset("kr-rank1")}>
              국내 1위 5선
            </button>
            <button type="button" className="preset-btn" onClick={() => applyPreset("dual-strength")}>
              동반 강세 Top 5
            </button>
          </div>

          <div className="sim-summary">
            <div className="sim-row">
              <span style={{ color: "var(--ink-secondary)" }}>
                {period === "1m" ? "1개월" : period === "6m" ? "6개월" : "3개월"} 후 모의 평가액
              </span>
              <span className={`sim-big ${backtest.pnl >= 0 ? "pos" : "neg"}`}>
                {formatWon(backtest.finalValue)}
              </span>
            </div>
            <div className="sim-row">
              <span style={{ color: "var(--ink-secondary)" }}>모의 수익률 / 손익</span>
              <strong className={`num ${backtest.avgRet >= 0 ? "pos" : "neg"}`}>
                {backtest.avgRet >= 0 ? "+" : ""}
                {backtest.avgRet}% ({backtest.pnl >= 0 ? "+" : ""}
                {formatWon(backtest.pnl)})
              </strong>
            </div>
            <div className="sim-row">
              <span style={{ color: "var(--ink-secondary)" }}>같은 기간 코스피 대비</span>
              <strong className={`num ${backtest.alpha >= 0 ? "pos" : "neg"}`}>
                {backtest.alpha >= 0 ? "+" : ""}
                {backtest.alpha}%p (코스피 {backtest.benchRet >= 0 ? "+" : ""}
                {backtest.benchRet}%)
              </strong>
            </div>
          </div>

          <EquityCurveChart
            portfolioSeries={backtest.portCurve}
            benchmarkSeries={backtest.benchCurve}
            benchmarkLabel="코스피 (^KS11)"
          />

          <div className="basket-chips">
            {selectedStocks.length === 0 ? (
              <span style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
                담긴 종목이 없습니다. 표에서 &ldquo;+ 담기&rdquo;를 눌러 주세요.
              </span>
            ) : (
              selectedStocks.map((s) => (
                <span key={s.routeSlug} className="basket-chip">
                  <Link href={`/b/${s.routeSlug}`}>{s.companyKo}</Link>
                  <button
                    type="button"
                    className="chip-remove"
                    aria-label={`${s.companyKo} 제거`}
                    onClick={() => toggleSlug(s.routeSlug)}
                  >
                    ×
                  </button>
                </span>
              ))
            )}
          </div>

          <div className="action-stack">
            <Link href={basketShareUrl} className="btn-primary">
              바스켓 상세 리포트 · 공유 링크 열기 →
            </Link>
            <ActionCopyButton
              label="장 시작 전 리서치 메모 복사 (.md)"
              copiedLabel="마크다운 메모가 복사되었습니다 ✓"
              textToCopy={researchMemo}
              variant="secondary"
            />
          </div>

          <p style={{ margin: "12px 0 0", fontSize: 11.5, color: "var(--ink-muted)", lineHeight: 1.55 }}>
            바스켓은 브라우저에 자동 저장되어 다음 일요일 측정 후 다시 열면 순위·주가 변화를 이어서 확인할 수 있습니다.
          </p>
        </aside>
      </div>
    </section>
  );
}
