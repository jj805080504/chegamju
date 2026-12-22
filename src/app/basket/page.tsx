import Link from "next/link";
import type { Metadata } from "next";
import { getHomeSnapshot } from "@/lib/service";
import { buildBasketMetadata } from "@/lib/seo";
import { formatPrice } from "@/lib/market";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { EquityCurveChart } from "@/components/Sparkline";
import { ActionCopyButton } from "@/components/ActionCopyButton";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ tickers?: string; budget?: string; period?: string; weight?: string }>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const budget = Math.max(100_000, Math.min(1_000_000_000, Number(sp.budget) || 5_000_000));
  const period: "1m" | "3m" | "6m" = sp.period === "1m" || sp.period === "6m" ? sp.period : "3m";
  const weightMode: "genrank" | "equal" = sp.weight === "equal" ? "equal" : "genrank";

  const snapshot = await getHomeSnapshot().catch(() => null);
  if (!snapshot) {
    return buildBasketMetadata({ tickers: sp.tickers, budget, period });
  }

  const req = sp.tickers ? sp.tickers.split(",").map((t) => t.trim().toUpperCase()).filter(Boolean) : [];
  let picked = req
    .map((tk) => snapshot.stocks.find((s) => s.ticker.toUpperCase() === tk))
    .filter((s): s is (typeof snapshot.stocks)[number] => Boolean(s));
  if (picked.length === 0) {
    picked = snapshot.stocks.filter((s) => s.quadrant === "mindshare-lead" && s.quote.ok).slice(0, 5);
  }
  const getRet = (s: (typeof snapshot.stocks)[number]) =>
    period === "1m" ? s.quote.ret1m : period === "6m" ? s.quote.ret6m : s.quote.ret3m;
  const validMeta = picked.filter((s) => s.quote.ok);
  const totalScoreMeta = validMeta.reduce((a, s) => a + Math.max(10, s.genrankScore), 0);
  const avgRet = validMeta.length
    ? Number(
        validMeta
          .reduce(
            (a, s) =>
              a +
              getRet(s) *
                (weightMode === "genrank" ? Math.max(10, s.genrankScore) / totalScoreMeta : 1 / validMeta.length),
            0
          )
          .toFixed(2)
      )
    : 0;
  const benchRet = period === "1m" ? snapshot.kospi.ret1m : period === "6m" ? snapshot.kospi.ret6m : snapshot.kospi.ret3m;
  const alpha = Number((avgRet - benchRet).toFixed(2));
  const finalValue = Math.round(budget * (1 + avgRet / 100));

  return buildBasketMetadata({
    tickers: sp.tickers,
    budget,
    period,
    names: picked.map((s) => s.companyKo),
    avgRet,
    alpha,
    finalValue,
    weekLabel: snapshot.weekLabel,
  });
}

export default async function BasketPage({
  searchParams,
}: {
  searchParams: Promise<{ tickers?: string; budget?: string; period?: string; weight?: string }>;
}) {
  const sp = await searchParams;
  const snapshot = await getHomeSnapshot();
  const { stocks, kospi, weekLabel, run } = snapshot;

  const budget = Math.max(100_000, Math.min(1_000_000_000, Number(sp.budget) || 5_000_000));
  const period: "1m" | "3m" | "6m" = sp.period === "1m" || sp.period === "6m" ? sp.period : "3m";
  const weightMode: "genrank" | "equal" = sp.weight === "equal" ? "equal" : "genrank";
  const pLabel = period === "1m" ? "1개월" : period === "6m" ? "6개월" : "3개월";

  const requestedTickers = sp.tickers
    ? sp.tickers
        .split(",")
        .map((t) => t.trim().toUpperCase())
        .filter(Boolean)
    : [];

  let picked = requestedTickers
    .map((tk) => stocks.find((s) => s.ticker.toUpperCase() === tk))
    .filter((s): s is (typeof stocks)[number] => Boolean(s));

  if (picked.length === 0) {
    picked = stocks.filter((s) => s.quadrant === "mindshare-lead" && s.quote.ok).slice(0, 5);
  }

  const getRet = (s: (typeof stocks)[number]) =>
    period === "1m" ? s.quote.ret1m : period === "6m" ? s.quote.ret6m : s.quote.ret3m;

  const valid = picked.filter((s) => s.quote.ok);
  const totalScore = valid.reduce((a, s) => a + Math.max(10, s.genrankScore), 0);
  const weightOf = (s: (typeof stocks)[number]) =>
    !valid.length ? 0 : weightMode === "genrank" ? Math.max(10, s.genrankScore) / totalScore : 1 / valid.length;
  const avgRet = valid.length
    ? Number(valid.reduce((a, s) => a + getRet(s) * weightOf(s), 0).toFixed(2))
    : 0;
  const finalValue = Math.round(budget * (1 + avgRet / 100));
  const pnl = finalValue - budget;
  const benchRet = period === "1m" ? kospi.ret1m : period === "6m" ? kospi.ret6m : kospi.ret3m;
  const alpha = Number((avgRet - benchRet).toFixed(2));
  const perStockAlloc = valid.length ? Math.round(budget / valid.length) : 0;

  // Build daily comparison curve
  const sliceLen = period === "1m" ? 22 : 64;
  const benchRaw = (kospi.series ?? []).slice(-sliceLen);
  const benchBase = benchRaw[0]?.close || 1;
  const benchCurve = benchRaw.map((p) => ({
    date: p.date,
    pct: Number((((p.close - benchBase) / benchBase) * 100).toFixed(2)),
  }));

  const minLen = valid.length ? Math.min(...valid.map((s) => Math.min(sliceLen, s.quote.series.length))) : 0;
  const portCurve: { date: string; pct: number }[] = [];
  if (minLen >= 2) {
    for (let i = 0; i < minLen; i++) {
      let weightedPct = 0;
      let dt = "";
      for (const s of valid) {
        const ser = s.quote.series.slice(-minLen);
        const base = ser[0].close || 1;
        weightedPct += (((ser[i].close - base) / base) * 100) * weightOf(s);
        dt = ser[i].date;
      }
      portCurve.push({ date: dt, pct: Number(weightedPct.toFixed(2)) });
    }
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://chegamju.vercel.app";
  const shareUrl = `${siteUrl}/basket?tickers=${encodeURIComponent(
    picked.map((s) => s.ticker).join(",")
  )}&budget=${budget}&period=${period}&weight=${weightMode}`;

  const memoText = [
    `# 체감주 바스켓 백테스트 리포트 (${weekLabel})`,
    `- 공유 주소: ${shareUrl}`,
    `- 출처: GenRank.com + Yahoo Finance 실주가 대조`,
    `- 조건: ${budget.toLocaleString("ko-KR")}원 · ${picked.length}종목 균등 배분 · 기준 기간 ${pLabel}`,
    `- 결과: 모의 평가액 ${finalValue.toLocaleString("ko-KR")}원 (${avgRet >= 0 ? "+" : ""}${avgRet}%) / 코스피(${benchRet}%) 대비 ${alpha >= 0 ? "+" : ""}${alpha}%p`,
    "",
    ...picked.map(
      (s) =>
        `- ${s.companyKo} (${s.ticker}) | ${s.primaryCategoryKo} #${s.categoryRank} | ${pLabel} ${getRet(s) >= 0 ? "+" : ""}${getRet(s)}% | ${s.genrankEntityUrl}`
    ),
  ].join("\n");

  return (
    <>
      <SiteHeader weekLabel={weekLabel} activeNav="basket" />

      <main className="container">
        <nav className="breadcrumb" aria-label="경로">
          <Link href="/" className="inline-link">체감주 1면</Link>
          <span>/</span>
          <span>내 체감주 바스켓 리포트</span>
        </nav>

        <header className="detail-header">
          <div>
            <div className="eyebrow">
              SHAREABLE BACKTEST REPORT · 측정 주 {weekLabel} · 출처: GenRank.com
            </div>
            <h1 className="detail-title">
              체감주 {picked.length}종목 모의 바스켓 ({pLabel})
            </h1>
            <p style={{ margin: 0, color: "var(--ink-secondary)", fontSize: 14.5 }}>
              총 투자금 <strong className="num">{budget.toLocaleString("ko-KR")}원</strong> (종목당 약{" "}
              <span className="num">{perStockAlloc.toLocaleString("ko-KR")}원</span> 균등 배분) 기준 실제 주가 검증
              결과입니다.
            </p>
          </div>

          <div className="detail-actions">
            <ActionCopyButton label="이 리포트 공유 링크 복사" copiedLabel="링크 복사 완료 ✓" textToCopy={shareUrl} variant="primary" />
            <ActionCopyButton label="마크다운 리포트 복사" copiedLabel="복사 완료 ✓" textToCopy={memoText} variant="secondary" />
          </div>
        </header>

        <section className="broadsheet-lead" style={{ marginTop: 0, marginBottom: 24 }}>
          <div className="lead-main">
            <div className="eyebrow">{pLabel} 모의 평가금액 및 수익률</div>
            <div className={`big-figure ${pnl >= 0 ? "pos" : "neg"}`}>
              {finalValue.toLocaleString("ko-KR")}원
            </div>
            <p className="lead-caption">
              모의 손익{" "}
              <strong className={`num ${pnl >= 0 ? "pos" : "neg"}`}>
                {pnl >= 0 ? "+" : ""}
                {pnl.toLocaleString("ko-KR")}원 ({avgRet >= 0 ? "+" : ""}
                {avgRet}%)
              </strong>{" "}
              · 같은 기간 코스피(<span className="num">{benchRet}%</span>) 대비{" "}
              <strong className={`num ${alpha >= 0 ? "pos" : "neg"}`}>
                {alpha >= 0 ? "+" : ""}
                {alpha}%p
              </strong>
            </p>
            <div style={{ marginTop: 12 }}>
              <EquityCurveChart portfolioSeries={portCurve} benchmarkSeries={benchCurve} benchmarkLabel="코스피 (^KS11)" />
            </div>
          </div>

          <div className="lead-side">
            <div className="lead-side-block">
              <div className="eyebrow">기간 · 투자금 빠른 전환</div>
              <div style={{ display: "flex", gap: 6, marginTop: 8, marginBottom: 10 }}>
                {(["1m", "3m", "6m"] as const).map((p) => (
                  <Link
                    key={p}
                    href={`/basket?tickers=${encodeURIComponent(picked.map((s) => s.ticker).join(","))}&budget=${budget}&period=${p}`}
                    className="pill-btn"
                    data-active={period === p}
                  >
                    {p === "1m" ? "1개월" : p === "3m" ? "3개월" : "6개월"}
                  </Link>
                ))}
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                {[1_000_000, 5_000_000, 10_000_000].map((amt) => (
                  <Link
                    key={amt}
                    href={`/basket?tickers=${encodeURIComponent(picked.map((s) => s.ticker).join(","))}&budget=${amt}&period=${period}`}
                    className="pill-btn"
                    data-active={budget === amt}
                  >
                    {amt / 10000}만 원
                  </Link>
                ))}
              </div>
            </div>
            <div className="lead-side-block">
              <div className="eyebrow">영수증 품목 변경</div>
              <p className="lead-caption" style={{ fontSize: 13, marginBottom: 10 }}>
                1면 체감주 영수증 발급기에서 쓰는 브랜드를 자유롭게 추가·제외한 뒤 새 공유 카드와 PNG를 받을 수 있습니다.
              </p>
              <Link href="/#receipt-studio" className="btn-secondary">
                ← 1면 영수증 발급기에서 수정하기
              </Link>
            </div>
          </div>
        </section>

        <section className="paper-panel" style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--rule)" }}>
            <strong style={{ fontFamily: "var(--font-serif)", fontSize: 18 }}>종목별 배분 및 수익 기여도</strong>
          </div>
          <div className="ledger-wrap" style={{ border: "none" }}>
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>상장사 · 브랜드</th>
                  <th>GenRank 순위 · 출처</th>
                  <th className="right">배분 금액</th>
                  <th className="right">현재가</th>
                  <th className="right">{pLabel} 수익률</th>
                  <th className="right">평가 손익</th>
                  <th className="right">교차검증</th>
                </tr>
              </thead>
              <tbody>
                {picked.map((s) => {
                  const r = getRet(s);
                  const w = weightOf(s);
                  const stockAlloc = Math.round(budget * w);
                  const spnl = Math.round((stockAlloc * r) / 100);
                  return (
                    <tr key={s.routeSlug}>
                      <td>
                        <Link href={`/b/${s.routeSlug}`} className="stock-name">
                          {s.companyKo}
                        </Link>
                        <div className="brand-sub">
                          {s.matchedBrandName} · 비중 {Math.round(w * 100)}% (GenRank {s.genrankScore})
                        </div>
                      </td>
                      <td>
                        <Link href={`/c/${s.primaryCategoryKey}`} className="inline-link" style={{ fontSize: 12.5 }}>
                          {s.primaryCategoryKo} #{s.categoryRank}
                        </Link>
                        <div style={{ display: "flex", gap: 8, marginTop: 2 }}>
                          <a href={s.genrankEntityUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                            GenRank 브랜드 ↗
                          </a>
                          <a href={s.genrankCategoryUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                            GenRank 카테고리 ↗
                          </a>
                        </div>
                      </td>
                      <td className="right num">{stockAlloc.toLocaleString("ko-KR")}원</td>
                      <td className="right num">{s.quote.ok ? formatPrice(s.quote.price, s.quote.currency) : "—"}</td>
                      <td className={`right num ${r >= 0 ? "pos" : "neg"}`} style={{ fontWeight: 700 }}>
                        {r >= 0 ? "+" : ""}
                        {r}%
                      </td>
                      <td className={`right num ${spnl >= 0 ? "pos" : "neg"}`}>
                        {spnl >= 0 ? "+" : ""}
                        {spnl.toLocaleString("ko-KR")}원
                      </td>
                      <td className="right" style={{ whiteSpace: "nowrap" }}>
                        {s.naverUrl ? (
                          <a href={s.naverUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                            네이버증권 ↗
                          </a>
                        ) : (
                          <a href={s.yahooUrl} target="_blank" rel="noopener noreferrer" className="ext-link">
                            Yahoo ↗
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <SiteFooter weekLabel={weekLabel} runId={run.id} />
    </>
  );
}
