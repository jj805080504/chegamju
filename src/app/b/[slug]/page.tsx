import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getBrandDetail } from "@/lib/service";
import { findMappingByRouteSlug } from "@/lib/universe";
import { genrankCategoryUrl, genrankQuestionUrl } from "@/lib/genrank";
import { formatPrice } from "@/lib/market";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { ActionCopyButton } from "@/components/ActionCopyButton";
import { MiniSparkline } from "@/components/Sparkline";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const mapping = findMappingByRouteSlug(slug);
  if (!mapping) return { title: "종목을 찾을 수 없습니다" };

  const title = `${mapping.companyKo} (${mapping.ticker}) — AI 체감 순위 × 실주가 대조`;
  const description = `${mapping.companyKo}(${mapping.brandRelation})의 GenRank.com 주간 추천 순위, 4주 추이, 근거 질문과 최근 주가 수익률을 대조합니다.`;
  const ogUrl = `/api/og?kicker=${encodeURIComponent(`${mapping.sectorKo} · ${mapping.ticker}`)}&title=${encodeURIComponent(
    mapping.companyKo
  )}&sub=${encodeURIComponent(mapping.brandRelation)}&statLabel=${encodeURIComponent("GenRank × 실주가")}&statValue=${encodeURIComponent(mapping.market)}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: ogUrl, width: 1200, height: 630 }],
    },
  };
}

export default async function BrandDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const detail = await getBrandDetail(slug);
  if (!detail) notFound();

  const {
    mapping,
    run,
    weekLabel,
    overview,
    quote,
    benchmark,
    benchmarkName,
    alpha1m,
    alpha3m,
    listedCoMentions,
    genrankEntityUrl,
    naverUrl,
    yahooUrl,
    dartUrl,
  } = detail;

  const topCategories = (overview.categories ?? []).slice(0, 12);
  const topQuestions = (overview.questions ?? []).slice(0, 8);
  const topSources = (overview.sources ?? []).slice(0, 8);
  const trendBlocks = (overview.trend ?? []).slice(0, 2);
  const incRate = overview.entity.score_summary?.inclusion_rate_4w;

  const memoText = [
    `# ${mapping.companyKo} (${mapping.ticker}) 체감주 리서치 메모`,
    `- 측정 주: ${weekLabel} (출처: GenRank.com ${genrankEntityUrl})`,
    `- 연결 브랜드: ${mapping.brandRelation}`,
    `- 현재가: ${quote.ok ? formatPrice(quote.price, quote.currency) : "시세 지연"} | 1개월 ${quote.ret1m >= 0 ? "+" : ""}${quote.ret1m}% | 3개월 ${quote.ret3m >= 0 ? "+" : ""}${quote.ret3m}% (${benchmarkName} 대비 ${alpha3m >= 0 ? "+" : ""}${alpha3m}%p)`,
    incRate != null ? `- 최근 4주 AI 답변 포함률: ${(incRate * 100).toFixed(1)}%` : "",
    "",
    "## 주요 GenRank 카테고리 순위",
    ...topCategories.slice(0, 5).map((c) => `- ${c.name_ko}: #${c.rank} / ${c.total} (점수 ${c.score.toFixed(1)}) — ${genrankCategoryUrl(c.key)}`),
    "",
    "## AI가 이 브랜드를 언급한 대표 질문",
    ...topQuestions.slice(0, 5).map((q) => `- "${q.text}" (평균 순위 ${q.mean_rank?.toFixed(2) ?? "—"}) — ${genrankQuestionUrl(q.slug)}`),
    "",
    "## 장 시작 전 체크",
    naverUrl ? `- [ ] 네이버 증권 실적 확인: ${naverUrl}` : `- [ ] Yahoo Finance 실적 확인: ${yahooUrl}`,
    dartUrl ? `- [ ] DART 최근 공시 확인: ${dartUrl}` : "",
    "- ※ AI 추천 순위는 실적·품질 순위가 아니며 투자 권유가 아닙니다.",
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <>
      <SiteHeader weekLabel={weekLabel} activeNav="home" />

      <main className="container">
        <nav className="breadcrumb" aria-label="경로">
          <Link href="/" className="inline-link">체감주 1면</Link>
          <span>/</span>
          <Link href={`/c/${mapping.primaryCategoryKey}`} className="inline-link">{mapping.sectorKo}</Link>
          <span>/</span>
          <span>{mapping.companyKo}</span>
        </nav>

        <header className="detail-header">
          <div>
            <div className="eyebrow">
              {mapping.sectorKo} · {mapping.market} · <span className="num">{mapping.ticker}</span> · 측정 주 {weekLabel}
            </div>
            <h1 className="detail-title">{mapping.companyKo}</h1>
            <p style={{ margin: 0, color: "var(--ink-secondary)", fontSize: 14.5 }}>
              연결 브랜드: <strong>{mapping.brandRelation}</strong> (GenRank 엔티티:{" "}
              <a href={genrankEntityUrl} target="_blank" rel="noopener noreferrer" className="inline-link">
                {overview.entity.name} 원문 ↗
              </a>
              )
            </p>
          </div>

          <div className="detail-actions">
            <Link
              href={`/basket?tickers=${encodeURIComponent(mapping.ticker)}&budget=5000000&period=3m`}
              className="btn-primary"
              style={{ width: "auto", padding: "0 16px" }}
            >
              이 종목 바스켓 백테스트 →
            </Link>
            <div style={{ width: "auto" }}>
              <ActionCopyButton label="리서치 메모 복사 (.md)" copiedLabel="복사 완료 ✓" textToCopy={memoText} />
            </div>
          </div>
        </header>

        {/* TOP FINANCIAL + GENRANK STRIP */}
        <section className="broadsheet-lead" style={{ marginTop: 0, marginBottom: 24 }}>
          <div className="lead-main">
            <div className="eyebrow">LIVE EQUITY QUOTE · YAHOO FINANCE</div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "8px 18px" }}>
              <span className="big-figure" style={{ margin: 0 }}>
                {quote.ok ? formatPrice(quote.price, quote.currency) : "시세 지연"}
              </span>
              {quote.ok && (
                <span className={`num ${quote.ret3m >= 0 ? "pos" : "neg"}`} style={{ fontSize: 20, fontWeight: 700 }}>
                  3개월 {quote.ret3m >= 0 ? "+" : ""}
                  {quote.ret3m}%
                </span>
              )}
            </div>

            {quote.ok ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 24px", marginTop: 14, fontSize: 13.5 }}>
                <span>
                  1개월{" "}
                  <strong className={`num ${quote.ret1m >= 0 ? "pos" : "neg"}`}>
                    {quote.ret1m >= 0 ? "+" : ""}
                    {quote.ret1m}%
                  </strong>{" "}
                  ({benchmarkName} 대비 <span className={`num ${alpha1m >= 0 ? "pos" : "neg"}`}>{alpha1m >= 0 ? "+" : ""}{alpha1m}%p</span>)
                </span>
                <span>
                  3개월 {benchmarkName} 대비{" "}
                  <strong className={`num ${alpha3m >= 0 ? "pos" : "neg"}`}>
                    {alpha3m >= 0 ? "+" : ""}
                    {alpha3m}%p
                  </strong>
                </span>
                <span>
                  6개월 구간 위치 <strong className="num">{quote.pos6m}%</strong> (저 {formatPrice(quote.low6m, quote.currency)} ~ 고{" "}
                  {formatPrice(quote.high6m, quote.currency)})
                </span>
              </div>
            ) : (
              <p className="lead-caption" style={{ marginTop: 8 }}>
                외부 시세 서버 응답이 일시적으로 지연되었습니다. 아래 외부 증권 링크에서 최신 시세를 바로 확인하세요.
              </p>
            )}

            <div style={{ marginTop: 16 }}>
              <MiniSparkline series={quote.series} positive={quote.ret3m >= 0} width={440} height={64} />
            </div>
          </div>

          <div className="lead-side">
            <div className="lead-side-block">
              <div className="eyebrow">GENRANK.COM 주간 측정 요약 ({weekLabel})</div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 4 }}>
                <span style={{ fontSize: 14 }}>등재 카테고리 수</span>
                <strong className="num" style={{ fontSize: 22 }}>{overview.categories?.length ?? 0}개</strong>
              </div>
              {incRate != null && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 6 }}>
                  <span style={{ fontSize: 14 }}>최근 4주 답변 포함률</span>
                  <strong className="num pos" style={{ fontSize: 20 }}>{(incRate * 100).toFixed(1)}%</strong>
                </div>
              )}
              <div style={{ marginTop: 10, fontSize: 12.5, color: "var(--ink-muted)" }}>
                출처:{" "}
                <a href={genrankEntityUrl} target="_blank" rel="noopener noreferrer" className="inline-link">
                  genrank.com/ko-kr/e/{overview.entity.slug} ↗
                </a>
              </div>
            </div>

            <div className="lead-side-block">
              <div className="eyebrow">다음 행동 · 실적 및 공시 교차 검증</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                {naverUrl && (
                  <a href={naverUrl} target="_blank" rel="noopener noreferrer" className="pill-btn">
                    네이버 증권 시세·재무 ↗
                  </a>
                )}
                {dartUrl && (
                  <a href={dartUrl} target="_blank" rel="noopener noreferrer" className="pill-btn">
                    DART 전자공시 ↗
                  </a>
                )}
                <a href={yahooUrl} target="_blank" rel="noopener noreferrer" className="pill-btn">
                  Yahoo Finance ↗
                </a>
                <a href={genrankEntityUrl} target="_blank" rel="noopener noreferrer" className="pill-btn">
                  GenRank 원문 ↗
                </a>
              </div>
            </div>
          </div>
        </section>

        <div className="detail-grid">
          {/* LEFT: CATEGORIES & QUESTIONS */}
          <div>
            <section className="paper-panel">
              <h2 className="panel-heading">
                <span>AI 추천 등재 카테고리 ({topCategories.length})</span>
                <span style={{ fontSize: 12, fontWeight: 400, color: "var(--ink-muted)" }}>{weekLabel}</span>
              </h2>
              <div className="ledger-wrap" style={{ border: "none" }}>
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>카테고리</th>
                      <th className="right">순위 / 전체</th>
                      <th className="right">점수</th>
                      <th className="right">원문</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topCategories.map((c) => (
                      <tr key={c.key}>
                        <td>
                          <Link href={`/c/${c.key}`} className="dir-main-link">
                            {c.name_ko || c.name_en}
                          </Link>
                        </td>
                        <td className="right num">
                          <strong>#{c.rank}</strong> / {c.total}
                        </td>
                        <td className="right num">{c.score.toFixed(1)}</td>
                        <td className="right">
                          <a href={genrankCategoryUrl(c.key)} target="_blank" rel="noopener noreferrer" className="ext-link">
                            GenRank ↗
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="paper-panel">
              <h2 className="panel-heading">
                <span>AI가 이 브랜드를 추천한 대표 질문 ({topQuestions.length})</span>
                <span style={{ fontSize: 12, fontWeight: 400, color: "var(--ink-muted)" }}>클릭 시 6개 AI 답변 대조</span>
              </h2>
              {topQuestions.length === 0 ? (
                <p style={{ color: "var(--ink-muted)", fontSize: 13.5 }}>최근 4주 집계 질문 데이터가 없습니다.</p>
              ) : (
                <ul className="dir-list">
                  {topQuestions.map((q) => (
                    <li key={q.slug} className="dir-item">
                      <div>
                        <Link href={`/q/${q.slug}`} className="dir-main-link">
                          &ldquo;{q.text}&rdquo;
                        </Link>
                        <div style={{ fontSize: 12, color: "var(--ink-muted)", marginTop: 2 }}>
                          평균 순위 <strong className="num">{q.mean_rank?.toFixed(2) ?? "—"}</strong>
                          {q.inclusion_rate_4w != null && (
                            <> · 4주 포함률 <strong className="num">{(q.inclusion_rate_4w * 100).toFixed(0)}%</strong></>
                          )}
                        </div>
                      </div>
                      <a href={genrankQuestionUrl(q.slug)} target="_blank" rel="noopener noreferrer" className="ext-link">
                        원문 ↗
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* RIGHT: 4-WEEK TREND, CO-MENTIONED RIVALS & CITED SOURCES */}
          <div>
            {trendBlocks.length > 0 && (
              <section className="paper-panel">
                <h2 className="panel-heading">
                  <span>4주 GenRank 순위 추이</span>
                  <span style={{ fontSize: 12, fontWeight: 400, color: "var(--ink-muted)" }}>출처: GenRank.com</span>
                </h2>
                {trendBlocks.map((tb) => (
                  <div key={tb.category.key} style={{ marginBottom: 14 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                      <Link href={`/c/${tb.category.key}`} className="inline-link">
                        {tb.category.name_ko}
                      </Link>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(4, tb.points.length || 1)}, 1fr)`, gap: 6 }}>
                      {tb.points.slice(-4).map((pt) => (
                        <div
                          key={pt.week_start}
                          style={{
                            padding: "8px 6px",
                            background: "var(--paper)",
                            border: "1px solid var(--rule)",
                            textAlign: "center",
                          }}
                        >
                          <div className="num" style={{ fontSize: 11, color: "var(--ink-muted)" }}>
                            {pt.week_start.slice(5)}
                          </div>
                          <div className="num" style={{ fontSize: 15, fontWeight: 700 }}>
                            {pt.rank != null ? `#${pt.rank}` : "—"}
                          </div>
                          <div className="num" style={{ fontSize: 11, color: "var(--ink-secondary)" }}>
                            {pt.total != null ? `/ ${pt.total}곳` : pt.score != null ? pt.score.toFixed(1) : "—"}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </section>
            )}

            <section className="paper-panel">
              <h2 className="panel-heading">
                <span>AI 답변에 함께 등장한 경쟁 브랜드</span>
                <span style={{ fontSize: 12, fontWeight: 400, color: "var(--ink-muted)" }}>상장사 실주가 병기</span>
              </h2>
              <ul className="dir-list">
                {listedCoMentions.map((cm) => (
                  <li key={cm.id} className="dir-item">
                    <div>
                      {cm.listed ? (
                        <Link href={`/b/${cm.listed.routeSlug}`} className="dir-main-link">
                          {cm.name} ({cm.listed.companyKo})
                        </Link>
                      ) : (
                        <a href={cm.genrankUrl} target="_blank" rel="noopener noreferrer" className="dir-main-link">
                          {cm.name}
                        </a>
                      )}
                      <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                        동시 언급 {cm.answers}회 · {cm.questions}개 질문
                      </div>
                    </div>
                    <div className="num" style={{ fontSize: 13, fontWeight: 700 }}>
                      {cm.quote?.ok ? (
                        <span className={cm.quote.ret3m >= 0 ? "pos" : "neg"}>
                          3M {cm.quote.ret3m >= 0 ? "+" : ""}
                          {cm.quote.ret3m}%
                        </span>
                      ) : (
                        <a href={cm.genrankUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                          GenRank ↗
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="paper-panel">
              <h2 className="panel-heading">
                <span>AI 답변이 인용한 출처 도메인</span>
                <span style={{ fontSize: 12, fontWeight: 400, color: "var(--ink-muted)" }}>{weekLabel}</span>
              </h2>
              {topSources.length === 0 ? (
                <p style={{ fontSize: 13, color: "var(--ink-muted)" }}>인용 출처 데이터가 없습니다.</p>
              ) : (
                <ul className="dir-list">
                  {topSources.map((src) => (
                    <li key={src.domain} className="dir-item">
                      <span className="num" style={{ fontSize: 13, fontWeight: 600 }}>{src.domain}</span>
                      <span className="num" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                        답변 {src.answers}건 · 질문 {src.questions}개
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </main>

      <SiteFooter weekLabel={weekLabel} runId={run.id} />
    </>
  );
}
