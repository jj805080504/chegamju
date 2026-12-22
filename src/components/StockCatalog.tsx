"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ChegamStockRow } from "@/lib/service";
import { SECTORS, type SectorId } from "@/lib/universe";
import { MiniSparkline } from "./Sparkline";
import { EmptyStateBox } from "./StatusStates";

function formatPriceLocal(price: number, currency: string): string {
  if (!price) return "—";
  if (currency === "KRW") return `${Math.round(price).toLocaleString("ko-KR")}원`;
  if (currency === "JPY") return `¥${Math.round(price).toLocaleString("ko-KR")}`;
  if (currency === "EUR") return `€${price.toFixed(2)}`;
  return `$${price.toFixed(2)}`;
}

export function StockCatalog({
  stocks,
  period,
  weekLabel,
  selectedSlugs,
  onToggle,
  forceEmpty = false,
  onClearForceEmpty,
}: {
  stocks: ChegamStockRow[];
  period: "1m" | "3m" | "6m";
  weekLabel: string;
  selectedSlugs: string[];
  onToggle: (slug: string) => void;
  forceEmpty?: boolean;
  onClearForceEmpty?: () => void;
}) {
  const [marketFilter, setMarketFilter] = useState<"all" | "kr" | "global">("all");
  const [sectorFilter, setSectorFilter] = useState<"all" | SectorId>("all");
  const [quadrantFilter, setQuadrantFilter] = useState<"all" | ChegamStockRow["quadrant"]>("all");
  const [sortBy, setSortBy] = useState<"divergence" | "score" | "return" | "alpha">("divergence");
  const [query, setQuery] = useState<string>("");

  const pLabel = period === "1m" ? "1개월" : period === "6m" ? "6개월" : "3개월";
  const getRet = (s: ChegamStockRow) =>
    period === "1m" ? s.quote.ret1m : period === "6m" ? s.quote.ret6m : s.quote.ret3m;
  const getAlpha = (s: ChegamStockRow) =>
    period === "1m" ? s.alpha1m : period === "6m" ? s.alpha6m : s.alpha3m;

  const filtered = useMemo(() => {
    if (forceEmpty) return [];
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
  }, [stocks, marketFilter, sectorFilter, quadrantFilter, query, sortBy, period, forceEmpty]);

  function resetFilters() {
    setMarketFilter("all");
    setSectorFilter("all");
    setQuadrantFilter("all");
    setQuery("");
    onClearForceEmpty?.();
  }

  return (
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
        <EmptyStateBox
          description={
            query
              ? `"${query}"와 일치하는 브랜드나 상장 모회사를 찾지 못했습니다. 검색어를 줄이거나 필터를 초기화해 보세요.`
              : "선택한 시장·업종·구간 조건에 해당하는 종목이 없습니다."
          }
          onReset={resetFilters}
          showReloadLink={forceEmpty}
        />
      ) : (
        <>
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
                              <span className={`num ${s.rankDelta > 0 ? "pos" : "neg"}`} style={{ fontSize: 11, marginLeft: 4 }}>
                                {s.rankDelta > 0 ? `▲${s.rankDelta}` : `▼${Math.abs(s.rankDelta)}`}
                              </span>
                            )}
                          </span>
                          <span style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                            점수 <span className="num">{s.genrankScore}</span> ·{" "}
                            <a href={s.genrankEntityUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                              GenRank 브랜드 ↗
                            </a>{" "}
                            ·{" "}
                            <a href={s.genrankCategoryUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                              GenRank 카테고리 ↗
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
                        <button type="button" className="basket-toggle" data-in={inReceipt} onClick={() => onToggle(s.routeSlug)}>
                          {inReceipt ? "담김 ✓" : "+ 영수증"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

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
                    <button type="button" className="basket-toggle" data-in={inReceipt} onClick={() => onToggle(s.routeSlug)}>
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
                        GenRank 브랜드 ↗
                      </a>
                      <a href={s.genrankCategoryUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                        GenRank 카테고리 ↗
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
  );
}
