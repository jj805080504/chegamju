"use client";

import Link from "next/link";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <>
      <SiteHeader weekLabel="연결 확인 중" activeNav="home" />
      <main className="container" style={{ paddingTop: 28, paddingBottom: 48 }}>
        <div className="status-banner" data-tone="error" role="alert">
          <div>
            <strong>GenRank.com API 또는 시세 서버 응답을 불러오지 못했습니다.</strong>
            <p style={{ margin: "4px 0 0", color: "var(--ink-secondary)" }}>
              {error?.message || "일시적 요청 한도 초과(HTTP 429) 또는 네트워크 지연일 수 있습니다. 잠시 후 다시 시도해 주세요."}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={() => reset()}
              className="btn-primary"
              style={{ width: "auto", padding: "0 18px" }}
            >
              다시 시도
            </button>
            <Link href="/methodology" className="btn-secondary" style={{ width: "auto", padding: "0 16px" }}>
              주간 캐시 상태
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter weekLabel="복구 대기" />
    </>
  );
}
