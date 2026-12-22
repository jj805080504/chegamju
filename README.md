# 체감주 영수증 스캐너 (CHEGAMJU RECEIPT)

> **방금 받은 종이 영수증을 찍으면, 그 돈으로 주식을 샀을 때 수익 전표가 인쇄됩니다.**  
> **누가 언제 여는가**: 소비재 종목에 투자하는 **2030 직장인 개인 투자자**가 **일요일 밤~월요일 08:50 장 전**, 종이 영수증·결제 캡처(`Ctrl+V`)를 **브라우저 로컬 OCR(`tesseract.js`, 서버 전송 0바이트)**로 스캔해 **실제 지출 비중 vs GenRank AI 점수 비중 vs 코스피** 3자 전표를 인쇄·공유합니다. (`https://chegamju.vercel.app`)  
> ※ AI 순위는 실적·품질 순위가 아니며 투자 권유가 아닙니다. 출처: [GenRank.com](https://www.genrank.com/ko-kr)

| 데스크톱 OCR 스캔 완료 (1440×900) | 모바일 1면 · 스캐너+영수증 (375×812) | 모바일 OCR 감열지 영수증 (375×812) | 동적 영수증 OG (1200×630) |
| :---: | :---: | :---: | :---: |
| ![데스크톱 OCR](public/docs/home_desktop.png) | ![모바일 1면](public/docs/home_mobile.png) | ![모바일 영수증](public/docs/mobile_receipt_375.png) | ![동적 OG](public/docs/og_sample.png) |

## 1. 로컬 실행 방법

Node.js 20+ · [GenRank.com API 키](https://www.genrank.com/api-key) (`grk_...`) 필요:

```bash
git clone https://github.com/jj805080504/chegamju.git && cd chegamju
npm install
cp .env.example .env.local   # GENRANK_API_KEY=grk_... (서버 전용, 절대 미커밋)
npm run dev                  # http://localhost:3000 (배포: npm run build && npm run start)
```

## 2. 브라우저 로컬 OCR · GenRank API v2 6개 경로 · 안정성

- **로컬 OCR (`ReceiptScanner.tsx`, `receiptParser.ts`)**: 후면 카메라(`capture="environment"`), 사진·드래그·`Ctrl+V`, 카드 문자, **샘플 영수증 1초 OCR**을 기기 내 `tesseract.js`로 처리(서버 전송 0건). `다이소·배달의민족·토스` 등 비상장 소비재는 동일 카테고리 GenRank 상위 상장주(이마트·쿠팡·카카오페이)로 자동 연결합니다.
- **GenRank API v2 (`src/lib/genrank.ts`, `server-only`, 키 노출 0건)**:
  - `GET /api/v2/runs?language=ko` (15분 주기 `run.id`·`week_start` 확인 및 `D-N` 계산)
  - `GET /api/v2/categories?language=ko` · `.../rankings?language=ko&limit=30` · `.../questions?language=ko&limit=10`
  - `GET /api/v2/entities/{id}/overview?language=ko` · `GET /api/v2/questions/{slug}/results?language=ko`
- **빈 결과 · 느린 응답 · 오류 화면 근거**:
  - **빈 결과**: `page.tsx:214`, `StockCatalog.tsx:148` (`/?state=empty#catalog`), `ReceiptScanner.tsx` 미인식 영수증 복구 바
  - **느린 응답**: `page.tsx:205` (`degradedQuotes > 0`), `b/c/q` `loading.tsx`, `/?state=slow`, OCR 24초 타임아웃 폴백
  - **오류**: `src/app/error.tsx` (ISR 1h 보존), `genrank.ts` HTTP 429 백오프 재시도·스냅샷 폴백, `/?state=error`

## 3. 디자인 토큰 · 모바일 375px 반응형 코드 근거

경제지 인쇄면 × 한국 감열지 영수증 (그라데이션·이모지·유리 상자·색 띠 카드 0건). 모바일 `375×812` 첫 화면에 **OCR 스캐너 + 감열지 영수증**이 즉시 배치되며 `scrollWidth <= 375` (가로 넘침 0px, 콘솔 오류 0건).

```css
/* src/app/tokens.css:3-22 */
:root { --paper: #f7f3eb; --paper-bright: #fffdf8; --ink: #141311; --pine: #135d43; --vermilion: #b8332a; --ochre: #8c5e14;
  --font-serif: "Noto Serif KR", serif; --font-sans: "Noto Sans KR", sans-serif; --font-mono: "JetBrains Mono", monospace; }
/* src/app/responsive.css:12-65 (모바일 375px 스캐너·영수증 최상단 + 2x2 버튼 격자) */
@media (max-width: 980px) { .receipt-column { order: -1; } .mobile-only-presets { display: flex; overflow-x: auto; } }
@media (max-width: 720px) { .container { padding: 0 14px; } .scanner-actions { display: grid; grid-template-columns: repeat(2, 1fr); } .desktop-table { display: none; } }
```

## 4. 3자 비중 대조 · 재방문 · 동적 SEO/OG · GenRank 원문 연결

- **실제 지출 vs GenRank AI 점수 vs 코스피**: 스캔 영수증 실제 지출 비중과 실시간 **GenRank 점수 비례(`score_i / Σscore`)** 격차·아메리카노 환산액을 동시 인쇄합니다.
- **재방문**: `다음 새 측정까지 D-N` + `localStorage` 이전 영수증 증감 비교 + **월요일 08:40 알림(`.ics`)**.
- **SEO/OG & 원문**: 6개 경로(`/`, `/b/[slug]`, `/c/[key]`, `/q/[slug]`, `/basket`, `/methodology`) 개별 메타·`/api/og` 생성, 첫 화면에 `genrank.com/ko-kr/e|c|q/...` 217개 원문 링크·측정 주 병기.
