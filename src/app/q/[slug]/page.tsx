import Link from "next/link";
import type { Metadata } from "next";
import { getQuestionDetail } from "@/lib/service";
import { FEATURED_QUESTIONS } from "@/lib/universe";
import { GenRankApiError } from "@/lib/genrank";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const known = FEATURED_QUESTIONS.find((q) => q.slug === slug);
  const qText = known?.text ?? slug;
  const title = `"${qText}" — 6개 AI 답변 속 상장사 수익률 비교`;
  const description = `GenRank.com 질문 '${qText}'에 대해 6개 AI 모델이 추천한 상장사들의 최근 3개월 실제 주가 수익률을 모델별로 비교합니다.`;
  const ogUrl = `/api/og?kicker=${encodeURIComponent("QUESTION × 6 AI MODELS")}&title=${encodeURIComponent(
    qText
  )}&sub=${encodeURIComponent("6개 AI가 이 질문에 꺼낸 상장 브랜드의 3개월 수익률 대결")}`;

  return {
    title,
    description,
    openGraph: { title, description, images: [{ url: ogUrl, width: 1200, height: 630 }] },
  };
}

export default async function QuestionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let detail;
  try {
    detail = await getQuestionDetail(slug);
  } catch (err) {
    const msg = err instanceof GenRankApiError ? err.message : "질문 데이터를 불러오지 못했습니다.";
    return (
      <>
        <SiteHeader weekLabel="질문 오류" activeNav="questions" />
        <main className="container" style={{ paddingTop: 28 }}>
          <div className="status-banner" data-tone="error" role="alert">
            <div>
              <strong>질문({slug})을 불러오지 못했습니다.</strong>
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

  const { run, weekLabel, question, genrankQuestionUrl, modelPortfolios, kospi, mentionedTickers } = detail;

  const rankedModels = [...modelPortfolios].sort((a, b) => (b.avg3m ?? -999) - (a.avg3m ?? -999));

  return (
    <>
      <SiteHeader weekLabel={weekLabel} activeNav="questions" />

      <main className="container">
        <nav className="breadcrumb" aria-label="경로">
          <Link href="/" className="inline-link">체감주 1면</Link>
          <span>/</span>
          <span>질문별 6개 AI 대결</span>
          <span>/</span>
          <span>{question.slug}</span>
        </nav>

        <header className="detail-header">
          <div>
            <div className="eyebrow">
              QUESTION PORTFOLIO TEST · 측정 주 {weekLabel} · 출처: GenRank.com
            </div>
            <h1 className="detail-title">&ldquo;{question.text}&rdquo;</h1>
            <p style={{ margin: 0, color: "var(--ink-secondary)", fontSize: 14.5 }}>
              이 질문에 6개 AI가 추천한 브랜드 가운데 상장 모회사 <strong className="num">{mentionedTickers.length}곳</strong>을
              추출해, 모델별 추천 상장사 바스켓의 최근 3개월 실제 수익률을 코스피(
              <span className="num">{kospi.ret3m}%</span>)와 나란히 대조했습니다.
            </p>
          </div>

          <div className="detail-actions">
            {mentionedTickers.length > 0 && (
              <Link
                href={`/basket?tickers=${encodeURIComponent(mentionedTickers.join(","))}&budget=5000000&period=3m`}
                className="btn-primary"
                style={{ width: "auto", padding: "0 16px" }}
              >
                답변 속 상장사 {mentionedTickers.length}곳 바스켓 백테스트 →
              </Link>
            )}
            <a
              href={genrankQuestionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
              style={{ width: "auto", padding: "0 16px" }}
            >
              GenRank 질문 원문 ↗
            </a>
          </div>
        </header>

        {/* MODEL-BY-MODEL 3M PORTFOLIO COMPARISON */}
        <section className="paper-panel">
          <h2 className="panel-heading">
            <span>이 질문에 답한 6개 AI별 추천 상장사 3개월 평균 수익률</span>
            <span style={{ fontSize: 12, fontWeight: 400, color: "var(--ink-muted)" }}>
              ※ 과거 주가 대조 결과이며 투자 권유가 아닙니다
            </span>
          </h2>

          <div className="ledger-wrap" style={{ border: "none" }}>
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>AI 서비스</th>
                  <th>답변 속 상장 브랜드 (3개월 수익률)</th>
                  <th className="right">1개월 평균</th>
                  <th className="right">3개월 평균</th>
                  <th className="right">코스피 대비</th>
                </tr>
              </thead>
              <tbody>
                {rankedModels.map((m) => {
                  const alpha = m.avg3m != null ? Number((m.avg3m - kospi.ret3m).toFixed(2)) : null;
                  return (
                    <tr key={m.modelId}>
                      <td>
                        <strong>{m.modelName}</strong>
                        <div style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>{m.provider}</div>
                      </td>
                      <td>
                        {m.picked.length === 0 ? (
                          <span style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>매핑된 상장사 없음</span>
                        ) : (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                            {m.picked.map((p) => (
                              <Link
                                key={p.ticker}
                                href={`/b/${p.routeSlug}`}
                                className="basket-chip"
                                style={{ border: "1px solid var(--rule)" }}
                              >
                                {p.companyKo}{" "}
                                <span className={`num ${p.ret3m >= 0 ? "pos" : "neg"}`}>
                                  {p.ret3m >= 0 ? "+" : ""}
                                  {p.ret3m}%
                                </span>
                              </Link>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className={`right num ${m.avg1m != null ? (m.avg1m >= 0 ? "pos" : "neg") : ""}`}>
                        {m.avg1m != null ? `${m.avg1m >= 0 ? "+" : ""}${m.avg1m}%` : "—"}
                      </td>
                      <td className={`right num ${m.avg3m != null ? (m.avg3m >= 0 ? "pos" : "neg") : ""}`} style={{ fontWeight: 700 }}>
                        {m.avg3m != null ? `${m.avg3m >= 0 ? "+" : ""}${m.avg3m}%` : "—"}
                      </td>
                      <td className={`right num ${alpha != null ? (alpha >= 0 ? "pos" : "neg") : ""}`}>
                        {alpha != null ? `${alpha >= 0 ? "+" : ""}${alpha}%p` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* RAW PER-MODEL EXTRACTED BRANDS & CITATIONS */}
        <section className="section" style={{ paddingTop: 8 }}>
          <div className="section-head">
            <h2 className="section-title">모델별 추천 브랜드 원문 및 인용 출처</h2>
            <a href={genrankQuestionUrl} target="_blank" rel="noopener noreferrer" className="inline-link">
              GenRank.com 전체 답변 원문 보기 ↗
            </a>
          </div>

          <div className="two-col-dir">
            {modelPortfolios.map((m) => (
              <article key={m.modelId} className="paper-panel" style={{ marginBottom: 0 }}>
                <div className="panel-heading">
                  <span>{m.modelName}</span>
                  <span className="num" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                    언급 {m.entities.length}개 · 출처 {m.citations.length}건
                  </span>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                  {m.entities.slice(0, 8).map((e) => (
                    <a
                      key={`${m.modelId}-${e.id}-${e.rank}`}
                      href={e.genrankUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pill-btn"
                      style={{ minHeight: 28, padding: "3px 8px", fontSize: 12 }}
                    >
                      #{e.rank} {e.name}
                    </a>
                  ))}
                </div>
                {m.excerpt && (
                  <p style={{ fontSize: 13, color: "var(--ink-secondary)", margin: "0 0 10px", lineHeight: 1.6 }}>
                    {m.excerpt}…
                  </p>
                )}
                {m.citations.length > 0 && (
                  <div style={{ borderTop: "1px solid var(--rule)", paddingTop: 8, fontSize: 12, color: "var(--ink-muted)" }}>
                    <strong>인용 출처:</strong>{" "}
                    {m.citations.map((c, idx) => (
                      <span key={c.url}>
                        {idx > 0 ? " · " : ""}
                        <a href={c.url} target="_blank" rel="noopener noreferrer" className="inline-link" style={{ fontSize: 12 }}>
                          {c.domain}
                        </a>
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter weekLabel={weekLabel} runId={run.id} />
    </>
  );
}
