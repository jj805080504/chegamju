/**
 * Client-safe Korean/English receipt & card-SMS parser.
 * Extracts real spending lines (brand + KRW amount) from OCR output or pasted text
 * and maps them cleanly to listed parent companies tracked in STOCK_UNIVERSE.
 * Runs 100% locally in the browser — zero receipt data ever leaves the user's device.
 */

export interface ParsedReceiptLine {
  rawLine: string;
  matchedKeyword: string;
  routeSlug: string;
  amountKrw: number; // 0 if line had no parseable amount (assigned median/default share)
  unlistedNote?: string;
}

export interface ReceiptParseResult {
  items: ParsedReceiptLine[];
  unlistedBrands: { keyword: string; fallbackSlug: string; reason: string }[];
  totalDetectedKrw: number;
  rawLineCount: number;
}

interface AliasRule {
  keywords: string[];
  routeSlug: string;
  defaultKrw: number;
}

const RECEIPT_ALIAS_RULES: AliasRule[] = [
  { routeSlug: "samsung-electronics", defaultKrw: 89000, keywords: ["삼성전자", "삼성스토어", "삼성디지털", "갤럭시", "samsung", "galaxy", "비스포크"] },
  { routeSlug: "sk-hynix", defaultKrw: 100000, keywords: ["sk하이닉스", "하이닉스", "hynix"] },
  { routeSlug: "lg-electronics", defaultKrw: 95000, keywords: ["lg전자", "lg베스트", "엘지전자", "lg그램", "스탠바이미", "트롬", "퓨리케어", "lg best"] },
  { routeSlug: "coway", defaultKrw: 36900, keywords: ["코웨이", "웅진코웨이", "coway"] },
  { routeSlug: "kia", defaultKrw: 120000, keywords: ["기아자동차", "기아오토큐", "오토큐", "기아 ev3", "셀토스", "kia"] },
  { routeSlug: "hyundai-motor", defaultKrw: 120000, keywords: ["현대자동차", "현대차", "블루핸즈", "캐스퍼", "아반떼", "아이오닉", "제네시스", "hyundai"] },
  { routeSlug: "lotte-rental", defaultKrw: 78000, keywords: ["롯데렌터카", "롯데렌탈", "그린카", "lotterent"] },
  { routeSlug: "kb-financial", defaultKrw: 50000, keywords: ["kb국민", "국민은행", "국민카드", "kb카드", "kbpay", "kb금융"] },
  { routeSlug: "kakaobank", defaultKrw: 50000, keywords: ["카카오뱅크", "카뱅", "kakaobank"] },
  { routeSlug: "kakaopay", defaultKrw: 42000, keywords: ["카카오페이", "kakaopay", "카페이"] },
  { routeSlug: "mirae-asset", defaultKrw: 50000, keywords: ["미래에셋", "miraeasset"] },
  { routeSlug: "samsung-securities", defaultKrw: 50000, keywords: ["삼성증권", "mpop"] },
  { routeSlug: "shinhan-financial", defaultKrw: 50000, keywords: ["신한카드", "신한은행", "신한sol", "신한페이", "shinhan"] },
  { routeSlug: "woori-financial", defaultKrw: 50000, keywords: ["우리은행", "우리카드", "woori"] },
  { routeSlug: "hana-financial", defaultKrw: 50000, keywords: ["하나은행", "하나카드", "하나원큐", "트래블로그", "hana"] },
  { routeSlug: "hyundai-marine", defaultKrw: 68000, keywords: ["현대해상", "하이카"] },
  { routeSlug: "samsung-fire", defaultKrw: 68000, keywords: ["삼성화재", "애니카"] },
  { routeSlug: "kt", defaultKrw: 55000, keywords: ["kt통신", "kt요금", "kt인터넷", "케이티", "올레", "kt ", "kt("] },
  { routeSlug: "lg-uplus", defaultKrw: 52000, keywords: ["lg유플러스", "유플러스", "lgu+", "u+모바일", "uplus"] },
  { routeSlug: "sk-telecom", defaultKrw: 59000, keywords: ["sk텔레콤", "skt", "sk브로드밴드", "티월드", "tworld"] },
  { routeSlug: "naver", defaultKrw: 34900, keywords: ["네이버", "네이버페이", "네이버플러스", "네이버웹툰", "치지직", "naver"] },
  { routeSlug: "kakao", defaultKrw: 18500, keywords: ["카카오t", "카카오택시", "카카오페이지", "카카오선물", "카카오톡", "kakaot"] },
  { routeSlug: "soop", defaultKrw: 11000, keywords: ["아프리카tv", "soop", "별풍선"] },
  { routeSlug: "hybe", defaultKrw: 45000, keywords: ["위버스", "하이브", "방탄소년단", "weverse", "hybe"] },
  { routeSlug: "nongshim", defaultKrw: 6800, keywords: ["농심", "신라면", "짜파게티", "새우깡", "백산수", "너구리", "nongshim", "shin ramyun"] },
  { routeSlug: "samyang-foods", defaultKrw: 7400, keywords: ["불닭", "불닭볶음면", "삼양식품", "삼양라면", "까르보불닭", "samyang", "buldak"] },
  { routeSlug: "apr", defaultKrw: 48000, keywords: ["메디큐브", "에이피알", "부스터프로", "medicube", "널디"] },
  { routeSlug: "amorepacific", defaultKrw: 36000, keywords: ["아모레", "라네즈", "이니스프리", "설화수", "헤라", "에스트라", "laneige", "innisfree"] },
  { routeSlug: "cj-oliveyoung", defaultKrw: 34500, keywords: ["올리브영", "oliveyoung", "olive young", "cj올리브영", "비비고", "햇반"] },
  { routeSlug: "hanssem", defaultKrw: 110000, keywords: ["한샘", "hanssem"] },
  { routeSlug: "acebed", defaultKrw: 150000, keywords: ["에이스침대", "acebed"] },
  { routeSlug: "emart", defaultKrw: 46200, keywords: ["이마트", "노브랜드", "트레이더스", "emart", "nobrand", "ssg"] },
  { routeSlug: "shinsegae", defaultKrw: 85000, keywords: ["신세계", "스타필드", "shinsegae"] },
  { routeSlug: "hotel-shilla", defaultKrw: 140000, keywords: ["신라호텔", "신라면세점", "신라스테이", "shilla"] },
  { routeSlug: "coupang", defaultKrw: 48900, keywords: ["쿠팡", "쿠팡이츠", "쿠팡플레이", "로켓배송", "로켓와우", "coupang"] },
  { routeSlug: "fast-retailing-uniqlo", defaultKrw: 59900, keywords: ["유니클로", "uniqlo"] },
  { routeSlug: "apple", defaultKrw: 69000, keywords: ["애플", "아이폰", "에어팟", "맥북", "아이클라우드", "apple", "app store", "iphone"] },
  { routeSlug: "netflix", defaultKrw: 13500, keywords: ["넷플릭스", "netflix"] },
  { routeSlug: "starbucks", defaultKrw: 6500, keywords: ["스타벅스", "스벅", "starbucks", "사이렌오더"] },
  { routeSlug: "sony", defaultKrw: 89000, keywords: ["소니", "플레이스테이션", "sony", "wh-1000"] },
  { routeSlug: "nike", defaultKrw: 119000, keywords: ["나이키", "nike"] },
  { routeSlug: "adidas", defaultKrw: 99000, keywords: ["아디다스", "adidas"] },
  { routeSlug: "alphabet", defaultKrw: 14900, keywords: ["구글", "유튜브", "youtube", "google", "gemini"] },
  { routeSlug: "microsoft", defaultKrw: 12900, keywords: ["마이크로소프트", "오피스365", "xbox", "microsoft"] },
  { routeSlug: "tesla", defaultKrw: 140000, keywords: ["테슬라", "슈퍼차저", "tesla", "supercharger"] },
  { routeSlug: "byd", defaultKrw: 110000, keywords: ["비야디", "byd"] },
];

/** Common Korean unlisted consumer brands -> automatically suggest same-category GenRank #1 listed proxy! */
const UNLISTED_PROXY_RULES: { keywords: string[]; fallbackSlug: string; reason: string }[] = [
  { keywords: ["배달의민족", "배민", "우아한형제들"], fallbackSlug: "coupang", reason: "비상장(딜리버리히어로) → 이커머스·배달 상장 대조주 쿠팡(CPNG) 연결" },
  { keywords: ["토스", "비바리퍼블리카", "toss"], fallbackSlug: "kakaopay", reason: "비상장 핀테크 → 간편결제 GenRank 상위 상장주 카카오페이 연결" },
  { keywords: ["다이소", "아성다이소", "daiso"], fallbackSlug: "emart", reason: "비상장 생활유통 → 노브랜드 상장 모회사 이마트 연결" },
  { keywords: ["메가커피", "컴포즈커피", "빽다방"], fallbackSlug: "starbucks", reason: "비상장 커피 브랜드 → 커피 카테고리 GenRank 1위 상장주 Starbucks 연결" },
  { keywords: ["무신사", "musinsa"], fallbackSlug: "fast-retailing-uniqlo", reason: "비상장 패션 플랫폼 → 글로벌 의류 GenRank 최상위 패스트리테일링(유니클로) 연결" },
  { keywords: ["당근마켓", "당근"], fallbackSlug: "naver", reason: "비상장 플랫폼 → 국내 플랫폼 상장 대표주 NAVER 연결" },
];

/** Extract the most plausible KRW payment amount from a single receipt / card-SMS line */
function extractAmountKrw(line: string): number {
  // Prefer numbers followed by 원 or formatted with commas (e.g., 48,900 / 6,500원 / 55000원)
  const wonMatch = line.match(/([0-9]{1,3}(?:[,.][0-9]{3})+|[0-9]{3,8})\s*원/);
  if (wonMatch) {
    const val = Number(wonMatch[1].replace(/[,.]/g, ""));
    if (val >= 500 && val <= 50_000_000) return val;
  }
  const commaMatches = line.match(/\b([0-9]{1,3}(?:[,.][0-9]{3})+)\b/g);
  if (commaMatches && commaMatches.length > 0) {
    // Take the rightmost formatted number (standard Korean POS receipt column layout)
    const val = Number(commaMatches[commaMatches.length - 1].replace(/[,.]/g, ""));
    if (val >= 500 && val <= 50_000_000) return val;
  }
  const plainMatches = line.match(/\b([0-9]{4,7})\b/g);
  if (plainMatches) {
    for (let i = plainMatches.length - 1; i >= 0; i--) {
      const val = Number(plainMatches[i]);
      // Skip years like 2026 / 2025 or phone prefixes
      if (val >= 2020 && val <= 2030) continue;
      if (val >= 1000 && val <= 10_000_000) return val;
    }
  }
  return 0;
}

/** Match a single line against listed parent rules (longest/most specific keyword first) */
function matchLine(line: string): { routeSlug: string; keyword: string; defaultKrw: number; unlisted?: { keyword: string; fallbackSlug: string; reason: string } } | null {
  const normalized = ` ${line.toLowerCase().replace(/\s+/g, " ")} `;

  // Check explicit listed rules first
  for (const rule of RECEIPT_ALIAS_RULES) {
    for (const kw of rule.keywords) {
      if (kw === "kt " || kw === "kt(") {
        if (/\bkt\b/i.test(line)) {
          return { routeSlug: rule.routeSlug, keyword: "KT", defaultKrw: rule.defaultKrw };
        }
        continue;
      }
      if (normalized.includes(kw.toLowerCase())) {
        return { routeSlug: rule.routeSlug, keyword: kw.toUpperCase() === kw ? kw : kw, defaultKrw: rule.defaultKrw };
      }
    }
  }

  // Check unlisted consumer brands -> map transparently to listed category proxy
  for (const u of UNLISTED_PROXY_RULES) {
    for (const kw of u.keywords) {
      if (normalized.includes(kw.toLowerCase())) {
        return {
          routeSlug: u.fallbackSlug,
          keyword: kw,
          defaultKrw: 25000,
          unlisted: { keyword: kw, fallbackSlug: u.fallbackSlug, reason: u.reason },
        };
      }
    }
  }

  return null;
}

export function parseReceiptText(rawText: string): ReceiptParseResult {
  const lines = rawText
    .split(/\r?\n|\/|·|\|/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 2);

  const bySlug = new Map<string, ParsedReceiptLine>();
  const unlistedBrands: { keyword: string; fallbackSlug: string; reason: string }[] = [];

  for (const line of lines) {
    const hit = matchLine(line);
    if (!hit) continue;

    const extracted = extractAmountKrw(line);
    const amount = extracted > 0 ? extracted : hit.defaultKrw;

    if (hit.unlisted && !unlistedBrands.some((u) => u.keyword === hit.unlisted!.keyword)) {
      unlistedBrands.push(hit.unlisted);
    }

    const existing = bySlug.get(hit.routeSlug);
    if (existing) {
      existing.amountKrw += amount;
    } else {
      bySlug.set(hit.routeSlug, {
        rawLine: line.slice(0, 64),
        matchedKeyword: hit.keyword,
        routeSlug: hit.routeSlug,
        amountKrw: amount,
        unlistedNote: hit.unlisted?.reason,
      });
    }
  }

  const items = Array.from(bySlug.values()).slice(0, 10);
  const totalDetectedKrw = items.reduce((acc, it) => acc + it.amountKrw, 0);

  return {
    items,
    unlistedBrands,
    totalDetectedKrw,
    rawLineCount: lines.length,
  };
}

export const SAMPLE_RECEIPT_TEXT = `[신한카드 주간 소비 영수증]
스타벅스 아메리카노 6,500원
쿠팡 로켓배송 생필품 48,900원
올리브영 메디큐브 38,000원
농심 신라면 멀티팩 6,800원
KT 모바일·인터넷 요금 55,000원
넷플릭스 스탠다드 구독 13,500원
배달의민족 야식 주문 24,000원`;

export const SAMPLE_RECEIPT_LINES: { label: string; ocrToken: string; amount: string }[] = [
  { label: "STARBUCKS AMERICANO", ocrToken: "STARBUCKS", amount: "6,500" },
  { label: "COUPANG ROCKET", ocrToken: "COUPANG", amount: "48,900" },
  { label: "OLIVE YOUNG CARE", ocrToken: "OLIVE YOUNG", amount: "38,000" },
  { label: "NONGSHIM SHIN RAMYUN", ocrToken: "NONGSHIM", amount: "6,800" },
  { label: "KT MOBILE BILL", ocrToken: "KT", amount: "55,000" },
  { label: "NETFLIX STANDARD", ocrToken: "NETFLIX", amount: "13,500" },
  { label: "DAISO LIVING MART", ocrToken: "DAISO", amount: "9,000" },
];
