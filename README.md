# 체감주 영수증 (CHEGAMJU RECEIPT)

> **내 일상 소비 영수증을 AI 추천 주식으로 바꿨다면?**  
> 매주 일요일 밤~월요일 장 시작 전, 생활 속에서 자주 쓰는 소비재 브랜드를 고르면 [GenRank.com](https://www.genrank.com/ko-kr) 한국어 추천 순위와 상장 모회사의 1·3·6개월 실제 주가(코스피 `^KS11`·나스닥 `^IXIC`)로 **감열지 모의 체결 영수증**을 즉시 인쇄하는 서비스입니다. (`https://chegamju.vercel.app`)
> ※ GenRank.com의 AI 추천 순위는 기업의 품질·실적 순위가 아니며, 본 서비스는 투자 권유가 아닌 과거 주가·언급 대조 도구입니다.

| 데스크톱 1면 · 소비 영수증 발급기 (1440×900) | 모바일 첫 화면 (375×812 · 가로 넘침 0px) | 모바일 체결 영수증 (375×812) | 동적 영수증 OG (`/api/og?mode=receipt`) |
| :---: | :---: | :---: | :---: |
| ![데스크톱](public/docs/home_desktop.png) | ![모바일 1면](public/docs/home_mobile.png) | ![모바일 영수증](public/docs/mobile_receipt_375.png) | ![동적 OG](public/docs/og_sample.png) |

---

## 1. 로컬 실행 방법

사전 준비: Node.js 20+ (`npm`) 및 [GenRank.com API 키](https://www.genrank.com/api-key) (`grk_...`)

```bash
git clone https://github.com/jj805080504/chegamju.git
cd chegamju
npm install
cp .env.example .env.local
```

`.env.local`에 서버 전용 API 키 입력 (저장소·브라우저 절대 미노출):
```env
GENRANK_API_KEY=grk_your_api_key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

```bash
npm run dev       # 개발 서버 (http://localhost:3000)
npm run build && npm run start  # 프로덕션 빌드 및 실행
```

---

## 2. 사용한 GenRank.com API v2 경로 · 캐시 · 오류/빈 결과 처리

모든 호출은 서버 전용 `src/lib/genrank.ts`(`import "server-only"`)에서만 수행합니다.

| API 경로 | 용도 |
|---|---|
| `GET /api/v2/runs?language=ko` | 15분 간격 최신 완료 주간 측정 `run.id`·`week_start` 확인 및 주간 캐시 자동 갱신 |
| `GET /api/v2/categories?language=ko` | 622개 한국어 카테고리 및 상위 리더 브랜드 실시간 수집 |
| `GET /api/v2/categories/{key}/rankings?language=ko&limit=30` | 카테고리별 순위·점수 및 전주 대비 변동(`previous_rank`) 조회 |
| `GET /api/v2/categories/{key}/questions?language=ko&limit=10` | 카테고리별 실제 소비자 질문 조회 |
| `GET /api/v2/entities/{id}/overview?language=ko` | 브랜드 등재 카테고리, 4주 추이, 근거 질문, 동시 언급 경쟁사, 인용 출처 조회 |
| `GET /api/v2/questions/{slug}/results?language=ko` | 질문별 6개 AI 답변, 언급 브랜드, 출처 및 모델별 상장사 수익률 비교 |

- **주간 캐시 & 즉시 응답**: `${run.id}:${path}` 주간 메모리 캐시(새 일요일 측정 시 자동 무효화) + Edge ISR(`revalidate = 900`, `unstable_cache`)로 초기 로딩 화면 없이 즉시 렌더링합니다.
- **빈 결과 · 느린 응답 · API 오류 화면 처리** (`src/app/page.tsx`, `src/app/error.tsx`, `src/components/ReceiptStudio.tsx`):
  - 빈 결과: 안내 상자 + 원클릭 필터 초기화 (`/?state=empty#catalog`)
  - 느린 응답 / 시세 지연: 캐시 우선 표시 지연 배너 (`/?state=slow`, `degradedQuotes > 0`)
  - API 오류 / 한도 초과(429): 오류 복구 배너 + 재시도 (`/?state=error`, `src/app/error.tsx`)
- **원문 출처 연결**: 모든 데이터 옆에 측정 주와 함께 `GenRank 브랜드(/ko-kr/e/...)`, `GenRank 카테고리(/ko-kr/c/...)`, `GenRank 질문(/ko-kr/q/...)` 원문 링크를 표시합니다.

---

## 3. 영수증 발급기 핵심 흐름 & 다시 찾아올 이유

- **흔한 순위표·차트 탈피**: 일상 소비 12선·생활 프리셋(`자취 직장인`, `가족·신혼`, `체감 선행·괴리 Top 5`) 선택 → **감열지 모의 체결 영수증** 즉시 인쇄 → **가정 시뮬레이션(영수증 보완 1픽 추가 시 수익률 개선폭)** · **영수증 PNG 저장(`/api/og?mode=receipt`)** · **공유 리포트(`/basket`)** · **장 전 체크리스트(.md)** · **네이버증권/DART 교차 검증**으로 이어집니다.
- **다시 찾아올 이유**: 발급한 영수증 품목·평가액이 브라우저(`localStorage`)에 저장되어 다음 일요일 측정 후 재방문 시 **이전 저장 대비 평가액 변동**을 자동 대조하며, 영수증 하단의 **매주 월요일 08:40 장 전 알림(`.ics` 캘린더 저장)**으로 주간 점검을 이어갈 수 있습니다.
- **이 서비스만의 실데이터 발견**: (1) AI 1~2위 브랜드 중 3개월 주가 하락 괴리 비율, (2) 국내 상위 34개 상장사 vs 코스피 방어력 및 해외 소비재 격차, (3) 동일 질문에서 6개 AI별 추천 상장사 3개월 수익률 격차.

---

## 4. 디자인·모바일(375px) & 페이지별 동적 SEO/OG 근거

- **전용 디자인 토큰 (`src/app/tokens.css`)**: 경제지 인쇄 바탕 `#f7f3eb`, 감열지 `#fffdf8`, 먹색 `#141311`, 코스피 방어 도장 `#135d43`, 하락 `#b8332a`, 괴리 경보 `#8c5e14` / `Noto Serif KR`·`Noto Sans KR`·`JetBrains Mono` (그라데이션·이모지·유리 상자 0건).
- **모바일 375px 전용 반응형 (`src/app/responsive.css`)**: `@media (max-width: 980px / 720px / 400px)`로 2×6 대칭 터치 격자(`>=44px`), 감열지 영수증 단독 정렬, 데스크톱 표 → 모바일 카드 전환. Playwright 375×812 실측 `scrollWidth: 360 <= 375` (가로 넘침 0px, 콘솔 오류 0건).
- **페이지별 동적 SEO·OG (`src/lib/seo.ts`, `src/app/api/og/route.tsx`)**: 6개 경로(`/`, `/b/[slug]`, `/c/[key]`, `/q/[slug]`, `/basket`, `/methodology`) 모두 실시간 수치(순위·수익률·종목명)를 반영한 개별 `title`·`meta description`·`canonical`·`og:image`를 생성합니다. (`robots.ts` 색인 허용, `sitemap.ts` 제공)
