import Link from "next/link";
import type { Metadata } from "next";
import { getHomeSnapshot } from "@/lib/service";
import {
  formatNextRunCountdown,
  genrankCategoryUrl,
  genrankQuestionUrl,
  GenRankApiError,
} from "@/lib/genrank";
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
              <strong>GenRank.com API 또는 시세 서버 응답을 불러오지 못했습니다.</strong>
              <p style={{ margin: "4px 0 0", color: "var(--ink-secondary)" }}>
                {msg} (일시적 한도 초과 HTTP 429 또는 네트워크 지연일 수 있습니다.)
              </p>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <Link href="/" className="btn-primary" style={{ width: "auto", padding: "0 18px" }}>
                다시 시도
              </Link>
              <Link href="/methodology" className="btn-secondary" style={{ width: "auto", padding: "0 16px" }}>
                주간 캐시 상태
              </Link>
            </div>
          </div>
        </main>
        <SiteFooter weekLabel="연결 오류" />
      </>
    );
  }

  const { discovery, weekLabel, run, stocks, kospi, degradedQuotes, featuredCategories, featuredQuestions } = snapshot;
  const nextRunLabel = formatNextRunCountdown(run.week_start);
  const negRatioPct = Math.round((discovery.rank1NegativeCount / Math.max(1, discovery.rank1TotalCount)) * 100);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "체감주 영수증 (CHEGAMJU)",
    url: SITE_URL,
    applicationCategory: "FinanceApplication",
    inLanguage: "ko-KR",
    description:
      "생활 속 소비재·플랫폼 종목에 직접 투자하는 2030 직장인 개인 투자자가 일요일 밤~월요일 장 시작 전, GenRank.com 한국어 추천 순위와 상장 모회사 실제 주가로 내 체감주 모의 체결 영수증을 발급하는 웹 서비스",
  };

  // Server-rendered live findings with direct clickable GenRank brand, category, and question links
  const findingsSection = (
    <section className="section" aria-label="이번 주 실데이터 역전 발견">
      <div className="section-head">
        <h2 className="section-title">
          역전 발견: AI가 1~2위로 부른 상장사 {negRatioPct}%는 주가가 오히려 떨어졌습니다
        </h2>
        <span className="section-sub">
          측정 주 <strong className="num">{weekLabel}</strong> · 출처{" "}
          <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer" className="inline-link">
            GenRank.com ↗
          </a>{" "}
          × Yahoo Finance 실주가 전수 대조
        </span>
      </div>

      <div className="findings-strip">
        <article className="finding-col">
          <div>
            <div className="eyebrow">발견 01 · AI 1~2위 추천 ≠ 주가 상승 역전</div>
            <div className="finding-fig ochre">
              {discovery.rank1TotalCount}곳 중 {discovery.rank1NegativeCount}곳({negRatioPct}%) 하락
            </div>
            <p className="finding-copy">
              사람들이 AI에게 물었을 때 1~2위로 추천받는 소비재 브랜드의 상장 모회사 10곳 중 약{" "}
              <strong className="num">{Math.round(negRatioPct / 10)}곳</strong>은 최근 3개월 주가가 마이너스입니다.
              {discovery.topDivergence && (
                <>
                  {" "}
                  가장 큰 체감-주가 괴리는 <strong>{discovery.topDivergence.companyKo}</strong>(
                  {discovery.topDivergence.primaryCategoryKo} #{discovery.topDivergence.categoryRank}, 3개월{" "}
                  <span className="num neg">{discovery.topDivergence.quote.ret3m}%</span>)입니다.
                </>
              )}
            </p>
          </div>
          {discovery.topDivergence && (
            <div className="finding-links">
              <Link href={`/b/${discovery.topDivergence.routeSlug}`} className="inline-link">
                {discovery.topDivergence.companyKo} 상세 분석 →
              </Link>
              <a href={discovery.topDivergence.genrankEntityUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                GenRank 브랜드 원문 ↗
              </a>
              <a href={discovery.topDivergence.genrankCategoryUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                GenRank 카테고리 원문 ↗
              </a>
            </div>
          )}
        </article>

        <article className="finding-col">
          <div>
            <div className="eyebrow">발견 02 · 하락장 방어력 격차 (국내 체감주 vs 코스피)</div>
            <div className={`finding-fig ${discovery.krAlpha3m >= 0 ? "pos" : "neg"}`}>
              코스피 대비 {discovery.krAlpha3m >= 0 ? "+" : ""}
              {discovery.krAlpha3m}%p 방어
            </div>
            <p className="finding-copy">
              코스피가 최근 3개월 <span className="num neg">{discovery.kospi3m}%</span> 급락하는 동안, GenRank 상위
              국내 상장사 <strong className="num">{discovery.krCount}곳</strong> 평균은{" "}
              <strong className={`num ${discovery.krTopAvg3m >= 0 ? "pos" : "neg"}`}>
                {discovery.krTopAvg3m >= 0 ? "+" : ""}
                {discovery.krTopAvg3m}%
              </strong>
              로 <strong className="num">{discovery.krOutperformCount}곳</strong>이 지수를 웃돌았습니다. 같은 기간
              해외 상장 소비재 {discovery.globalCount}곳 평균은{" "}
              <strong className={`num ${discovery.globalAvg3m >= 0 ? "pos" : "neg"}`}>
                {discovery.globalAvg3m >= 0 ? "+" : ""}
                {discovery.globalAvg3m}%
              </strong>
              입니다.
            </p>
          </div>
          <div className="finding-links">
            <Link href="/c/products-home" className="inline-link">
              국내 대표 가전 카테고리 →
            </Link>
            <a href={genrankCategoryUrl("products-home")} target="_blank" rel="noopener noreferrer" className="ext-link">
              GenRank 카테고리 원문 ↗
            </a>
          </div>
        </article>

        <article className="finding-col">
          <div>
            <div className="eyebrow">발견 03 · 같은 소비 질문, AI마다 추천 주가 격차</div>
            {discovery.questionSpread ? (
              <>
                <div className="finding-fig pos">
                  6개 AI 간 최대 {discovery.questionSpread.spreadPct}%p 격차
                </div>
                <p className="finding-copy">
                  &ldquo;{discovery.questionSpread.text}&rdquo; 질문에 답한 {discovery.questionSpread.modelCount}개 AI
                  추천 상장사의 3개월 수익률이 <strong>{discovery.questionSpread.bestModel}</strong>(
                  <span className={`num ${discovery.questionSpread.bestRet3m >= 0 ? "pos" : "neg"}`}>
                    {discovery.questionSpread.bestRet3m >= 0 ? "+" : ""}
                    {discovery.questionSpread.bestRet3m}%
                  </span>
                  )와 <strong>{discovery.questionSpread.worstModel}</strong>(
                  <span className={`num ${discovery.questionSpread.worstRet3m >= 0 ? "pos" : "neg"}`}>
                    {discovery.questionSpread.worstRet3m >= 0 ? "+" : ""}
                    {discovery.questionSpread.worstRet3m}%
                  </span>
                  ) 사이에서 뚜렷하게 갈렸습니다.
                </p>
              </>
            ) : (
              <p className="finding-copy">질문별 6개 AI 추천 상장사의 실제 3개월 수익률 격차를 대조합니다.</p>
            )}
          </div>
          {discovery.questionSpread && (
            <div className="finding-links">
              <Link href={`/q/${discovery.questionSpread.slug}`} className="inline-link">
                6개 AI 수익률 대결 보기 →
              </Link>
              <a href={discovery.questionSpread.genrankQuestionUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                GenRank 질문 원문 ↗
              </a>
            </div>
          )}
        </article>
      </div>
    </section>
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SiteHeader weekLabel={weekLabel} nextRunLabel={nextRunLabel} activeNav="home" />

      <main className="container">
        <section className="editorial-hero">
          <h1 className="hero-headline">
            내 일상 소비 영수증을 AI 추천 주식으로 바꿨다면?
          </h1>
          <p className="hero-deck">
            생활 속 소비재 종목에 직접 투자하는 <strong>2030 직장인 개인 투자자</strong>가 일요일 밤~월요일 장 시작
            전에 여는 도구입니다. 지금 쓰는 브랜드를 고르면{" "}
            <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer" className="inline-link">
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
              <strong>응답 지연 안내:</strong> 일부 종목({degradedQuotes}건)의 외부 시세 응답이 지연되어 주간 캐시
              기준 나머지 {stocks.length - degradedQuotes}개 종목과 GenRank 추천 순위를 우선 표시합니다.
            </span>
          </div>
        )}

        {stocks.length === 0 ? (
          <div className="empty-box" role="status">
            <h2 className="empty-title">조건에 맞는 상장 브랜드 데이터가 비어 있습니다</h2>
            <p className="empty-desc">
              이번 주 GenRank 주간 측정 데이터를 불러오는 중이거나 표시할 종목이 없습니다.
            </p>
            <Link href="/methodology" className="btn-primary" style={{ width: "auto", padding: "0 18px" }}>
              주간 캐시 및 연결 상태 확인
            </Link>
          </div>
        ) : (
          <ReceiptStudio
            stocks={stocks}
            kospi={kospi}
            weekLabel={weekLabel}
            nextRunLabel={nextRunLabel}
            runId={run.id}
            findingsSlot={findingsSection}
          />
        )}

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
                    <a href={genrankCategoryUrl(c.key)} target="_blank" rel="noopener noreferrer" className="ext-link">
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
                    <a href={genrankQuestionUrl(q.slug)} target="_blank" rel="noopener noreferrer" className="ext-link">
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
