import { ImageResponse } from "next/og";

export const runtime = "edge";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const kicker = (searchParams.get("kicker") || "CHEGAMJU · GENRANK.COM").slice(0, 48);
  const title = (searchParams.get("title") || "체감주").slice(0, 64);
  const sub = (searchParams.get("sub") || "AI가 먼저 부른 소비재 브랜드, 주가는 이미 올랐을까?").slice(0, 110);
  const statLabel = (searchParams.get("statLabel") || "").slice(0, 32);
  const statValue = (searchParams.get("statValue") || "").slice(0, 28);
  const tone = searchParams.get("tone") || "pine";

  const accent = tone === "neg" ? "#B8332A" : tone === "ochre" ? "#8C5E14" : "#135D43";

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          background: "#F7F3EB",
          color: "#141311",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 68px",
          borderTop: "14px solid #141311",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "2px solid #141311",
            paddingBottom: "18px",
            fontSize: "22px",
            fontWeight: 700,
            letterSpacing: "0.06em",
            color: "#49453E",
          }}
        >
          <span>{kicker}</span>
          <span style={{ color: accent }}>출처: GenRank.com</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", margin: "24px 0" }}>
          <div style={{ fontSize: "62px", fontWeight: 900, lineHeight: 1.15, letterSpacing: "-0.03em" }}>
            {title}
          </div>
          <div style={{ fontSize: "30px", color: "#49453E", lineHeight: 1.4 }}>{sub}</div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            borderTop: "2px solid #DCD4C3",
            paddingTop: "22px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <span style={{ fontSize: "20px", color: "#767064" }}>체감주 · 소비재 AI 추천 순위 × 실제 주가 대조표</span>
            <span style={{ fontSize: "18px", color: "#767064" }}>
              AI 추천 순위는 실적·품질 순위가 아니며 투자 권유가 아닙니다.
            </span>
          </div>
          {statValue ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <span style={{ fontSize: "18px", color: "#767064" }}>{statLabel}</span>
              <span style={{ fontSize: "48px", fontWeight: 800, color: accent }}>{statValue}</span>
            </div>
          ) : null}
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
