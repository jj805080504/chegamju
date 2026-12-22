"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  parseReceiptText,
  SAMPLE_RECEIPT_LINES,
  SAMPLE_RECEIPT_TEXT,
  type ReceiptParseResult,
} from "@/lib/receiptParser";

export interface ScanCompletePayload {
  result: ReceiptParseResult;
  source: "ocr" | "sample-ocr" | "text";
  elapsedMs: number;
  ocrExcerpt: string;
}

interface ReceiptScannerProps {
  companyNameBySlug: Record<string, string>;
  tickerBySlug: Record<string, string>;
  onScanComplete: (payload: ScanCompletePayload) => void;
  onClearScan: () => void;
  activeScanSummary: {
    source: "ocr" | "sample-ocr" | "text";
    totalKrw: number;
    brandCount: number;
    elapsedMs: number;
  } | null;
}

/** Draw a crisp, high-contrast Korean POS thermal receipt onto an offscreen canvas for live local OCR demo */
function renderSampleReceiptDataUrl(): string {
  const canvas = document.createElement("canvas");
  canvas.width = 560;
  canvas.height = 680;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // Warm off-white thermal paper base
  ctx.fillStyle = "#fcfaf4";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle paper border
  ctx.strokeStyle = "#d4cbb8";
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

  // Store header
  ctx.fillStyle = "#111111";
  ctx.textAlign = "center";
  ctx.font = "bold 24px Consolas, 'Courier New', monospace";
  ctx.fillText("SEOUL DAILY CARD RECEIPT", canvas.width / 2, 64);
  ctx.font = "16px Consolas, 'Courier New', monospace";
  ctx.fillStyle = "#333333";
  ctx.fillText("CHEGAMJU LOCAL OCR TEST · NO.2026-1223", canvas.width / 2, 92);

  // Dashed divider
  ctx.strokeStyle = "#222222";
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(36, 114);
  ctx.lineTo(canvas.width - 36, 114);
  ctx.stroke();
  ctx.setLineDash([]);

  // Column labels
  ctx.fillStyle = "#111111";
  ctx.font = "bold 17px Consolas, 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.fillText("BRAND / ITEM", 40, 146);
  ctx.textAlign = "right";
  ctx.fillText("AMOUNT (KRW)", canvas.width - 40, 146);

  // Crisp high-contrast line items (high OCR accuracy)
  ctx.font = "bold 20px Consolas, 'Courier New', monospace";
  let y = 194;
  for (const row of SAMPLE_RECEIPT_LINES) {
    ctx.textAlign = "left";
    ctx.fillStyle = "#0e0e0e";
    ctx.fillText(row.label, 40, y);
    ctx.textAlign = "right";
    ctx.fillText(row.amount, canvas.width - 40, y);
    y += 50;
  }

  // Bottom divider + total
  ctx.strokeStyle = "#222222";
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(36, y + 6);
  ctx.lineTo(canvas.width - 36, y + 6);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = "bold 24px Consolas, 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.fillStyle = "#0e0e0e";
  ctx.fillText("TOTAL PAID", 40, y + 48);
  ctx.textAlign = "right";
  ctx.fillText("177,700", canvas.width - 40, y + 48);

  // Barcode strips at bottom
  ctx.fillStyle = "#1c1a17";
  let bx = 92;
  const widths = [4, 2, 6, 2, 3, 5, 2, 4, 2, 6, 3, 2, 5, 2, 4, 3, 6, 2, 3, 4, 2, 5, 3, 2, 4, 6, 2, 3, 5, 2, 4, 2, 6, 3, 4];
  for (let i = 0; i < widths.length; i++) {
    if (i % 2 === 0) ctx.fillRect(bx, y + 74, widths[i], 36);
    bx += widths[i] + 3;
  }

  return canvas.toDataURL("image/png");
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("OCR_TIMEOUT")), ms);
    promise.then(
      (v) => {
        window.clearTimeout(timer);
        resolve(v);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function ReceiptScanner({
  companyNameBySlug,
  tickerBySlug,
  onScanComplete,
  onClearScan,
  activeScanSummary,
}: ReceiptScannerProps) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [scanning, setScanning] = useState(false);
  const [statusLabel, setStatusLabel] = useState("");
  const [progressPct, setProgressPct] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<ReceiptParseResult | null>(null);
  const [rawOcrText, setRawOcrText] = useState("");
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [smsDraft, setSmsDraft] = useState("");

  const runLocalOcr = useCallback(
    async (imageSource: string | File, mode: "ocr" | "sample-ocr") => {
      setScanning(true);
      setScanError(null);
      setShowRawOcr(false);
      setProgressPct(8);
      setStatusLabel(
        mode === "sample-ocr"
          ? "실물 샘플 영수증 렌더링 · 로컬 OCR 시작"
          : "브라우저 로컬 OCR 엔진(tesseract.js) 준비 중"
      );

      let objectUrl: string | null = null;
      if (typeof imageSource === "string") {
        setPreviewUrl(imageSource);
      } else {
        objectUrl = URL.createObjectURL(imageSource);
        setPreviewUrl(objectUrl);
      }

      const startedAt = performance.now();
      let worker: Awaited<ReturnType<typeof import("tesseract.js")["createWorker"]>> | null = null;

      try {
        const { createWorker } = await import("tesseract.js");
        const lang = mode === "sample-ocr" ? "eng" : "kor+eng";
        worker = await withTimeout(
          createWorker(lang, 1, {
            logger: (msg) => {
              if (typeof msg.progress === "number") {
                const pct = Math.max(10, Math.min(99, Math.round(msg.progress * 100)));
                setProgressPct(pct);
                if (msg.status === "recognizing text") {
                  setStatusLabel(`영수증 품목·금액 읽는 중 (${pct}%)`);
                } else {
                  setStatusLabel(`로컬 OCR 언어 모델 준비 중 (${pct}%)`);
                }
              }
            },
          }),
          24000
        );

        const recognized = await withTimeout(worker.recognize(imageSource), 24000);
        const extractedText = recognized.data.text || "";
        const parsed = parseReceiptText(extractedText);
        const elapsedMs = Math.round(performance.now() - startedAt);

        setRawOcrText(extractedText.trim());
        setLastResult(parsed);
        setProgressPct(100);

        if (parsed.items.length === 0) {
          setScanError(
            "이미지에서 상장 소비재 브랜드를 찾지 못했습니다. 글자가 또렷하게 보이도록 다시 찍거나 카드 승인 문자를 붙여넣어 보세요."
          );
        } else {
          onScanComplete({
            result: parsed,
            source: mode,
            elapsedMs,
            ocrExcerpt: extractedText.trim().slice(0, 400),
          });
        }
      } catch (err) {
        const isTimeout = err instanceof Error && err.message === "OCR_TIMEOUT";
        setScanError(
          isTimeout
            ? "로컬 OCR 모델 응답이 지연되었습니다. 네트워크 상태를 확인하거나 아래 '카드 문자 붙여넣기'로 즉시 분석할 수 있습니다."
            : "이미지 OCR 처리 중 오류가 발생했습니다. 다른 영수증 사진을 올리거나 카드 승인 문자를 붙여넣어 주세요."
        );
      } finally {
        if (worker) {
          await worker.terminate().catch(() => {});
        }
        setScanning(false);
      }
    },
    [onScanComplete]
  );

  const handleSampleScan = useCallback(() => {
    const dataUrl = renderSampleReceiptDataUrl();
    if (!dataUrl) return;
    void runLocalOcr(dataUrl, "sample-ocr");
  }, [runLocalOcr]);

  const handleFileSelected = useCallback(
    (file: File | null | undefined) => {
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        setScanError("JPG·PNG·WEBP 등 영수증 이미지 파일만 스캔할 수 있습니다.");
        return;
      }
      void runLocalOcr(file, "ocr");
    },
    [runLocalOcr]
  );

  const handleSmsAnalyze = useCallback(
    (textToParse?: string) => {
      const src = (textToParse ?? smsDraft).trim();
      if (!src) {
        setScanError("카드 결제 문자나 소비 내역을 한 줄 이상 입력해 주세요.");
        return;
      }
      const startedAt = performance.now();
      const parsed = parseReceiptText(src);
      const elapsedMs = Math.max(1, Math.round(performance.now() - startedAt));
      setPreviewUrl(null);
      setRawOcrText(src);
      setLastResult(parsed);

      if (parsed.items.length === 0) {
        setScanError("붙여넣은 문장에서 상장 소비재 브랜드를 찾지 못했습니다. (예: 스타벅스 6,500원, 쿠팡 48,900원)");
        return;
      }
      setScanError(null);
      setSmsOpen(false);
      onScanComplete({
        result: parsed,
        source: "text",
        elapsedMs,
        ocrExcerpt: src.slice(0, 400),
      });
    },
    [smsDraft, onScanComplete]
  );

  // Global Ctrl+V screenshot paste support anywhere on page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void runLocalOcr(blob, "ocr");
            return;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [runLocalOcr]);

  function handleReset() {
    setPreviewUrl(null);
    setLastResult(null);
    setRawOcrText("");
    setScanError(null);
    setShowRawOcr(false);
    setProgressPct(0);
    onClearScan();
  }

  return (
    <section
      className="scanner-box"
      data-dragging={dragActive}
      aria-label="실물 영수증 로컬 OCR 스캐너"
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        const file = e.dataTransfer.files?.[0];
        if (file) handleFileSelected(file);
      }}
    >
      {/* Hidden native inputs: rear camera on mobile + gallery/screenshot picker */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: "none" }}
        aria-label="카메라로 종이 영수증 촬영"
        onChange={(e) => {
          handleFileSelected(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        aria-label="영수증 사진 또는 결제 캡처 업로드"
        onChange={(e) => {
          handleFileSelected(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <div className="scanner-top">
        <div className="scanner-copy">
          <div className="scanner-kicker">
            <span>ON-DEVICE RECEIPT OCR</span>
            <span className="scanner-privacy-tag">브라우저 로컬 처리 · 서버 전송 0바이트</span>
          </div>
          <div className="scanner-headline">
            방금 받은 종이 영수증·결제 캡처(Ctrl+V)를 올리면 <strong>실제 지출액 그대로</strong> 주식 수익 전표로 환산합니다
          </div>
        </div>

        <div className="scanner-actions">
          <button
            type="button"
            className="scan-btn scan-btn-primary"
            disabled={scanning}
            onClick={handleSampleScan}
          >
            {scanning ? "로컬 OCR 스캔 중..." : "샘플 영수증 1초 스캔"}
          </button>
          <button
            type="button"
            className="scan-btn scan-btn-dark"
            disabled={scanning}
            onClick={() => cameraInputRef.current?.click()}
          >
            카메라 찍기
          </button>
          <button
            type="button"
            className="scan-btn scan-btn-outline"
            disabled={scanning}
            onClick={() => fileInputRef.current?.click()}
          >
            사진·캡처 올리기
          </button>
          <button
            type="button"
            className="scan-btn scan-btn-text"
            disabled={scanning}
            aria-expanded={smsOpen}
            onClick={() => setSmsOpen((v) => !v)}
          >
            {smsOpen ? "문자 입력 닫기 ▲" : "카드 문자 붙여넣기 ▾"}
          </button>
        </div>
      </div>

      {/* Collapsible card-SMS / payment history quick paste */}
      {smsOpen && (
        <div className="scanner-sms-drawer">
          <textarea
            className="scanner-textarea"
            rows={4}
            value={smsDraft}
            onChange={(e) => setSmsDraft(e.target.value)}
            placeholder={"예)\n스타벅스 아메리카노 6,500원\n쿠팡 로켓배송 48,900원\n배달의민족 야식 24,000원"}
            aria-label="카드 결제 문자 또는 지출 내역 붙여넣기"
          />
          <div className="scanner-sms-foot">
            <button
              type="button"
              className="preset-btn"
              onClick={() => {
                setSmsDraft(SAMPLE_RECEIPT_TEXT);
                handleSmsAnalyze(SAMPLE_RECEIPT_TEXT);
              }}
            >
              샘플 카드 문자 채우고 즉시 분석
            </button>
            <button type="button" className="scan-btn scan-btn-primary" onClick={() => handleSmsAnalyze()}>
              내역 분석해 영수증 인쇄 →
            </button>
          </div>
        </div>
      )}

      {/* Live scanning progress OR completed scan tray */}
      {(scanning || (lastResult && lastResult.items.length > 0 && activeScanSummary)) && (
        <div className="scan-result-tray" role="status" aria-live="polite">
          {previewUrl && (
            <div className="scan-preview-wrap" data-scanning={scanning}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt="스캔한 영수증 미리보기" className="scan-preview-img" />
              {scanning && <div className="scan-laser" aria-hidden="true" />}
            </div>
          )}

          <div className="scan-result-body">
            {scanning ? (
              <div>
                <div className="scan-status-row">
                  <strong style={{ color: "var(--pine)" }}>{statusLabel}</strong>
                  <span className="num" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                    {progressPct}%
                  </span>
                </div>
                <div className="scan-progress-track" aria-hidden="true">
                  <div className="scan-progress-fill" style={{ width: `${progressPct}%` }} />
                </div>
                <div style={{ fontSize: 11.5, color: "var(--ink-muted)", marginTop: 6 }}>
                  영수증 이미지는 외부 서버로 전송되지 않으며 브라우저 메모리 안에서만 텍스트를 추출합니다.
                </div>
              </div>
            ) : (
              lastResult &&
              activeScanSummary && (
                <>
                  <div className="scan-status-row">
                    <div>
                      <strong style={{ color: "var(--pine)" }}>
                        {activeScanSummary.source === "text" ? "결제 문자 분석 완료" : "로컬 OCR 스캔 완료"}
                      </strong>{" "}
                      <span className="num" style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                        · {activeScanSummary.brandCount}개 종목 · 총 {activeScanSummary.totalKrw.toLocaleString("ko-KR")}원 추출 (
                        {(activeScanSummary.elapsedMs / 1000).toFixed(2)}s)
                      </span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      {rawOcrText && (
                        <button
                          type="button"
                          className="inline-link"
                          style={{ background: "none", border: "none", padding: 0, cursor: "pointer", fontSize: 11.5 }}
                          onClick={() => setShowRawOcr((v) => !v)}
                        >
                          {showRawOcr ? "OCR 원문 숨기기" : "OCR 원문 확인"}
                        </button>
                      )}
                      <button
                        type="button"
                        className="chip-remove"
                        style={{ fontSize: 12, textDecoration: "underline" }}
                        onClick={handleReset}
                      >
                        스캔 초기화
                      </button>
                    </div>
                  </div>

                  <div className="scan-chips">
                    {lastResult.items.map((it) => {
                      const co = companyNameBySlug[it.routeSlug];
                      const tk = tickerBySlug[it.routeSlug];
                      if (!co) return null;
                      return (
                        <span key={it.routeSlug} className="scan-chip">
                          <strong>{co}</strong>
                          <span className="num" style={{ color: "var(--pine)" }}>
                            {it.amountKrw.toLocaleString("ko-KR")}원
                          </span>
                          {tk && (
                            <span className="num" style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>
                              {tk}
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>

                  {lastResult.unlistedBrands.length > 0 && (
                    <div className="scan-unlisted-note">
                      <strong>비상장 브랜드 자동 연결:</strong>{" "}
                      {lastResult.unlistedBrands
                        .map((u) => `${u.keyword} (${u.reason})`)
                        .join(" · ")}
                    </div>
                  )}

                  {showRawOcr && rawOcrText && (
                    <pre className="scan-raw-pre">{rawOcrText}</pre>
                  )}
                </>
              )
            )}
          </div>
        </div>
      )}

      {/* Graceful empty-scan or error recovery */}
      {scanError && !scanning && (
        <div className="scan-error-bar" role="alert">
          <span>{scanError}</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            <button type="button" className="preset-btn" onClick={() => fileInputRef.current?.click()}>
              다른 사진 선택
            </button>
            <button type="button" className="preset-btn" onClick={() => setSmsOpen(true)}>
              카드 문자 붙여넣기
            </button>
            <button type="button" className="preset-btn" onClick={handleSampleScan}>
              샘플 영수증 체험
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
