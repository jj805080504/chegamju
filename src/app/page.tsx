import Link from "next/link";
import { getHomeSnapshot } from "@/lib/service";
import { genrankCategoryUrl, genrankQuestionUrl, GenRankApiError } from "@/lib/genrank";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { HomeWorkspace } from "@/components/HomeWorkspace";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>;
}) {
  const params = await searchParams;
  const diagnosticState = params?.state;

  // Explicit error diagnostic OR live upstream failure handling
  if (diagnosticState === "error") {
    return (
      <>
        <SiteHeader weekLabel="연결 확인 중" activeNav="home" />
        <main className="container" style={{ paddingTop: 28, paddingBottom: 48 }}>
          <div className="status-banner" data-tone="error" role="alert">
            <div>
              <strong>GenRank.com API 또는 시세 서버 응답을 불러오지 못했습니다.</strong>
              <p style={{ margin: "4px 0 0", color: "var(--ink-secondary)" }}>
                일시적인 한도 초과(HTTP 429) 또는 네트워크 지연일 수 있습니다. 잠시 후 다시 시도하거나 산출 기준 페이지에서
                캐시 상태를 확인해 주세요.
              </p>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <Link href="/" className="btn-primary" style={{ width: "auto", padding: "0 18px" }}>
                다시 불러오기
              </Link>
              <Link href="/methodology" className="btn-secondary" style={{ width: "auto", padding: "0 16px" }}>
                상태 확인
              </Link>
            </div>
          </div>
        </main>
        <SiteFooter weekLabel="복구 대기" />
      </>
    );
  }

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

  const { discovery, weekLabel, run, stocks, kospi, nasdaq, degradedQuotes, featuredCategories, featuredQuestions } =
    snapshot;

  return (
    <>
      <SiteHeader weekLabel={weekLabel} activeNav="home" />

      <main className="container">
        {/* 1-LINE CLEAR HERO */}
        <section className="editorial-hero">
          <div className="hero-kicker">
            WEEKLY MINDSHARE × EQUITY LEDGER · {run.questions_total.toLocaleString("ko-KR")}개 질문 기준
          </div>
          <h1 className="hero-headline">
            AI가 먼저 부른 소비재 브랜드, 주가는 이미 올랐을까?
          </h1>
          <p className="hero-deck">
            월요일 장이 열리기 전, 생활 속에서 익숙한 소비재·플랫폼 종목을 고르기 전에 확인하는 대조표입니다.
            매주 일요일 갱신되는{" "}
            <a
              href="https://www.genrank.com/ko-kr"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-link"
            >
              GenRank.com
            </a>{" "}
            한국어 6개 모델 추천 순위와 상장 모회사의 최근 1·3·6개월 실제 주가를 나란히 놓고 내 투자금으로 바로
            검증합니다.
          </p>
          <div className="hero-strip">
            <span className="disclaimer-inline">
              ※ AI 추천 순위는 기업의 품질·실적 순위가 아니며, 본 화면은 투자 권유가 아닌 과거 주가·언급 대조 기록입니다.
            </span>
            <span className="num" style={{ fontSize: 12.5 }}>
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
              일부 종목({degradedQuotes}건)의 외부 시세 응답이 지연되어 시세 칸이 비어 표시되었습니다. 나머지{" "}
              {stocks.length - degradedQuotes}개 종목과 GenRank 추천 순위는 정상 표시됩니다.
            </span>
          </div>
        )}

        {/* BROADSHEET NON-OBVIOUS LIVE DISCOVERY */}
        <section className="broadsheet-lead" aria-label="이번 주 데이터 핵심 발견">
          <div className="lead-main">
            <div className="eyebrow">THIS WEEK&apos;S LIVE FINDING · 국내 상장사 {discovery.krCount}곳 전수 대조</div>
            <div className={`big-figure ${discovery.krAlpha3m >= 0 ? "pos" : "neg"}`}>
              코스피 대비 {discovery.krAlpha3m >= 0 ? "+" : ""}
              {discovery.krAlpha3m}%p
            </div>
            <p className="lead-caption">
              이번 주({weekLabel}) GenRank 한국어 카테고리 상위권에 이름을 올린 국내 상장사{" "}
              <strong className="num">{discovery.krCount}곳</strong>의 최근 3개월 평균 수익률은{" "}
              <strong className={`num ${discovery.krTopAvg3m >= 0 ? "pos" : "neg"}`}>
                {discovery.krTopAvg3m >= 0 ? "+" : ""}
                {discovery.krTopAvg3m}%
              </strong>
              로, 같은 기간 코스피(<span className="num">{discovery.kospi3m}%</span>)보다{" "}
              <strong className="num">
                {discovery.krOutperformCount}곳({Math.round((discovery.krOutperformCount / Math.max(1, discovery.krCount)) * 100)}%)
              </strong>
              이 지수를 웃돌았습니다. 최근 1개월 평균은{" "}
              <strong className={`num ${discovery.krTopAvg1m >= 0 ? "pos" : "neg"}`}>
                {discovery.krTopAvg1m >= 0 ? "+" : ""}
                {discovery.krTopAvg1m}%
              </strong>
              입니다.
            </p>
          </div>

          <div className="lead-side">
            {discovery.topDivergence && (
              <div className="lead-side-block">
                <div className="eyebrow">체감 선행 · 주가 미반영 최대 괴리 ({discovery.mindshareLeadCount}곳 중 1위)</div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                  <Link href={`/b/${discovery.topDivergence.routeSlug}`} className="stock-name" style={{ fontSize: 18 }}>
                    {discovery.topDivergence.companyKo}
                  </Link>
                  <span className="num neg" style={{ fontWeight: 700, fontSize: 16 }}>
                    3개월 {discovery.topDivergence.quote.ret3m}%
                  </span>
                </div>
                <p className="lead-caption" style={{ fontSize: 13, marginTop: 4 }}>
                  <Link href={`/c/${discovery.topDivergence.primaryCategoryKey}`} className="inline-link">
                    {discovery.topDivergence.primaryCategoryKo}
                  </Link>{" "}
                  <strong className="num">#{discovery.topDivergence.categoryRank}</strong> (점수{" "}
                  <span className="num">{discovery.topDivergence.genrankScore}</span>)이지만 최근 3개월 주가는 하락 구간에
                  머물러 있습니다.{" "}
                  <a
                    href={discovery.topDivergence.genrankEntityUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ext-link"
                  >
                    GenRank 근거 ↗
                  </a>
                </p>
              </div>
            )}

            {discovery.topDualStrength && (
              <div className="lead-side-block">
                <div className="eyebrow">체감 · 주가 동반 강세 대표 ({discovery.dualStrengthCount}곳)</div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                  <Link href={`/b/${discovery.topDualStrength.routeSlug}`} className="stock-name" style={{ fontSize: 18 }}>
                    {discovery.topDualStrength.companyKo}
                  </Link>
                  <span className="num pos" style={{ fontWeight: 700, fontSize: 16 }}>
                    3개월 {discovery.topDualStrength.quote.ret3m >= 0 ? "+" : ""}
                    {discovery.topDualStrength.quote.ret3m}%
                  </span>
                </div>
                <p className="lead-caption" style={{ fontSize: 13, marginTop: 4 }}>
                  <Link href={`/c/${discovery.topDualStrength.primaryCategoryKey}`} className="inline-link">
                    {discovery.topDualStrength.primaryCategoryKo}
                  </Link>{" "}
                  <strong className="num">#{discovery.topDualStrength.categoryRank}</strong>이자 {discovery.topDualStrength.benchmarkName}{" "}
                  대비 <strong className="num pos">+{discovery.topDualStrength.alpha3m}%p</strong> 초과 수익을 기록했습니다.{" "}
                  <a
                    href={discovery.topDualStrength.genrankEntityUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ext-link"
                  >
                    GenRank 근거 ↗
                  </a>
                </p>
              </div>
            )}
          </div>
        </section>

        {/* INTERACTIVE CORE WORKSPACE */}
        <HomeWorkspace
          stocks={stocks}
          kospi={kospi}
          nasdaq={nasdaq}
          weekLabel={weekLabel}
          diagnosticState={diagnosticState}
        />

        {/* DEDICATED CATEGORY & QUESTION SEO DIRECTORIES */}
        <section className="section" id="directory">
          <div className="section-head">
            <h2 className="section-title">카테고리 · 질문별 상장사 대조 디렉터리</h2>
            <span className="section-sub">카테고리·질문마다 개별 주소와 GenRank.com 원문 링크를 제공합니다</span>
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
                      GenRank ↗
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="dir-box" id="questions">
              <div className="eyebrow">QUESTIONS · 실제 질문별 6개 AI 상장사 수익률 대결 ({featuredQuestions.length})</div>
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
                      GenRank ↗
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
