import type { Metadata, Viewport } from "next";
import "./globals.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://chegamju.vercel.app";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "체감주 — AI가 먼저 부른 소비재 브랜드, 주가는 이미 올랐을까?",
    template: "%s | 체감주 (출처: GenRank.com)",
  },
  description:
    "매주 측정되는 GenRank.com 한국어 브랜드 추천 순위와 코스피·나스닥 실제 주가를 대조하고, 내 투자금으로 모의 포트폴리오 수익률을 검증합니다.",
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "체감주",
    title: "체감주 — AI가 먼저 부른 소비재 브랜드, 주가는 이미 올랐을까?",
    description:
      "GenRank.com 주간 브랜드 추천 순위와 실제 KRX·해외 상장사 주가의 괴리를 확인하고 내 바스켓을 백테스트합니다.",
    images: [{ url: "/api/og?title=%EC%B2%B4%EA%B0%90%EC%A3%BC&sub=AI%EA%B0%80%20%EB%A8%BC%EC%A0%80%20%EB%B6%80%EB%A5%B8%20%EC%86%8C%EB%B9%84%EC%9E%AC%20%EB%B8%8C%EB%9E%9C%EB%93%9C%2C%20%EC%A3%BC%EA%B0%80%EB%8A%94%20%EC%9D%B4%EB%AF%B8%20%EC%98%AC%EB%9E%90%EC%9D%84%EA%B9%8C%3F", width: 1200, height: 630 }],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
