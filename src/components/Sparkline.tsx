"use client";

import type { DailyPoint } from "@/lib/market";
import type { ChegamStockRow } from "@/lib/service";

export function MiniSparkline({
  series,
  positive,
  width = 86,
  height = 28,
}: {
  series: DailyPoint[];
  positive: boolean;
  width?: number;
  height?: number;
}) {
  if (!series || series.length < 2) {
    return (
      <span className="num" style={{ fontSize: 11, color: "var(--ink-muted)" }}>
        시세 없음
      </span>
    );
  }
  const vals = series.map((p) => p.close);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const padY = 3;
  const stepX = width / (vals.length - 1);

  const pts = vals
    .map((v, i) => {
      const x = (i * stepX).toFixed(1);
      const y = (height - padY - ((v - min) / span) * (height - padY * 2)).toFixed(1);
      return `${x},${y}`;
    })
    .join(" ");

  const firstY = (height - padY - ((vals[0] - min) / span) * (height - padY * 2)).toFixed(1);
  const stroke = positive ? "#135D43" : "#B8332A";

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      style={{ display: "block", overflow: "visible" }}
    >
      <line
        x1={0}
        y1={firstY}
        x2={width}
        y2={firstY}
        stroke="#CFC6B4"
        strokeWidth="1"
        strokeDasharray="2 2"
      />
      <polyline fill="none" stroke={stroke} strokeWidth="1.75" strokeLinejoin="round" points={pts} />
    </svg>
  );
}

export function EquityCurveChart({
  portfolioSeries,
  benchmarkSeries,
  benchmarkLabel = "코스피",
}: {
  portfolioSeries: { date: string; pct: number }[];
  benchmarkSeries: { date: string; pct: number }[];
  benchmarkLabel?: string;
}) {
  const W = 330;
  const H = 132;
  const padL = 36;
  const padR = 10;
  const padT = 12;
  const padB = 22;

  if (portfolioSeries.length < 2) {
    return (
      <div style={{ padding: "18px 0", fontSize: 12.5, color: "var(--ink-muted)", textAlign: "center" }}>
        종목을 1개 이상 선택하면 비교 수익률 곡선이 표시됩니다.
      </div>
    );
  }

  const allVals = [
    0,
    ...portfolioSeries.map((p) => p.pct),
    ...benchmarkSeries.map((p) => p.pct),
  ];
  const minV = Math.min(...allVals) - 2;
  const maxV = Math.max(...allVals) + 2;
  const span = maxV - minV || 1;

  const toX = (i: number, n: number) => padL + (i / Math.max(1, n - 1)) * (W - padL - padR);
  const toY = (v: number) => padT + ((maxV - v) / span) * (H - padT - padB);

  const zeroY = toY(0);
  const portPts = portfolioSeries.map((p, i) => `${toX(i, portfolioSeries.length).toFixed(1)},${toY(p.pct).toFixed(1)}`).join(" ");
  const benchPts = benchmarkSeries.map((p, i) => `${toX(i, benchmarkSeries.length).toFixed(1)},${toY(p.pct).toFixed(1)}`).join(" ");

  const lastPort = portfolioSeries[portfolioSeries.length - 1]?.pct ?? 0;
  const portColor = lastPort >= 0 ? "#135D43" : "#B8332A";

  return (
    <div style={{ margin: "10px 0 6px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, color: "var(--ink-muted)", marginBottom: 4 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span style={{ width: 12, height: 2, background: portColor, display: "inline-block" }} />
          내 체감주 바스켓
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span style={{ width: 12, height: 2, background: "#8C8476", display: "inline-block" }} />
          {benchmarkLabel}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label="체감주 바스켓 대비 코스피 수익률 비교 곡선">
        <line x1={padL} y1={zeroY} x2={W - padR} y2={zeroY} stroke="#B8AF9E" strokeWidth="1" strokeDasharray="3 3" />
        <text x={padL - 5} y={padT + 4} textAnchor="end" fontSize="9.5" fill="#767064" fontFamily="monospace">
          {maxV > 0 ? `+${Math.round(maxV)}%` : `${Math.round(maxV)}%`}
        </text>
        <text x={padL - 5} y={zeroY + 3} textAnchor="end" fontSize="9.5" fill="#767064" fontFamily="monospace">
          0%
        </text>
        <text x={padL - 5} y={H - padB + 2} textAnchor="end" fontSize="9.5" fill="#767064" fontFamily="monospace">
          {Math.round(minV)}%
        </text>

        {benchmarkSeries.length >= 2 && (
          <polyline fill="none" stroke="#8C8476" strokeWidth="1.5" strokeDasharray="4 2" points={benchPts} />
        )}
        <polyline fill="none" stroke={portColor} strokeWidth="2.2" strokeLinejoin="round" points={portPts} />

        <text x={padL} y={H - 4} fontSize="9.5" fill="#767064" fontFamily="monospace">
          {portfolioSeries[0]?.date.slice(5)}
        </text>
        <text x={W - padR} y={H - 4} textAnchor="end" fontSize="9.5" fill="#767064" fontFamily="monospace">
          {portfolioSeries[portfolioSeries.length - 1]?.date.slice(5)}
        </text>
      </svg>
    </div>
  );
}

export function QuadrantScatter({
  stocks,
  period,
  selectedSlugs,
  hoveredSlug,
  onHover,
  onToggle,
}: {
  stocks: ChegamStockRow[];
  period: "1m" | "3m" | "6m";
  selectedSlugs: string[];
  hoveredSlug: string | null;
  onHover: (slug: string | null) => void;
  onToggle: (slug: string) => void;
}) {
  const W = 740;
  const H = 330;
  const padL = 56;
  const padR = 24;
  const padT = 36;
  const padB = 38;

  const valid = stocks.filter((s) => s.quote.ok && s.genrankScore > 0);
  if (valid.length === 0) return null;

  const getRet = (s: ChegamStockRow) => (period === "1m" ? s.quote.ret1m : period === "6m" ? s.quote.ret6m : s.quote.ret3m);
  const rets = valid.map(getRet);
  const minX = Math.min(-35, Math.floor(Math.min(...rets) / 5) * 5 - 3);
  const maxX = Math.max(25, Math.ceil(Math.max(...rets) / 5) * 5 + 3);

  const logs = valid.map((s) => Math.log10(Math.max(20, s.genrankScore)));
  const minY = Math.min(...logs) - 0.1;
  const maxY = Math.max(...logs) + 0.16;

  const toX = (ret: number) => padL + ((ret - minX) / (maxX - minX || 1)) * (W - padL - padR);
  const toY = (score: number) => padT + ((maxY - Math.log10(Math.max(20, score))) / (maxY - minY || 1)) * (H - padT - padB);

  const zeroX = toX(0);
  const midScoreY = toY(180);

  const quadColor = (q: ChegamStockRow["quadrant"]) => {
    if (q === "mindshare-lead") return "#8C5E14";
    if (q === "dual-strength") return "#135D43";
    if (q === "dual-lag") return "#B8332A";
    return "#5E5950";
  };

  // Greedy collision-free label placement so NO two labels ever overlap or touch corner headers!
  const placedBoxes: { x0: number; x1: number; y0: number; y1: number }[] = [
    // Reserve quadrant header zones
    { x0: padL, x1: padL + 160, y0: padT, y1: padT + 24 },
    { x0: W - padR - 170, x1: W - padR, y0: padT, y1: padT + 24 },
    { x0: padL, x1: padL + 80, y0: H - padB - 22, y1: H - padB },
    { x0: W - padR - 80, x1: W - padR, y0: H - padB - 22, y1: H - padB },
  ];

  const labelPriority = [...valid].sort((a, b) => {
    const aSel = (a.routeSlug === hoveredSlug ? 1000 : 0) + (selectedSlugs.includes(a.routeSlug) ? 500 : 0);
    const bSel = (b.routeSlug === hoveredSlug ? 1000 : 0) + (selectedSlugs.includes(b.routeSlug) ? 500 : 0);
    if (aSel !== bSel) return bSel - aSel;
    return b.genrankScore - a.genrankScore;
  });

  const labelCoords = new Map<string, { lx: number; ly: number; anchor: "start" | "end"; shortName: string }>();
  for (const s of labelPriority) {
    if (labelCoords.size >= 10 && s.routeSlug !== hoveredSlug) break;
    const cx = toX(getRet(s));
    const cy = toY(s.genrankScore);
    const shortName = s.companyKo.replace(/\s*\([^)]*\)/g, "");
    const estW = Math.max(48, shortName.length * 11.5);
    const estH = 18;

    const candidates: { lx: number; ly: number; anchor: "start" | "end" }[] = [
      { lx: cx + 10, ly: cy + 3.5, anchor: "start" },
      { lx: cx - 10, ly: cy + 3.5, anchor: "end" },
      { lx: cx + 10, ly: cy - 11, anchor: "start" },
      { lx: cx - 10, ly: cy - 11, anchor: "end" },
      { lx: cx + 10, ly: cy + 17, anchor: "start" },
      { lx: cx - 10, ly: cy + 17, anchor: "end" },
    ];

    for (const cand of candidates) {
      const x0 = cand.anchor === "start" ? cand.lx - 3 : cand.lx - estW - 3;
      const x1 = cand.anchor === "start" ? cand.lx + estW + 3 : cand.lx + 3;
      const y0 = cand.ly - estH + 2;
      const y1 = cand.ly + 5;
      if (x0 < padL + 2 || x1 > W - padR - 2 || y0 < padT + 2 || y1 > H - padB - 2) continue;
      const overlaps = placedBoxes.some((b) => !(x1 < b.x0 || x0 > b.x1 || y1 < b.y0 || y0 > b.y1));
      if (!overlaps) {
        placedBoxes.push({ x0, x1, y0, y1 });
        labelCoords.set(s.routeSlug, { ...cand, shortName });
        break;
      }
    }
  }

  const activeStock = hoveredSlug ? valid.find((s) => s.routeSlug === hoveredSlug) : null;

  return (
    <div className="scatter-panel">
      <div className="scatter-head">
        <div>
          <h3 className="scatter-title">체감 순위 vs 실제 주가 4사분면 ({period === "1m" ? "1개월" : period === "6m" ? "6개월" : "3개월"})</h3>
          <div style={{ fontSize: 12, color: "var(--ink-muted)", marginTop: 2 }}>
            점을 클릭하면 오른쪽 내 바스켓에 바로 담거나 뺍니다. 왼쪽 위(체감 선행)일수록 AI 언급 대비 주가가 덜 오른 종목입니다.
          </div>
        </div>
        <div className="scatter-legend">
          <span className="dot-key"><span className="dot-swatch" style={{ background: "#8C5E14" }} />체감 선행 · 미반영</span>
          <span className="dot-key"><span className="dot-swatch" style={{ background: "#135D43" }} />체감 · 주가 동반 강세</span>
          <span className="dot-key"><span className="dot-swatch" style={{ background: "#B8332A" }} />동반 조정</span>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label="GenRank 추천 점수와 주가 수익률 4사분면 산점도">
        {/* Subtle quadrant tints */}
        <rect x={padL} y={padT} width={Math.max(0, zeroX - padL)} height={Math.max(0, midScoreY - padT)} fill="#F4EBD4" fillOpacity="0.42" />
        <rect x={zeroX} y={padT} width={Math.max(0, W - padR - zeroX)} height={Math.max(0, midScoreY - padT)} fill="#E3EFE9" fillOpacity="0.45" />

        {/* Axes & Quadrant Dividers */}
        <line x1={zeroX} y1={padT} x2={zeroX} y2={H - padB} stroke="#141311" strokeWidth="1" strokeDasharray="4 3" />
        <line x1={padL} y1={midScoreY} x2={W - padR} y2={midScoreY} stroke="#B8AF9E" strokeWidth="1" strokeDasharray="4 3" />
        <rect x={padL} y={padT} width={W - padL - padR} height={H - padT - padB} fill="none" stroke="#DCD4C3" strokeWidth="1" />

        {/* Quadrant corner labels */}
        <text x={padL + 8} y={padT + 16} fontSize="11" fontWeight="700" fill="#8C5E14">
          체감 선행 · 주가 미반영
        </text>
        <text x={W - padR - 8} y={padT + 16} textAnchor="end" fontSize="11" fontWeight="700" fill="#135D43">
          체감 · 주가 동반 강세
        </text>
        <text x={padL + 8} y={H - padB - 8} fontSize="10.5" fill="#767064">
          동반 조정
        </text>
        <text x={W - padR - 8} y={H - padB - 8} textAnchor="end" fontSize="10.5" fill="#767064">
          주가 선반영
        </text>

        {/* Axis labels */}
        <text x={padL} y={H - 12} fontSize="10.5" fill="#767064" fontFamily="monospace">
          {minX}%
        </text>
        <text x={zeroX} y={H - 12} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#141311" fontFamily="monospace">
          0% (수익률)
        </text>
        <text x={W - padR} y={H - 12} textAnchor="end" fontSize="10.5" fill="#767064" fontFamily="monospace">
          +{maxX}%
        </text>
        <text x={14} y={H / 2} transform={`rotate(-90 14 ${H / 2})`} textAnchor="middle" fontSize="10.5" fill="#767064">
          GenRank 추천 점수 (로그)
        </text>

        {/* Points */}
        {valid.map((s) => {
          const cx = toX(getRet(s));
          const cy = toY(s.genrankScore);
          const isSelected = selectedSlugs.includes(s.routeSlug);
          const isHovered = hoveredSlug === s.routeSlug;
          const r = isHovered ? 8.5 : isSelected ? 7.2 : 5.4;
          const lbl = labelCoords.get(s.routeSlug);
          return (
            <g
              key={s.routeSlug}
              style={{ cursor: "pointer" }}
              onMouseEnter={() => onHover(s.routeSlug)}
              onMouseLeave={() => onHover(null)}
              onClick={() => onToggle(s.routeSlug)}
            >
              {isSelected && (
                <circle cx={cx} cy={cy} r={r + 3.5} fill="none" stroke="#141311" strokeWidth="1.6" />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill={quadColor(s.quadrant)}
                fillOpacity={isHovered || isSelected ? 0.96 : 0.78}
                stroke="#FFFDF8"
                strokeWidth="1.2"
              />
              {lbl && (
                <text
                  x={lbl.lx}
                  y={lbl.ly}
                  textAnchor={lbl.anchor}
                  fontSize="10.5"
                  fontWeight={isSelected || isHovered ? "700" : "600"}
                  fill="#141311"
                >
                  {lbl.shortName}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {activeStock && (
        <div
          style={{
            marginTop: 8,
            padding: "8px 12px",
            background: "var(--paper)",
            border: "1px solid var(--rule)",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            gap: 8,
            fontSize: 12.5,
          }}
        >
          <span>
            <strong>{activeStock.companyKo}</strong> ({activeStock.ticker}) · {activeStock.primaryCategoryKo} #{activeStock.categoryRank} (점수{" "}
            <span className="num">{activeStock.genrankScore}</span>)
          </span>
          <span className="num">
            {period === "1m" ? "1개월" : period === "6m" ? "6개월" : "3개월"} 수익률{" "}
            <strong className={getRet(activeStock) >= 0 ? "pos" : "neg"}>
              {getRet(activeStock) >= 0 ? "+" : ""}
              {getRet(activeStock)}%
            </strong>{" "}
            · 클릭하여 바스켓 {selectedSlugs.includes(activeStock.routeSlug) ? "제외" : "추가"}
          </span>
        </div>
      )}
    </div>
  );
}
