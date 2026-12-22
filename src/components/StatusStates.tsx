import Link from "next/link";

export function ApiErrorBanner({
  title = "GenRank.com API 또는 시세 서버 응답을 불러오지 못했습니다.",
  detail = "일시적인 요청 한도 초과(HTTP 429) 또는 네트워크 지연일 수 있습니다. 잠시 후 다시 시도하거나 산출 기준 페이지에서 주간 캐시 상태를 확인해 주세요.",
}: {
  title?: string;
  detail?: string;
}) {
  return (
    <div className="status-banner" data-tone="error" role="alert">
      <div>
        <strong>{title}</strong>
        <p style={{ margin: "4px 0 0", color: "var(--ink-secondary)" }}>{detail}</p>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <Link href="/" className="btn-primary" style={{ width: "auto", padding: "0 18px" }}>
          다시 불러오기
        </Link>
        <Link href="/methodology" className="btn-secondary" style={{ width: "auto", padding: "0 16px" }}>
          캐시 상태 확인
        </Link>
      </div>
    </div>
  );
}

export function SlowResponseBanner({
  message,
  showBackLink = false,
}: {
  message: string;
  showBackLink?: boolean;
}) {
  return (
    <div className="status-banner" data-tone="slow" role="status">
      <span>
        <strong>응답 지연 안내:</strong> {message}
      </span>
      {showBackLink && (
        <Link href="/" className="inline-link">
          정상 화면으로 돌아가기
        </Link>
      )}
    </div>
  );
}

export function EmptyStateBox({
  title = "조건에 맞는 상장 브랜드가 없습니다",
  description = "선택한 시장·업종·구간 조건에 해당하는 종목이 없습니다. 필터를 초기화해 전체 44개 상장사를 다시 확인해 보세요.",
  onReset,
  showReloadLink = false,
}: {
  title?: string;
  description?: string;
  onReset?: () => void;
  showReloadLink?: boolean;
}) {
  return (
    <div className="empty-box" role="status">
      <h3 className="empty-title">{title}</h3>
      <p className="empty-desc">{description}</p>
      <div style={{ display: "inline-flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="btn-primary"
            style={{ width: "auto", padding: "0 20px" }}
          >
            필터 전체 초기화
          </button>
        )}
        {showReloadLink && (
          <Link href="/" className="btn-secondary" style={{ width: "auto", padding: "0 20px" }}>
            실제 데이터 보기
          </Link>
        )}
      </div>
    </div>
  );
}
