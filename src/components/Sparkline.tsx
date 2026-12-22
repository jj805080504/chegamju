"use client";

import type { DailyPoint } from "@/lib/market";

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
  const W = 340;
  const H = 124;
  const padL = 36;
  const padR = 10;
  const padT = 10;
  const padB = 20;

  if (portfolioSeries.length < 2) {
    return (
      <div style={{ padding: "14px 0", fontSize: 12.5, color: "var(--ink-muted)", textAlign: "center" }}>
        종목을 1개 이상 선택하면 비교 수익률 곡선이 인쇄됩니다.
      </div>
    );
  }

  const allVals = [0, ...portfolioSeries.map((p) => p.pct), ...benchmarkSeries.map((p) => p.pct)];
  const minV = Math.min(...allVals) - 2;
  const maxV = Math.max(...allVals) + 2;
  const span = maxV - minV || 1;

  const toX = (i: number, n: number) => padL + (i / Math.max(1, n - 1)) * (W - padL - padR);
  const toY = (v: number) => padT + ((maxV - v) / span) * (H - padT - padB);

  const zeroY = toY(0);
  const portPts = portfolioSeries
    .map((p, i) => `${toX(i, portfolioSeries.length).toFixed(1)},${toY(p.pct).toFixed(1)}`)
    .join(" ");
  const benchPts = benchmarkSeries
    .map((p, i) => `${toX(i, benchmarkSeries.length).toFixed(1)},${toY(p.pct).toFixed(1)}`)
    .join(" ");

  const lastPort = portfolioSeries[portfolioSeries.length - 1]?.pct ?? 0;
  const portColor = lastPort >= 0 ? "#135D43" : "#B8332A";

  return (
    <div style={{ margin: "10px 0 6px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 11.5,
          color: "var(--ink-muted)",
          marginBottom: 4,
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span style={{ width: 12, height: 2, background: portColor, display: "inline-block" }} />
          내 체감 영수증
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span style={{ width: 12, height: 2, background: "#8C8476", display: "inline-block" }} />
          {benchmarkLabel}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: "100%", height: "auto", display: "block" }}
        role="img"
        aria-label="체감주 영수증 대비 코스피 수익률 비교 곡선"
      >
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
