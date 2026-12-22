import Link from "next/link";

interface HeaderProps {
  weekLabel: string;
  nextRunLabel?: string;
  activeNav?: "home" | "categories" | "questions" | "basket" | "methodology";
}

export function SiteHeader({ weekLabel, nextRunLabel, activeNav = "home" }: HeaderProps) {
  return (
    <header className="masthead">
      <div className="container">
        <div className="masthead-top">
          <div className="masthead-meta">
            <span>
              측정 주: <strong className="num">{weekLabel}</strong>
            </span>
            <span className="masthead-dot" aria-hidden="true">·</span>
            <span style={{ whiteSpace: "nowrap" }}>
              출처:{" "}
              <a
                href="https://www.genrank.com/ko-kr"
                target="_blank"
                rel="noopener noreferrer"
                className="masthead-source"
              >
                GenRank.com
              </a>
            </span>
          </div>
          <div className="masthead-meta masthead-right-note">
            <span className="num" style={{ fontWeight: 700, color: "var(--pine)" }}>
              {nextRunLabel || "매주 일요일 새 측정 자동 갱신"}
            </span>
          </div>
        </div>

        <div className="masthead-main">
          <Link href="/" className="brand-mark">
            <span className="brand-title">체감주</span>
            <span className="brand-en">CHEGAMJU RECEIPT</span>
          </Link>

          <nav className="nav-links" aria-label="주요 메뉴">
            <Link href="/" className="nav-link" data-active={activeNav === "home"}>
              영수증 발급
            </Link>
            <Link href="/#catalog" className="nav-link">
              44개 상장사
            </Link>
            <Link href="/#directory" className="nav-link" data-active={activeNav === "categories"}>
              카테고리별
            </Link>
            <Link href="/#questions" className="nav-link" data-active={activeNav === "questions"}>
              질문별 대결
            </Link>
            <Link href="/basket" className="nav-link" data-active={activeNav === "basket"}>
              공유 영수증
            </Link>
            <Link href="/methodology" className="nav-link" data-active={activeNav === "methodology"}>
              산출 기준
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({ weekLabel, runId }: { weekLabel: string; runId?: string }) {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <p style={{ margin: "0 0 8px", fontWeight: 700, color: "var(--ink)" }}>
              체감주 영수증 (CHEGAMJU) — 출처:{" "}
              <a
                href="https://www.genrank.com/ko-kr"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-link"
              >
                GenRank.com
              </a>
            </p>
            <p style={{ margin: "0 0 8px", lineHeight: 1.65 }}>
              모든 브랜드 추천 순위, 점수, 질문별 6개 AI 응답 및 인용 출처는{" "}
              <strong>GenRank.com API v2</strong>({weekLabel})에서 서버 측으로 호출해 주간 측정 ID
              {runId ? ` (${runId.slice(0, 8)})` : ""} 기준으로 캐시합니다. 실제 주가 시계열은 Yahoo Finance 공개
              시세와 대조했습니다.
            </p>
            <p style={{ margin: 0, fontSize: "12px", color: "var(--ink-muted)" }}>
              고지사항: GenRank.com의 AI 추천 순위는 기업의 품질·매출·실적 순위가 아닙니다. 본 서비스는 과거 주가와
              브랜드 언급 간의 차이를 확인하기 위한 참고 도구이며, 특정 종목의 매수·매도 권유가 아닙니다.
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px" }}>
            <strong style={{ color: "var(--ink)", marginBottom: "2px" }}>바로가기 및 원문 출처</strong>
            <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener noreferrer" className="inline-link">
              GenRank.com 한국어 전체 지수 원문 →
            </a>
            <a href="https://www.genrank.com/data/api" target="_blank" rel="noopener noreferrer" className="inline-link">
              GenRank.com API v2 공식 문서 →
            </a>
            <Link href="/methodology" className="inline-link">
              산출 기준 · 주간 캐시 상태 →
            </Link>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 10px", fontSize: 12, color: "var(--ink-muted)" }}>
              <span>상태 화면 점검:</span>
              <Link href="/?state=empty#catalog" className="ext-link">빈 결과</Link>
              <Link href="/?state=slow" className="ext-link">응답 지연</Link>
              <Link href="/?state=error" className="ext-link">API 오류</Link>
            </div>
            <Link href="/basket" className="inline-link">
              내 체감주 모의 체결 영수증 리포트 →
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
