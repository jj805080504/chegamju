# 체감주 (CHEGAMJU)

> **AI가 먼저 부른 소비재 브랜드, 주가는 이미 올랐을까?**  
> 매주 일요일 갱신되는 [GenRank.com](https://www.genrank.com/ko-kr) 한국어 브랜드 추천 순위와 상장 모회사의 최근 1·3·6개월 실제 주가를 코스피(`^KS11`)·나스닥(`^IXIC`)과 대조하고, 내 투자금으로 모의 바스켓 수익률을 검증하는 웹 서비스입니다.

- **출처**: [GenRank.com](https://www.genrank.com/ko-kr) API v2 (`language=ko`) + Yahoo Finance 실시간 주가 시계열
- **중립 고지**: GenRank.com의 AI 추천 순위는 기업의 품질·매출·실적 순위가 아니며, 이 서비스는 특정 종목의 매수·매도를 권유하지 않는 과거 주가·언급 대조 도구입니다.

---

## 1. 누가 언제 여는 서비스인가

- **사용자**: 생활 속에서 익숙한 소비재·가전·자동차·플랫폼·금융 종목을 직접 고르는 개인 투자자
- **여는 순간**: 매주 **일요일 밤 GenRank 주간 측정 직후 ~ 월요일 오전 8시 50분 장 개장 전**, 사람들이 AI에게 물었을 때 먼저 꺼내는 브랜드의 모회사 주가가 이미 반영되었는지 30초 안에 점검할 때
- **다시 찾는 이유**: 매주 일요일 새 주간 측정 ID(`run_id`)와 평일 실시간 주가가 갱신되며, 사용자가 담아둔 모의 바스켓이 브라우저(`localStorage`)와 공유 URL(`/basket?tickers=...`)에 유지됩니다.

---

## 2. 핵심 기능과 바로 이어하는 다음 행동

1. **44개 국내외 상장사 체감-주가 4사분면 대조 (`/`)**
   - GenRank 한국어 상위 브랜드 44개 상장 모회사(국내 KRX·코스닥 34곳 + 해외 상장 10곳)의 추천 점수·순위와 실제 1·3·6개월 수익률을 4사분면(`체감 선행 · 주가 미반영`, `체감 · 주가 동반 강세`, `주가 선반영`, `동반 조정`)으로 분류합니다.
   - 점을 클릭하거나 표에서 **+ 담기**를 누르면 오른쪽 모의 바스켓 수익률과 코스피 대비 초과수익 곡선이 즉시 다시 계산됩니다.
2. **내 투자금 모의 바스켓 백테스트 & 공유 리포트 (`/basket`)**
   - 투자금(100만 / 500만 / 1,000만 원), 기간(1·3·6개월), 종목 조합을 바꾸고 공유 URL을 복사하거나 **장 시작 전 리서치 메모(.md)**를 원클릭으로 복사해 노션·증권사 메모에 붙여넣을 수 있습니다.
3. **개별 브랜드·카테고리·질문별 심층 페이지 (`/b/[slug]`, `/c/[key]`, `/q/[slug]`)**
   - **종목 상세(`/b/[slug]`)**: 등재 카테고리 목록, 4주 GenRank 순위 추이, AI가 언급한 대표 질문, 동시 언급된 경쟁 상장사의 실제 주가, 인용 출처 도메인, 네이버 증권·DART 전자공시·GenRank 원문 바로가기 제공
   - **카테고리 상세(`/c/[key]`)**: 전주 대비 순위 변동(`previous_rank → rank`)과 상장 모회사 실주가 대조 + 해당 카테고리 상장사 원클릭 바스켓 연결
   - **질문별 6개 AI 수익률 대결(`/q/[slug]`)**: 특정 질문에 답한 6개 AI 서비스(GPT-6 Luna, Claude, Gemini, 네이버 AI 브리핑·AI탭, 구글 AI 개요)별 추천 상장사 바스켓의 실제 3개월 수익률 비교

---

## 3. 화면 구성 (데스크톱 1440px · 모바일 375px)

| 1면 체감-주가 대조표 (1440px) | 모바일 카드 뷰 (375px) |
| :---: | :---: |
| ![데스크톱 1면](public/docs/home_desktop.png) | ![모바일 1면](public/docs/home_mobile.png) |

| 종목 상세 (`/b/samsung-electronics`) | 질문별 6개 AI 수익률 대결 (`/q/...`) |
| :---: | :---: |
| ![종목 상세](public/docs/brand_desktop.png) | ![질문별 6개 AI 대결](public/docs/question_desktop.png) |

| 공유 가능한 모의 바스켓 (`/basket`) | 동적 OpenGraph 공유 카드 (`/api/og`) |
| :---: | :---: |
| ![바스켓 리포트](public/docs/basket_desktop.png) | ![동적 OG 이미지](public/docs/og_sample.png) |

---

## 4. 사용한 GenRank.com API v2 경로

모든 GenRank API 호출은 Next.js 서버 컴포넌트 및 서버 유틸(`src/lib/genrank.ts`)에서만 실행되며, 브라우저 번들이나 저장소에 API 키를 노출하지 않습니다.

| API 경로 | 호출 위치 | 용도 |
|---|---|---|
| `GET /api/v2/runs?language=ko` | `src/lib/genrank.ts` | 최신 완료 주간 측정 `run.id` 및 `week_start` 확인(15분 간격), 새 측정 주 감지 시 주간 캐시 자동 갱신 |
| `GET /api/v2/categories?language=ko` | `src/lib/service.ts` (`/`, `/basket`) | 한국어 622개 카테고리 및 상위 리더 브랜드 실시간 수집 |
| `GET /api/v2/categories/{key}/rankings?language=ko&limit=30` | `src/lib/service.ts` (`/`, `/c/[key]`) | 카테고리별 순위·점수 및 전주 대비 순위 변동(`previous_rank`) 조회 |
| `GET /api/v2/categories/{key}/questions?language=ko&limit=10` | `src/lib/service.ts` (`/c/[key]`) | 카테고리별 대표 질문 목록 조회 |
| `GET /api/v2/entities/{id}/overview?language=ko` | `src/lib/service.ts` (`/b/[slug]`) | 브랜드 등재 카테고리, 4주 순위 추이, 대표 질문, 동시 언급 브랜드, 인용 출처 조회 |
| `GET /api/v2/questions/{slug}/results?language=ko` | `src/lib/service.ts` (`/q/[slug]`) | 질문별 6개 AI 답변, 언급 브랜드 목록, 인용 출처 조회 |

### 주간 캐시 및 안정성 설계
- **주간 측정 자동 갱신 캐시**: 모든 GenRank 응답을 `${run.id}:${path}` 키로 서버 메모리에 저장합니다. `/api/v2/runs`에서 새로운 일요일 측정 ID가 감지되면 이전 주 캐시를 즉시 비우고 최신 측정본을 받아옵니다.
- **빈 결과 · 느린 응답 · API 오류 처리**:
  - 검색/필터 결과 없음: 안내 상자와 원클릭 필터 초기화 버튼 제공 (`/?state=empty#simulator`)
  - 느린 응답 및 시세 일부 지연: 로딩 상태 화면(`src/app/loading.tsx`) 및 지연 안내 배너 제공 (`/?state=slow#simulator`)
  - API 한도 초과(429)·네트워크 오류: 오류 경계(`src/app/error.tsx`) 및 복구 배너 제공 (`/?state=error`)

---

## 5. 로컬 실행 방법

### 사전 준비
- Node.js 20 이상 (`npm`)
- [GenRank.com API 키 페이지](https://www.genrank.com/api-key)에서 무료 `grk_...` 키 발급

### 설치 및 실행
```bash
git clone <저장소-주소>
cd chegamju
npm install
cp .env.example .env.local
```

`.env.local` 파일에 본인의 서버 전용 키를 입력합니다(절대 커밋하지 마세요):
```env
GENRANK_API_KEY=grk_your_real_api_key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

개발 서버 또는 프로덕션 빌드 실행:
```bash
npm run dev
# 또는
npm run build
npm run start
```

브라우저에서 `http://localhost:3000`을 엽니다.

---

## 6. 사용 도구 및 출처

- **프레임워크**: Next.js 15 (App Router SSR), React 19, TypeScript
- **데이터 출처**: [GenRank.com API v2](https://www.genrank.com/data/api) (브랜드 추천 순위·질문·출처), Yahoo Finance Chart API (국내외 상장사 일별 시세 및 코스피·나스닥 지수)
- **글꼴**: Google Fonts (`Noto Serif KR`, `Noto Sans KR`, `JetBrains Mono`)
- **AI 활용 범위**: 코드 구조 초안 작성 및 CSS·SVG 차트 구현 보조에 생성형 AI 코딩 도구를 사용했으며, 모든 상장사 매핑 검증, 실데이터 대조, 화면 검수 및 배포 설정은 직접 확인했습니다.
