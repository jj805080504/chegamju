import type { Metadata, Viewport } from "next";
import { SITE_URL, buildHomeMetadata } from "@/lib/seo";
import "./tokens.css";
import "./globals.css";
import "./responsive.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const baseHomeMeta = buildHomeMetadata();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: String(baseHomeMeta.title),
    template: "%s | 체감주 (출처: GenRank.com)",
  },
  description: baseHomeMeta.description,
  openGraph: baseHomeMeta.openGraph,
  twitter: baseHomeMeta.twitter,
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
