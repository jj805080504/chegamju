"use client";

import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="container" style={{ paddingTop: 48, paddingBottom: 64 }}>
      <div className="status-banner" data-tone="error" role="alert">
        <div>
          <strong>화면을 불러오는 중 오류가 발생했습니다.</strong>
          <p style={{ margin: "6px 0 0", color: "var(--ink-secondary)" }}>
            {error?.message || "외부 API 응답 지연 또는 일시적 오류입니다. 아래 버튼으로 다시 시도해 주세요."}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" onClick={() => reset()} className="btn-primary" style={{ width: "auto", padding: "0 18px" }}>
            다시 시도
          </button>
          <Link href="/" className="btn-secondary" style={{ width: "auto", padding: "0 16px" }}>
            1면으로 이동
          </Link>
        </div>
      </div>
    </main>
  );
}
