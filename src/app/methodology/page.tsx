import Link from "next/link";
import type { Metadata } from "next";
import { getLatestCompletedRun, getGenRankCacheStats, formatWeekLabel } from "@/lib/genrank";
import { STOCK_UNIVERSE } from "@/lib/universe";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "산출 기준 · 주간 캐시 상태",
  description:
    "체감주가 사용하는 GenRank.com API v2 경로, 주간 측정 ID(run_id) 기반 자동 갱신 캐시 구조, 괴리 사분면 산출 기준을 공개합니다.",
};

export default async function MethodologyPage() {
  const run = await getLatestCompletedRun().catch(() => null);
  const weekLabel = formatWeekLabel(run?.week_start);
  const stats = getGenRankCacheStats();

  const endpoints = [
    ["GET /api/v2/runs?language=ko", "최신 주간 완료 측정(run_id · week_start) 조회 및 캐시 자동 갱신 기준"],
    ["GET /api/v2/categories?language=ko", "한국어 622개 카테고리 및 상위 리더 브랜드 실시간 수집"],
    ["GET /api/v2/categories/{key}/rankings?language=ko", "카테고리별 상위 30개 브랜드 순위·점수 및 전주 대비 순위 변동(previous_rank)"],
    ["GET /api/v2/categories/{key}/questions?language=ko", "카테고리별 실제 소비자 질문 목록 조회"],
    ["GET /api/v2/entities/{id}/overview?language=ko", "브랜드 상세 페이지의 등재 카테고리, 4주 추이, 대표 질문, 동시 언급 경쟁사, 인용 출처 조회"],
    ["GET /api/v2/questions/{slug}/results?language=ko", "질문별 6개 AI 서비스 응답 속 상장 브랜드 추출 및 모델별 수익률 비교"],
  ];

  return (
    <>
      <SiteHeader weekLabel={weekLabel} activeNav="methodology" />

      <main className="container">
        <nav className="breadcrumb" aria-label="경로">
          <Link href="/" className="inline-link">체감주 1면</Link>
          <span>/</span>
          <span>산출 기준 · 캐시</span>
        </nav>

        <header className="detail-header">
          <div>
            <div className="eyebrow">METHODOLOGY &amp; WEEKLY CACHE MONITOR</div>
            <h1 className="detail-title">산출 기준 · 주간 캐시 상태</h1>
            <p style={{ margin: 0, color: "var(--ink-secondary)", fontSize: 14.5 }}>
              체감주는 모든 브랜드 추천 데이터를{" "}
              <a href="https://www.genrank.com/data/api" target="_blank" rel="noopener noreferrer" className="inline-link">
                GenRank.com API v2
              </a>{" "}
              서버 호출로 받아와 주간 측정 ID 기준으로 캐시하며, API 키는 서버 환경변수에만 보관합니다.
            </p>
          </div>
        </header>

        <div className="detail-grid">
          <div>
            <section className="paper-panel">
              <h2 className="panel-heading"><span>사용하는 GenRank.com API v2 경로</span></h2>
              <div className="ledger-wrap" style={{ border: "none" }}>
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>API 경로</th>
                      <th>용도</th>
                    </tr>
                  </thead>
                  <tbody>
                    {endpoints.map(([ep, desc]) => (
                      <tr key={ep}>
                        <td className="num" style={{ fontSize: 12, whiteSpace: "nowrap" }}>{ep}</td>
                        <td style={{ fontSize: 13 }}>{desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="paper-panel">
              <h2 className="panel-heading"><span>4사분면 및 체감 괴리 분류 기준</span></h2>
              <ul style={{ paddingLeft: 18, margin: 0, lineHeight: 1.8, fontSize: 14, color: "var(--ink-secondary)" }}>
                <li>
                  <strong>추적 대상 ({STOCK_UNIVERSE.length}개 상장사):</strong> GenRank 한국어 지수 상위권에 등장하는 소비재·가전·자동차·통신·금융·플랫폼·식품·뷰티 브랜드의 국내(KRX·코스닥) 및 해외 상장 모회사
                </li>
                <li>
                  <strong>체감 선행 · 주가 미반영:</strong> GenRank 카테고리 1~2위 또는 점수 180 이상이면서 최근 3개월 수익률이 마이너스이거나 벤치마크(코스피·나스닥) 대비 뚜렷한 초과 상승이 나타나지 않은 구간
                </li>
                <li>
                  <strong>체감 · 주가 동반 강세:</strong> AI 추천 최상위권이면서 주가도 상승하거나 지수 대비 +12%p 이상 강하게 방어한 구간
                </li>
                <li>
                  <strong>중립 고지:</strong> AI 추천 순위는 기업의 품질·매출·실적 순위가 아니며, 과거 주가 대조 결과는 미래 수익을 보장하지 않습니다.
                </li>
              </ul>
            </section>
          </div>

          <aside>
            <section className="paper-panel">
              <h2 className="panel-heading"><span>실시간 주간 캐시 상태</span></h2>
              <div className="sim-row">
                <span>활성 측정 주</span>
                <strong className="num">{run?.week_start ?? "—"}</strong>
              </div>
              <div className="sim-row">
                <span>활성 Run ID</span>
                <strong className="num">{run?.id ? run.id.slice(0, 12) + "…" : "—"}</strong>
              </div>
              <div className="sim-row">
                <span>완료 질문 수</span>
                <strong className="num">{run?.questions_completed?.toLocaleString("ko-KR") ?? "—"}개</strong>
              </div>
              <div className="sim-row">
                <span>서버 캐시 적중 / 원천 호출</span>
                <strong className="num">{stats.hits}회 / {stats.fetches}회</strong>
              </div>
              <p style={{ fontSize: 12.5, color: "var(--ink-muted)", marginTop: 12, lineHeight: 1.6 }}>
                서버가 15분 간격으로 <span className="num">/api/v2/runs</span>를 확인해 새로운 일요일 측정 ID가 감지되면
                이전 주 캐시를 자동 비우고 최신 데이터를 다시 불러옵니다.
              </p>
            </section>

            <section className="paper-panel">
              <h2 className="panel-heading"><span>빈 결과 · 지연 · 오류 화면 점검</span></h2>
              <p style={{ fontSize: 13, color: "var(--ink-secondary)", marginTop: 0, lineHeight: 1.6 }}>
                안정성 확인을 위해 빈 검색 결과, 시세 응답 지연, API 통신 오류 상태의 실제 안내 화면을 바로 확인할 수 있습니다.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <Link href="/?state=empty#simulator" className="btn-secondary">빈 결과 안내 화면 확인 →</Link>
                <Link href="/?state=slow#simulator" className="btn-secondary">응답 지연 안내 화면 확인 →</Link>
                <Link href="/?state=error" className="btn-secondary">API 오류 복구 화면 확인 →</Link>
              </div>
            </section>
          </aside>
        </div>
      </main>

      <SiteFooter weekLabel={weekLabel} runId={run?.id} />
    </>
  );
}
