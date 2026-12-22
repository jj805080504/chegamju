# 체감주 영수증 (CHEGAMJU RECEIPT)

> **내 일상 소비 영수증을 AI 추천 주식으로 바꿨다면?**  
> **누가 언제 여는가**: 생활 속 소비재·플랫폼 종목에 직접 투자하는 **2030 직장인 개인 투자자**가 **매주 일요일 밤 GenRank 측정 직후~월요일 08:50 장 시작 전**, 내가 쓰는 브랜드의 모회사 주가가 이미 반영됐는지 10초 만에 점검하고 **감열지 모의 체결 영수증**을 인쇄·공유하는 서비스입니다. (`https://chegamju.vercel.app`)  
> ※ AI 추천 순위는 실적·품질 순위가 아니며 투자 권유가 아닌 과거 주가 대조 도구입니다. 출처: [GenRank.com](https://www.genrank.com/ko-kr)

| 데스크톱 1면 (1440×900) | 모바일 1면 (375×812 · 0px 넘침) | 모바일 감열지 영수증 (375×812) | 동적 영수증 OG (1200×630) |
| :---: | :---: | :---: | :---: |
| ![데스크톱](public/docs/home_desktop.png) | ![모바일 1면](public/docs/home_mobile.png) | ![모바일 영수증](public/docs/mobile_receipt_375.png) | ![동적 OG](public/docs/og_sample.png) |

## 1. 로컬 실행 방법

사전 준비: Node.js 20+ (`npm`) · [GenRank.com API 키](https://www.genrank.com/api-key) (`grk_...`)

```bash
git clone https://github.com/jj805080504/chegamju.git
cd chegamju
npm install
cp .env.example .env.local   # GENRANK_API_KEY=grk_... (서버 전용, 절대 미커밋)
npm run dev                  # 개발 서버 http://localhost:3000
npm run build && npm run start
```

## 2. 사용한 GenRank.com API v2 경로 · 주간 캐시 · 안정성

서버 전용 `src/lib/genrank.ts`(`import "server-only"`)에서 6개 경로 호출, 키 저장소·화면 노출 0건:
- `GET /api/v2/runs?language=ko` — 15분 간격 최신 주간 `run.id`·`week_start` 확인, 새 주간 측정 감지 시 캐시 자동 갱신 및 `다음 새 측정까지 D-N` 계산
- `GET /api/v2/categories?language=ko` — 622개 한국어 카테고리·리더 브랜드 수집 (`cachedByRunWithFallback` 이전 스냅샷 폴백 지원)
- `GET /api/v2/categories/{key}/rankings?language=ko&limit=30` · `.../questions?language=ko&limit=10`
- `GET /api/v2/entities/{id}/overview?language=ko` · `GET /api/v2/questions/{slug}/results?language=ko`

**빈 결과 · 느린 응답 · API 오류 화면 처리 근거**:
- **빈 결과**: `src/app/page.tsx:214` (`stocks.length === 0`) 및 `src/components/StockCatalog.tsx:148` (`filtered.length === 0`, `/?state=empty#catalog` 원클릭 필터 초기화)
- **느린 응답**: `src/app/page.tsx:205` (`degradedQuotes > 0`), `src/app/b/[slug]/loading.tsx` · `c/[key]/loading.tsx` · `q/[slug]/loading.tsx`, `/?state=slow` 주간 캐시 우선 안내
- **API 오류**: `src/app/error.tsx` (ISR stale-while-revalidate 보존 + 복구 버튼), `src/lib/genrank.ts` HTTP 429 자동 백오프 재시도·스냅샷 폴백, `/?state=error` 재시도 배너

## 3. 디자인 토큰 · 모바일 375px 반응형 코드 근거

경제지 인쇄면 × 한국 감열지 영수증 전용 디자인 (그라데이션·이모지·유리 상자·색 띠 카드 0건). 모바일 `375×812` 첫 화면(`y=304px`)에 감열지 영수증과 빠른 프리셋이 즉시 나타나며 Playwright 실측 `scrollWidth: 360 <= 375` (가로 넘침 0px, 콘솔 오류 0건).

```css
/* src/app/tokens.css:3-22 */
:root { --paper: #f7f3eb; --paper-bright: #fffdf8; --ink: #141311; --pine: #135d43; --vermilion: #b8332a; --ochre: #8c5e14;
  --font-serif: "Noto Serif KR", serif; --font-sans: "Noto Sans KR", sans-serif; --font-mono: "JetBrains Mono", monospace; }
/* src/app/responsive.css:12-62 (모바일 375px 영수증 최상단 + 2x6 대칭 터치 격자) */
@media (max-width: 980px) { .receipt-column { order: -1; } .mobile-only-presets { display: grid; grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 720px) { .container { padding: 0 14px; } .brand-ticket { min-height: 48px; } .desktop-table { display: none; } }
```

## 4. 재방문 장치 · 동적 SEO/OG · GenRank 원문 연결

- **재방문 & GenRank 점수 가중 배분**: 영수증의 종목별 투자 비중과 최종 수익률을 실시간 **GenRank API 추천 점수 비례 가중치(`score_i / Σscore`)**로 직접 산출하며(균등 배분 전환·수익률 격차 즉시 대조), 상단·영수증 `다음 새 측정까지 D-N` 카운트다운 + `localStorage` 이전 영수증 대비 평가액 비교 + **매주 월요일 08:40 알림(`.ics` 캘린더 저장)**을 제공합니다.
- **페이지별 동적 SEO·OG (`src/lib/seo.ts`, `/api/og`)**: 6개 경로(`/`, `/b/[slug]`, `/c/[key]`, `/q/[slug]`, `/basket`, `/methodology`)마다 실시간 수치 반영 `title`·`description`·`canonical`·`og:image` 생성.
- **클릭 가능 원문 링크**: 첫 화면 HTML에 `genrank.com/ko-kr/e/...`(브랜드 95건)·`/c/...`(카테고리 113건)·`/q/...`(질문 9건) 총 217개 원문 링크와 측정 주를 병기합니다.
