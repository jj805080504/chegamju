# 체감주 영수증 (CHEGAMJU RECEIPT)

> **내 일상 소비 영수증을 AI 추천 주식으로 바꿨다면?**  
> 지금 내가 쓰는 소비재 브랜드(스마트폰·차·은행·통신·라면·쇼핑·OTT·뷰티)를 10초 만에 고르면, 매주 일요일 갱신되는 [GenRank.com](https://www.genrank.com/ko-kr) 한국어 추천 순위와 상장 모회사의 최근 1·3·6개월 실제 주가(코스피 `^KS11` · 나스닥 `^IXIC` 대조)로 **나만의 모의 체결 영수증**을 즉시 인쇄하고 PNG 이미지·공유 URL·장 시작 전 체크리스트로 저장하는 웹 서비스입니다.

- **배포 주소**: `https://chegamju.vercel.app` (Edge ISR 15분 재검증, 초기 로딩 화면 없이 즉시 렌더링)
- **데이터 출처**: [GenRank.com](https://www.genrank.com/ko-kr) API v2 (`language=ko`) + Yahoo Finance 실시간 일별 시세
- **중립 고지**: GenRank.com의 AI 추천 순위는 기업의 품질·매출·실적 순위가 아니며, 이 서비스는 특정 종목의 매수·매도를 권유하지 않는 과거 주가·브랜드 언급 대조 도구입니다.

---

## 1. 실제 화면 — 데스크톱(1440px) · 모바일(375px) · 동적 영수증 OG

| 데스크톱 1면 · 소비 영수증 발급기 (1440×900) | 모바일 첫 화면 (375×812 · 가로 넘침 0px) | 모바일 모의 체결 영수증 (375×812) |
| :---: | :---: | :---: |
| ![데스크톱 1면](public/docs/home_desktop.png) | ![모바일 첫 화면](public/docs/home_mobile.png) | ![모바일 체결 영수증](public/docs/mobile_receipt_375.png) |

| 동적 영수증 공유 카드 (`/api/og?mode=receipt`) | 종목 상세 (`/b/samsung-electronics`) | 질문별 6개 AI 수익률 대결 (`/q/...`) |
| :---: | :---: | :---: |
| ![동적 영수증 OG 이미지](public/docs/og_sample.png) | ![종목 상세](public/docs/brand_desktop.png) | ![질문별 6개 AI 대결](public/docs/question_desktop.png) |

---

## 2. 왜 흔한 순위표·차트 대시보드가 아닌 '소비 영수증 발급기'인가

- **누가 언제 여는가**: 매주 일요일 밤 GenRank 주간 측정 직후 ~ 월요일 오전 8시 50분 장 개장 전, 생활 속에서 자주 쓰는 소비재·플랫폼 종목을 고르기 전 *"내가 쓰는 브랜드의 모회사 주가가 이미 반영되었는지"* 10초 안에 점검하고 친구·커뮤니티와 내 소비 영수증 수익률을 나눠 보고 싶을 때 엽니다.
- **설명 없이 첫 화면에서 바로 실행**: `src/app/page.tsx`는 `export const revalidate = 900` Edge ISR + `unstable_cache`로 즉시 완성된 HTML을 내려주며(`loading.tsx` 차단 화면 없음), 첫 뷰포트 상단에서 바로 **자주 쓰는 12선 / 생활 영수증 프리셋(`자취 직장인`, `가족·신혼`, `체감 선행·괴리 Top 5`, `국내 1위 5선`)**을 눌러 오른쪽 **감열지 모의 체결 영수증**을 실시간으로 인쇄합니다.
- **바로 이어하는 다음 행동 4종**:
  1. **영수증 이미지(PNG) 저장·공유** (`/api/og?mode=receipt&...` 1200×630 전표 PNG 즉시 다운로드)
  2. **영수증 공유 리포트 열기** (`/basket?tickers=...&budget=...&period=...`)
  3. **장 시작 전 주문 체크리스트(.md) 원클릭 복사** (종목별 GenRank 브랜드·카테고리 원문 링크 포함)
  4. **영수증 속 '체감 선행·주가 괴리 1픽' 교차 검증** (네이버 증권 · DART 전자공시 · GenRank 원문 바로가기)
- **다시 찾아올 이유**: 사용자가 발급한 영수증 품목과 투자금이 `localStorage`와 공유 URL에 자동 유지되어, 매주 일요일 새 주간 측정(`run_id`)과 평일 시세가 갱신될 때마다 내 영수증의 순위·수익률 변화를 이어서 추적합니다.

### 이 서비스가 아니면 알 수 없던 실데이터 3가지 발견 (`src/lib/service.ts`)
1. **AI 1~2위 브랜드의 역전 괴리**: GenRank 카테고리 최상위(1~2위) 상장 모회사 중 실제로 최근 3개월 주가가 마이너스인 종목 비율과 최대 괴리 종목을 전수 산출합니다.
2. **국내 AI 상위 34종목 vs 코스피 방어력 & 해외 소비재 격차**: 국내 KRX·코스닥 상위 브랜드 평균 수익률과 같은 기간 코스피(`^KS11`) 대비 초과 방어폭(`+X.X%p`), 해외 상장 소비재 10곳 평균을 나란히 대조합니다.
3. **같은 소비자 질문, AI 서비스별 추천 상장사 수익률 격차**: 실제 질문(`"가성비 좋은 전기차는?"` 등)에 답한 6개 AI(GPT·Claude·Gemini·네이버 AI 등)가 꺼낸 상장 브랜드 바스켓의 실제 3개월 수익률 격차를 계산해 근거 질문 원문과 함께 보여줍니다.

---

## 3. 디자인 시스템과 모바일(375px) 완성도 근거

흔한 AI 생성 화면 장식(보라/파랑 그라데이션, 이모지 아이콘, 유리 상자, 색 띠 카드, 균일한 KPI 숫자 상자 격자)을 일절 배제하고, **경제지 인쇄면(FT Newsprint) × 한국 증권·매장 감열지 영수증(Thermal Paper Receipt)**이라는 이 서비스 전용 시각 문법을 3개의 스타일 파일로 분리해 설계했습니다.

| 설계 항목 | 파일 및 코드 근거 | 적용 내용 |
|---|---|---|
| **전용 색상 토큰** | [`src/app/tokens.css`](src/app/tokens.css) (`L8-L31`) | 인쇄 바탕 `#f7f3eb`, 감열지 `#fffdf8`, 먹색 잉크 `#141311`, 상승·코스피 방어 도장 `#135d43`, 하락 `#b8332a`, 체감 선행 경보 `#8c5e14` (그라데이션·유리 효과 0건) |
| **전용 글꼴 위계** | [`src/app/tokens.css`](src/app/tokens.css) (`L33-L36`) | 제목 명조(`Noto Serif KR` 700/900), 본문 고딕(`Noto Sans KR`), 영수증·수익률 고정폭 숫자(`JetBrains Mono`, `tabular-nums`) |
| **감열지 영수증 디테일** | [`src/app/globals.css`](src/app/globals.css) (`L299-L410`) | SVG 톱니 절취선(`.receipt-edge`), 점선 구분선(`1px dashed`), 기울어진 도장 판정(`.receipt-stamp`), 도트 리더 품목 행 |
| **모바일 375px 대응** | [`src/app/responsive.css`](src/app/responsive.css) (`L1-L185`) | `@media (max-width: 980px)` / `(max-width: 720px)` / `(max-width: 400px)`: 12선 브랜드 2×6 대칭 격자, 최소 `44px` 터치 버튼, 데스크톱 표 → 모바일 카드 자동 전환. **Playwright 375×812 실측 `scrollWidth: 360 <= 375` (가로 넘침 0px), 콘솔 오류 0건** |

---

## 4. 페이지별 동적 SEO 메타데이터 · 공유 그림(og:image) 매트릭스

모든 페이지의 `<title>`, `<meta name="description">`, `<link rel="canonical">`, `og:image`, `twitter:image`를 중앙 빌더 [`src/lib/seo.ts`](src/lib/seo.ts)와 Edge 동적 이미지 라우트 [`src/app/api/og/route.tsx`](src/app/api/og/route.tsx)에서 **해당 주소의 실시간 데이터에 맞춰 개별 생성**합니다. (`robots.ts` 허용, `sitemap.ts` 자동 색인)

| 경로 | 예시 주소 | 메타 생성 코드 | 동적 반영 내용 |
|---|---|---|---|
| 홈 (`/`) | `/` | `src/app/page.tsx` → `buildHomeMetadata()` | 최신 측정 주, 국내 상위 vs 코스피 초과수익(`+X%p`), 편집 OG |
| 브랜드 상세 (`/b/[slug]`) | `/b/samsung-electronics` | `src/app/b/[slug]/page.tsx` → `buildBrandMetadata()` | 기업명·티커, GenRank 최상위 카테고리 `#순위`, 3개월 실주가 `%`, 종목별 OG |
| 카테고리 상세 (`/c/[key]`) | `/c/products-vehicles` | `src/app/c/[key]/page.tsx` → `buildCategoryMetadata()` | 카테고리명, 1위 브랜드, 상장사 3개월 평균 `%`, 카테고리별 OG |
| 질문별 6-AI 대결 (`/q/[slug]`) | `/q/electric-cars-offer-value-money-ko` | `src/app/q/[slug]/page.tsx` → `buildQuestionMetadata()` | 실제 질문 원문, 최고 수익 AI 모델 및 수익률, 질문별 OG |
| 공유 영수증 리포트 (`/basket`) | `/basket?tickers=005930.KS,000270.KS&budget=5000000&period=3m` | `src/app/basket/page.tsx` → `buildBasketMetadata()` | 선택한 종목 목록, 투자금·평가액·코스피 대비 격차, **감열지 영수증 PNG (`mode=receipt`)** |
| 산출 기준 (`/methodology`) | `/methodology` | `src/app/methodology/page.tsx` → `buildMethodologyMetadata()` | API 6개 경로·캐시 구조 설명 및 전용 OG |

---

## 5. 사용한 GenRank.com API v2 경로 및 연결·안정성

모든 GenRank API 호출은 서버 전용 모듈 [`src/lib/genrank.ts`](src/lib/genrank.ts)에서만 실행되며(`import "server-only"`), 브라우저 번들이나 저장소에 API 키를 절대 노출하지 않습니다. 데이터 표시 지점마다 **측정 주**와 함께 해당 **GenRank 브랜드(`/ko-kr/e/...`), 카테고리(`/ko-kr/c/...`), 질문(`/ko-kr/q/...`) 원문 링크**를 병기합니다.

| API 경로 | 호출 위치 | 용도 |
|---|---|---|
| `GET /api/v2/runs?language=ko` | `src/lib/genrank.ts` | 15분 간격 최신 완료 측정 `run.id`·`week_start` 확인, 새 일요일 측정 감지 시 주간 캐시 자동 갱신 |
| `GET /api/v2/categories?language=ko` | `src/lib/service.ts` (`/`, `/basket`) | 한국어 622개 카테고리 및 상위 리더 브랜드 실시간 수집 |
| `GET /api/v2/categories/{key}/rankings?language=ko&limit=30` | `src/lib/service.ts` (`/`, `/c/[key]`) | 카테고리별 순위·점수 및 전주 대비 순위 변동(`previous_rank`) 조회 |
| `GET /api/v2/categories/{key}/questions?language=ko&limit=10` | `src/lib/service.ts` (`/c/[key]`) | 카테고리별 실제 소비자 질문 목록 조회 |
| `GET /api/v2/entities/{id}/overview?language=ko` | `src/lib/service.ts` (`/b/[slug]`) | 등재 카테고리, 4주 추이, 대표 질문, 동시 언급 경쟁사, 인용 출처 조회 |
| `GET /api/v2/questions/{slug}/results?language=ko` | `src/lib/service.ts` (`/`, `/q/[slug]`) | 질문별 6개 AI 답변, 언급 브랜드, 인용 출처 및 모델별 수익률 비교 |

### 주간 캐시 및 오류·지연·빈 결과 처리
- **2단 캐시**: 주간 측정 ID(`${run.id}:${path}`) 기반 서버 메모리 캐시(새 주간 측정 시 자동 비움) + Next.js `unstable_cache` / Edge ISR(`revalidate = 900`)로 콜드 스타트 지연과 API 호출 낭비를 동시에 차단합니다.
- **상태별 안내 화면 검증 경로**:
  - 빈 검색·필터 결과: 안내 상자 + 원클릭 필터 초기화 (`/?state=empty#catalog`)
  - 외부 시세/API 응답 지연: 캐시 우선 표시 지연 배너 (`/?state=slow`)
  - API 한도 초과(429)·통신 오류: 오류 경계(`src/app/error.tsx`) 및 복구 배너 (`/?state=error`)

---

## 6. 로컬 실행 방법

```bash
git clone https://github.com/jj805080504/chegamju.git
cd chegamju
npm install
cp .env.example .env.local
```

`.env.local`에 [GenRank.com API 키](https://www.genrank.com/api-key)를 입력합니다(절대 커밋하지 마세요):
```env
GENRANK_API_KEY=grk_your_real_api_key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

```bash
npm run dev
# 프로덕션 빌드 및 실행
npm run build
npm run start
```

브라우저에서 `http://localhost:3000`을 엽니다.

---

## 7. 사용 도구 및 출처

- **프레임워크**: Next.js 15 (App Router Edge ISR/SSR), React 19, TypeScript
- **데이터 출처**: [GenRank.com API v2](https://www.genrank.com/data/api) (브랜드 추천 순위·질문·인용 출처), Yahoo Finance Chart API (국내외 상장사 시세 및 코스피·나스닥 지수)
- **글꼴**: Google Fonts (`Noto Serif KR`, `Noto Sans KR`, `JetBrains Mono`)
- **AI 활용 범위**: 코드 구조 설계·CSS·SVG 및 리팩터링 보조에 생성형 AI 코딩 도구를 사용했으며, 모든 상장사 매핑 검증, 실데이터 대조, 데스크톱/모바일(375px) 실기기 뷰포트 검수 및 배포 설정은 직접 확인했습니다.
