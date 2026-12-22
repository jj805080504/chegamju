import Link from "next/link";
import type { Metadata } from "next";
import { getCategoryDetail } from "@/lib/service";
import { FEATURED_CATEGORIES } from "@/lib/universe";
import { formatPrice } from "@/lib/market";
import { GenRankApiError } from "@/lib/genrank";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ key: string }>;
}): Promise<Metadata> {
  const { key } = await params;
  const known = FEATURED_CATEGORIES.find((c) => c.key === key);
  const label = known?.labelKo ?? key;
  const title = `${label} — 카테고리별 AI 체감 순위 × 상장사 주가`;
  const description = `GenRank.com '${label}' 카테고리의 주간 브랜드 순위 변동과 상장 모회사의 3개월 실제 주가를 대조합니다.`;
  const ogUrl = `/api/og?kicker=${encodeURIComponent("CATEGORY LEDGER · GENRANK.COM")}&title=${encodeURIComponent(
    label
  )}&sub=${encodeURIComponent("카테고리 내 AI 추천 순위와 상장 모회사 주가 대조")}`;

  return {
    title,
    description,
    openGraph: { title, description, images: [{ url: ogUrl, width: 1200, height: 630 }] },
  };
}

export default async function CategoryDetailPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  let detail;
  try {
    detail = await getCategoryDetail(key);
  } catch (err) {
    const msg = err instanceof GenRankApiError ? err.message : "카테고리 데이터를 불러오지 못했습니다.";
    return (
      <>
        <SiteHeader weekLabel="카테고리 오류" activeNav="categories" />
        <main className="container" style={{ paddingTop: 28 }}>
          <div className="status-banner" data-tone="error" role="alert">
            <div>
              <strong>카테고리({key})를 불러오지 못했습니다.</strong>
              <p style={{ margin: "4px 0 0", color: "var(--ink-secondary)" }}>{msg}</p>
            </div>
            <Link href="/" className="btn-primary" style={{ width: "auto", padding: "0 18px" }}>
              1면으로 돌아가기
            </Link>
          </div>
        </main>
        <SiteFooter weekLabel="오류" />
      </>
    );
  }

  const { run, weekLabel, previousWeek, category, totalBrands, rows, listedCount, avg3m, kospi, questions, genrankCategoryUrl } =
    detail;

  const basketTickers = Array.from(
    new Set(rows.filter((r) => r.listed && r.quote?.ok).map((r) => r.listed!.ticker))
  ).slice(0, 8);

  return (
    <>
      <SiteHeader weekLabel={weekLabel} activeNav="categories" />

      <main className="container">
        <nav className="breadcrumb" aria-label="경로">
          <Link href="/" className="inline-link">체감주 1면</Link>
          <span>/</span>
          <span>카테고리</span>
          <span>/</span>
          <span>{category.name_ko || category.name_en}</span>
        </nav>

        <header className="detail-header">
          <div>
            <div className="eyebrow">
              CATEGORY · 측정 주 {weekLabel} {previousWeek ? `· 직전 주 ${previousWeek} 대비` : ""}
            </div>
            <h1 className="detail-title">{category.name_ko || category.name_en}</h1>
            <p style={{ margin: 0, color: "var(--ink-secondary)", fontSize: 14.5 }}>
              총 <strong className="num">{totalBrands}</strong>개 브랜드 중 상위 30위 내 상장 모회사 매핑{" "}
              <strong className="num">{listedCount}곳</strong>
              {avg3m != null && (
                <>
                  {" "}· 상장사 3개월 평균{" "}
                  <strong className={`num ${avg3m >= 0 ? "pos" : "neg"}`}>
                    {avg3m >= 0 ? "+" : ""}
                    {avg3m}%
                  </strong>{" "}
                  (코스피 <span className="num">{kospi.ret3m}%</span>)
                </>
              )}
            </p>
          </div>

          <div className="detail-actions">
            {basketTickers.length > 0 && (
              <Link
                href={`/basket?tickers=${encodeURIComponent(basketTickers.join(","))}&budget=5000000&period=3m`}
                className="btn-primary"
                style={{ width: "auto", padding: "0 16px" }}
              >
                이 카테고리 상장사 {basketTickers.length}종목 백테스트 →
              </Link>
            )}
            <a href={genrankCategoryUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary" style={{ width: "auto", padding: "0 16px" }}>
              GenRank 카테고리 원문 ↗
            </a>
          </div>
        </header>

        <div className="detail-grid">
          <section className="paper-panel" style={{ padding: 0, overflow: "hidden" }}>
            <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--rule)" }}>
              <strong style={{ fontFamily: "var(--font-serif)", fontSize: 18 }}>
                주간 순위 변동 × 상장 모회사 실주가
              </strong>
              <span style={{ float: "right", fontSize: 12, color: "var(--ink-muted)" }}>출처: GenRank.com ({weekLabel})</span>
            </div>
            <div className="ledger-wrap" style={{ border: "none" }}>
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>순위 (전주 대비)</th>
                    <th>브랜드 · 상장 모회사</th>
                    <th className="right">GenRank 점수</th>
                    <th className="right">현재가</th>
                    <th className="right">3개월 수익률</th>
                    <th className="right">원문</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td className="num" style={{ whiteSpace: "nowrap" }}>
                        <strong>#{r.rank}</strong>{" "}
                        {r.rankDelta != null ? (
                          r.rankDelta === 0 ? (
                            <span style={{ fontSize: 11, color: "var(--ink-muted)" }}>—</span>
                          ) : (
                            <span className={r.rankDelta > 0 ? "pos" : "neg"} style={{ fontSize: 11, fontWeight: 700 }}>
                              {r.rankDelta > 0 ? `▲${r.rankDelta}` : `▼${Math.abs(r.rankDelta)}`}
                            </span>
                          )
                        ) : (
                          <span style={{ fontSize: 11, color: "var(--ochre)" }}>NEW</span>
                        )}
                      </td>
                      <td>
                        <div className="stock-primary">
                          {r.listed ? (
                            <Link href={`/b/${r.listed.routeSlug}`} className="stock-name">
                              {r.name} → {r.listed.companyKo} ({r.listed.ticker})
                            </Link>
                          ) : (
                            <span style={{ fontWeight: 600 }}>{r.name}</span>
                          )}
                          {!r.listed && (
                            <span style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>비상장 또는 해외 비상장 브랜드</span>
                          )}
                        </div>
                      </td>
                      <td className="right num">{r.score.toFixed(1)}</td>
                      <td className="right num">
                        {r.quote?.ok ? formatPrice(r.quote.price, r.quote.currency) : "—"}
                      </td>
                      <td className={`right num ${r.quote?.ok ? (r.quote.ret3m >= 0 ? "pos" : "neg") : ""}`} style={{ fontWeight: 700 }}>
                        {r.quote?.ok ? `${r.quote.ret3m >= 0 ? "+" : ""}${r.quote.ret3m}%` : "—"}
                      </td>
                      <td className="right">
                        <a href={r.genrankUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                          GenRank ↗
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <aside>
            <section className="paper-panel">
              <h2 className="panel-heading">
                <span>이 카테고리의 실제 질문 ({questions.length})</span>
              </h2>
              <p style={{ fontSize: 13, color: "var(--ink-secondary)", marginTop: 0 }}>
                질문을 클릭하면 AI 6곳의 답변에 등장한 상장 브랜드들의 3개월 수익률을 모델별로 비교합니다.
              </p>
              {questions.length === 0 ? (
                <p style={{ fontSize: 13, color: "var(--ink-muted)" }}>등록된 질문이 없습니다.</p>
              ) : (
                <ul className="dir-list">
                  {questions.map((q) => (
                    <li key={q.slug} className="dir-item">
                      <Link href={`/q/${q.slug}`} className="dir-main-link">
                        &ldquo;{q.text}&rdquo;
                      </Link>
                      <a href={q.genrankUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                        원문 ↗
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </main>

      <SiteFooter weekLabel={weekLabel} runId={run.id} />
    </>
  );
}
