import { ImageResponse } from "next/og";

export const runtime = "edge";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") || "editorial";
  const kicker = (searchParams.get("kicker") || "CHEGAMJU · GENRANK.COM").slice(0, 56);
  const title = (searchParams.get("title") || "체감주 영수증").slice(0, 64);
  const sub = (searchParams.get("sub") || "내 일상 소비 브랜드를 주식으로 샀다면?").slice(0, 110);
  const statLabel = (searchParams.get("statLabel") || "").slice(0, 36);
  const statValue = (searchParams.get("statValue") || "").slice(0, 28);
  const tone = searchParams.get("tone") || "pine";

  const accent = tone === "neg" ? "#B8332A" : tone === "ochre" ? "#8C5E14" : "#135D43";

  if (mode === "receipt") {
    const itemsRaw = (searchParams.get("items") || "")
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);
    const displayItems =
      itemsRaw.length > 0 ? itemsRaw : ["삼성전자", "기아", "KB금융", "삼양식품", "NAVER"];
    const budget = (searchParams.get("budget") || "500만 원").slice(0, 24);
    const finalValue = (searchParams.get("finalValue") || "").slice(0, 24);
    const alpha = (searchParams.get("alpha") || "").slice(0, 24);

    return new ImageResponse(
      (
        <div
          style={{
            width: "1200px",
            height: "630px",
            background: "#EFE9DC",
            color: "#141311",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "42px 58px",
            borderTop: "12px solid #141311",
            fontFamily: "sans-serif",
          }}
        >
          {/* LEFT EDITORIAL SUMMARY */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              width: "540px",
              height: "520px",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <span style={{ fontSize: "18px", fontWeight: 700, letterSpacing: "0.06em", color: "#49453E" }}>
                {kicker}
              </span>
              <span style={{ fontSize: "41px", fontWeight: 900, lineHeight: 1.22, letterSpacing: "-0.03em" }}>
                {title}
              </span>
              <span style={{ fontSize: "24px", color: "#49453E", lineHeight: 1.45 }}>{sub}</span>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                borderTop: "2px solid #CFC6B4",
                paddingTop: "18px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                <span style={{ fontSize: "20px", fontWeight: 700, color: accent }}>출처: GenRank.com</span>
                <span style={{ fontSize: "18px", color: "#767064" }}>× Yahoo Finance 실주가</span>
              </div>
              <span style={{ fontSize: "16px", color: "#767064" }}>
                AI 추천 순위는 실적·품질 순위가 아니며 투자 권유가 아닙니다.
              </span>
            </div>
          </div>

          {/* RIGHT THERMAL RECEIPT SLIP */}
          <div
            style={{
              width: "500px",
              height: "530px",
              background: "#FFFDF8",
              border: "2px solid #141311",
              padding: "28px 32px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                borderBottom: "2px solid #141311",
                paddingBottom: "14px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "14px",
                  color: "#767064",
                  fontWeight: 700,
                }}
              >
                <span>CHEGAMJU ORDER RECEIPT</span>
                <span>모의 체결 전표</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ fontSize: "20px", color: "#49453E" }}>{`원금 ${budget} →`}</span>
                <span style={{ fontSize: "38px", fontWeight: 900, color: accent }}>
                  {finalValue || statValue || budget}
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "4px" }}>
                <span style={{ fontSize: "22px", fontWeight: 800, color: accent }}>
                  {`수익률 ${statValue || "—"}`}
                </span>
                {alpha ? (
                  <span
                    style={{
                      fontSize: "16px",
                      fontWeight: 800,
                      color: alpha.startsWith("-") ? "#B8332A" : "#135D43",
                      border: `2px solid ${alpha.startsWith("-") ? "#B8332A" : "#135D43"}`,
                      padding: "3px 10px",
                    }}
                  >
                    {`코스피 대비 ${alpha}`}
                  </span>
                ) : null}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "10px",
                padding: "12px 0",
              }}
            >
              {displayItems.map((item, i) => (
                <div
                  key={`${item}-${i}`}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "18px",
                    borderBottom: "1px solid #DCD4C3",
                    paddingBottom: "6px",
                  }}
                >
                  <span style={{ fontWeight: 700 }}>{`${String(i + 1).padStart(2, "0")}. ${item}`}</span>
                  <span style={{ color: "#767064", fontSize: "15px" }}>균등 배분</span>
                </div>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                borderTop: "2px solid #141311",
                paddingTop: "12px",
                fontSize: "14px",
                color: "#767064",
              }}
            >
              <span>CHEGAMJU.VERCEL.APP</span>
              <span>DATA: GENRANK.COM</span>
            </div>
          </div>
        </div>
      ),
      { width: 1200, height: 630 }
    );
  }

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
          <div style={{ fontSize: "60px", fontWeight: 900, lineHeight: 1.16, letterSpacing: "-0.03em" }}>{title}</div>
          <div style={{ fontSize: "29px", color: "#49453E", lineHeight: 1.4 }}>{sub}</div>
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
            <span style={{ fontSize: "20px", color: "#767064" }}>체감주 영수증 · 소비재 AI 추천 순위 × 실제 주가 대조</span>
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
    { width: 1200, height: 630 }
  );
}
