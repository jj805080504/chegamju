export default function Loading() {
  return (
    <main className="container" style={{ paddingTop: 48, paddingBottom: 64 }}>
      <div className="status-banner" data-tone="slow" role="status">
        <div>
          <strong>체감주 데이터를 불러오는 중입니다…</strong>
          <p style={{ margin: "4px 0 0", color: "var(--ink-secondary)" }}>
            GenRank.com 주간 측정 지수와 국내외 상장사 실시간 시세를 대조하고 있습니다. 응답이 지연될 경우 잠시 후
            자동으로 캐시 데이터를 표시합니다.
          </p>
        </div>
        <span className="num" style={{ fontSize: 12 }}>SYNCING</span>
      </div>
    </main>
  );
}
