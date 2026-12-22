import Link from "next/link";
import type { Metadata } from "next";
import { getHomeSnapshot } from "@/lib/service";
import { genrankCategoryUrl, genrankQuestionUrl, GenRankApiError } from "@/lib/genrank";
import { buildHomeMetadata, SITE_URL } from "@/lib/seo";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { ReceiptStudio } from "@/components/ReceiptStudio";

// Pure Edge ISR (15-min revalidation) on top of run_id weekly cache:
// delivers full populated HTML in <100ms with ZERO cold-start loading state!
export const revalidate = 900;

export async function generateMetadata(): Promise<Metadata> {
  const snapshot = await getHomeSnapshot().catch(() => null);
  return buildHomeMetadata(
    snapshot
      ? {
          weekLabel: snapshot.weekLabel,
          krAlpha3m: snapshot.discovery.krAlpha3m,
          krCount: snapshot.discovery.krCount,
          topDivergenceName: snapshot.discovery.topDivergence?.companyKo,
        }
      : undefined
  );
}

export default async function HomePage() {
  let snapshot;
  try {
    snapshot = await getHomeSnapshot();
  } catch (err) {
    const msg =
      err instanceof GenRankApiError
        ? err.message
        : "데이터 서버와 통신하는 중 예상치 못한 오류가 발생했습니다.";
    return (
      <>
        <SiteHeader weekLabel="연결 오류" activeNav="home" />
        <main className="container" style={{ paddingTop: 28, paddingBottom: 48 }}>
          <div className="status-banner" data-tone="error" role="alert">
            <div>
              <strong>실시간 데이터를 불러오지 못했습니다.</strong>
              <p style={{ margin: "4px 0 0", color: "var(--ink-secondary)" }}>{msg}</p>
            </div>
            <Link href="/" className="btn-primary" style={{ width: "auto", padding: "0 18px" }}>
              다시 시도
            </Link>
          </div>
        </main>
        <SiteFooter weekLabel="연결 오류" />
      </>
    );
  }

  const { discovery, weekLabel, run, stocks, kospi, degradedQuotes, featuredCategories, featuredQuestions } = snapshot;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "체감주 영수증 (CHEGAMJU)",
    url: SITE_URL,
    applicationCategory: "FinanceApplication",
    inLanguage: "ko-KR",
    description:
      "지금 쓰는 소비재 브랜드를 고르면 GenRank.com 한국어 추천 순위와 상장 모회사 실제 주가로 내 체감주 모의 체결 영수증을 발급하는 웹 서비스",
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader weekLabel={weekLabel} activeNav="home" />

      <main className="container">
        {/* RAZOR-SHARP 1-LINE HERO — INTERACTIVE RECEIPT STUDIO STARTS IMMEDIATELY ABOVE FOLD */}
        <section className="editorial-hero">
          <h1 className="hero-headline">
            내 일상 소비 영수증을 AI 추천 주식으로 바꿨다면?
          </h1>
          <p className="hero-deck">
            지금 쓰는 브랜드를 고르면{" "}
            <a
              href="https://www.genrank.com/ko-kr"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-link"
            >
              GenRank.com
            </a>{" "}
            한국어 추천 순위({weekLabel})와 상장 모회사 실주가로 모의 체결 영수증을 즉시 인쇄합니다.
          </p>
          <div className="hero-ticker-bar">
            <span>※ AI 추천 순위는 실적·품질 순위가 아니며 투자 권유가 아닌 과거 주가 대조 도구입니다.</span>
            <span className="num">
              코스피 3개월{" "}
              <strong className={discovery.kospi3m >= 0 ? "pos" : "neg"}>
                {discovery.kospi3m >= 0 ? "+" : ""}
                {discovery.kospi3m}%
              </strong>{" "}
              · 나스닥 3개월{" "}
              <strong className={discovery.nasdaq3m >= 0 ? "pos" : "neg"}>
                {discovery.nasdaq3m >= 0 ? "+" : ""}
                {discovery.nasdaq3m}%
              </strong>
            </span>
          </div>
        </section>

        {degradedQuotes > 0 && (
          <div className="status-banner" data-tone="slow" role="status">
            <span>
              일부 종목({degradedQuotes}건)의 외부 시세 응답이 지연되었습니다. 나머지{" "}
              {stocks.length - degradedQuotes}개 종목과 GenRank 추천 순위는 정상 표시됩니다.
            </span>
          </div>
        )}

        {stocks.length === 0 ? (
          <div className="empty-box" role="status">
            <h2 className="empty-title">표시할 주간 상장 브랜드 데이터가 비어 있습니다</h2>
            <p className="empty-desc">
              이번 주 GenRank 측정 데이터를 불러오는 중이거나 조건에 맞는 종목이 없습니다.
            </p>
            <Link href="/methodology" className="btn-primary" style={{ width: "auto", padding: "0 18px" }}>
              주간 캐시 및 연결 상태 확인
            </Link>
          </div>
        ) : (
          <ReceiptStudio
            stocks={stocks}
            kospi={kospi}
            discovery={discovery}
            weekLabel={weekLabel}
            runId={run.id}
          />
        )}

        {/* DEDICATED CATEGORY & QUESTION SEO DIRECTORIES WITH EXPLICIT GENRANK SOURCE LINKS */}
        <section className="section" id="directory">
          <div className="section-head">
            <h2 className="section-title">카테고리 · 질문별 개별 대조 페이지</h2>
            <span className="section-sub">
              측정 주 {weekLabel} · 항목마다 개별 SEO 페이지와 GenRank.com 원문 링크를 제공합니다
            </span>
          </div>

          <div className="two-col-dir">
            <div className="dir-box">
              <div className="eyebrow">CATEGORIES · 카테고리별 체감주 ({featuredCategories.length})</div>
              <ul className="dir-list">
                {featuredCategories.map((c) => (
                  <li key={c.key} className="dir-item">
                    <div>
                      <Link href={`/c/${c.key}`} className="dir-main-link">
                        {c.labelKo}
                      </Link>{" "}
                      <span style={{ fontSize: 12, color: "var(--ink-muted)" }}>· {c.sectorKo}</span>
                    </div>
                    <a
                      href={genrankCategoryUrl(c.key)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ext-link"
                    >
                      GenRank 카테고리 ↗
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="dir-box" id="questions">
              <div className="eyebrow">QUESTIONS · 실제 질문별 6개 AI 수익률 대결 ({featuredQuestions.length})</div>
              <ul className="dir-list">
                {featuredQuestions.map((q) => (
                  <li key={q.slug} className="dir-item">
                    <div>
                      <Link href={`/q/${q.slug}`} className="dir-main-link">
                        &ldquo;{q.text}&rdquo;
                      </Link>
                      <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>{q.categoryKo}</div>
                    </div>
                    <a
                      href={genrankQuestionUrl(q.slug)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ext-link"
                    >
                      GenRank 질문 ↗
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter weekLabel={weekLabel} runId={run.id} />
    </>
  );
}
