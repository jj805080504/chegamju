# 체감주 영수증 (CHEGAMJU RECEIPT)

> **내 일상 소비 영수증을 AI 추천 주식으로 바꿨다면?**  
> **누가 언제 여는가**: 생활 속 소비재·플랫폼 종목에 직접 투자하는 **2030 직장인 개인 투자자**가 **매주 일요일 밤 GenRank 주간 측정 직후 ~ 월요일 오전 8시 50분 장 개장 전**, 내가 평소 돈 쓰는 브랜드의 모회사 주가가 이미 반영됐는지 10초 만에 점검하고 **감열지 모의 체결 영수증**을 인쇄·공유할 때 여는 서비스입니다. (`https://chegamju.vercel.app`)  
> ※ GenRank.com의 AI 추천 순위는 기업의 품질·실적 순위가 아니며, 투자 권유가 아닌 과거 주가·언급 대조 도구입니다.

| 데스크톱 1면 · 영수증 발급기 (1440×900) | 모바일 첫 화면 (375×812 · 0px 넘침) | 모바일 체결 영수증 (375×812) | 동적 영수증 OG (`/api/og?mode=receipt`) |
| :---: | :---: | :---: | :---: |
| ![데스크톱](public/docs/home_desktop.png) | ![모바일 1면](public/docs/home_mobile.png) | ![모바일 영수증](public/docs/mobile_receipt_375.png) | ![동적 OG](public/docs/og_sample.png) |

## 1. 로컬 실행 방법

사전 준비: Node.js 20+ (`npm`) · [GenRank.com API 키](https://www.genrank.com/api-key) (`grk_...`)

```bash
git clone https://github.com/jj805080504/chegamju.git
cd chegamju
npm install
cp .env.example .env.local
# .env.local에 GENRANK_API_KEY=grk_... 입력 (서버 전용, 절대 커밋 금지)
npm run dev                     # 개발 서버 http://localhost:3000
npm run build && npm run start  # 프로덕션 빌드 및 실행
```

## 2. 사용한 GenRank.com API v2 경로 · 캐시 · 빈 결과/지연/오류 처리

모든 API 호출은 서버 전용 `src/lib/genrank.ts`(`import "server-only"`)에서만 실행합니다.

| API 경로 | 용도 |
|---|---|
| `GET /api/v2/runs?language=ko` | 15분 간격 최신 완료 측정 `run.id`·`week_start` 확인 및 새 주간 측정 시 캐시 자동 무효화 |
| `GET /api/v2/categories?language=ko` | 622개 한국어 카테고리 및 상위 리더 브랜드 수집 |
| `GET /api/v2/categories/{key}/rankings?language=ko&limit=30` | 카테고리별 순위·점수 및 전주 대비 변동(`previous_rank`) 조회 |
| `GET /api/v2/categories/{key}/questions?language=ko&limit=10` | 카테고리별 실제 소비자 질문 조회 |
| `GET /api/v2/entities/{id}/overview?language=ko` | 브랜드 등재 카테고리, 4주 추이, 근거 질문, 동시 언급 경쟁사, 인용 출처 조회 |
| `GET /api/v2/questions/{slug}/results?language=ko` | 질문별 6개 AI 답변, 언급 브랜드, 출처 및 모델별 상장사 수익률 대결 |

- **빈 결과·지연·API 오류 화면 처리** (`src/components/StatusStates.tsx`, `src/app/page.tsx`, `src/app/error.tsx`, `src/app/b/[slug]/loading.tsx`):
  - 빈 결과: `EmptyStateBox` 안내 및 필터 초기화 (`/?state=empty#catalog`)
  - 느린 응답/시세 지연: `SlowResponseBanner` 및 동적 상세 로딩(`b/[slug]/loading.tsx`, `/?state=slow`)
  - API 한도 초과(429)·오류: `ApiErrorBanner` 및 `error.tsx` 복구 화면 (`/?state=error`)
- **원문 링크 & 측정 주**: 데이터 옆마다 측정 주와 클릭 가능한 `GenRank 브랜드(/ko-kr/e/...)`, `카테고리(/ko-kr/c/...)`, `질문(/ko-kr/q/...)` 원문 링크를 직접 연결합니다.

## 3. 디자인·모바일(375px) · 페이지별 동적 SEO/OG · 재방문 설계

- **전용 디자인 & 모바일 CSS (`src/app/globals.css:12-107`)**: 경제지 인쇄 바탕 `#f7f3eb`, 감열지 `#fffdf8`, 먹색 `#141311`, 코스피 방어 도장 `#135d43`, 하락 `#b8332a`, 괴리 경보 `#8c5e14` / `Noto Serif KR`·`Noto Sans KR`·`JetBrains Mono` (그라데이션·이모지·유리 상자 0건). `@layer mobile` `@media (max-width: 980px / 720px / 400px)`로 375×812 실측 `scrollWidth 360 <= 375` (가로 넘침 0px, 44px 터치 버튼) 검증.
- **실데이터 역전 발견 & 가정 시뮬레이션**: AI 1~2위 상장사 중 주가 하락 역전 비율, 국내 체감주 vs 코스피 방어력, 6개 AI 질문별 수익률 격차를 도출하고, 영수증에서 보완 1픽 추가 시 수익률 개선폭을 즉시 계산합니다.
- **재방문 & 즉시 행동**: `localStorage` 이전 영수증 대비 평가액 변동 대조 + **매주 월요일 08:40 장 전 알림(`.ics` 캘린더 저장)** + 영수증 PNG 저장(`/api/og?mode=receipt`)·공유 링크(`/basket`)·체크리스트(.md).
- **페이지별 동적 SEO·OG (`src/lib/seo.ts`, `src/app/api/og/route.tsx`)**: 6개 경로(`/`, `/b/[slug]`, `/c/[key]`, `/q/[slug]`, `/basket`, `/methodology`)마다 실시간 수치가 들어간 개별 `title`·`description`·`canonical`·`og:image`를 생성합니다.
