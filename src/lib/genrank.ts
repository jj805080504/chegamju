import "server-only";

const BASE_URL = "https://www.genrank.com/api/v2";

export class GenRankApiError extends Error {
  status: number;
  code: string;
  retryAfter?: string;
  constructor(message: string, status: number, code = "GENRANK_ERROR", retryAfter?: string) {
    super(message);
    this.name = "GenRankApiError";
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export interface GenRankRun {
  id: string;
  week_start: string;
  scope: string;
  language: string;
  status: string;
  questions_total: number;
  questions_completed: number;
  started_at?: string;
  completed_at?: string;
}

export interface GenRankCategoryLeader {
  id: string;
  slug: string;
  name: string;
  score: number;
}

export interface GenRankCategoryItem {
  key: string;
  name_ko: string;
  name_en: string;
  level: number;
  parent_key: string | null;
  questions: number;
  brands: number;
  leaders?: GenRankCategoryLeader[];
}

export interface GenRankRankingEntry {
  id: string;
  slug: string;
  name: string;
  rank: number;
  score: number;
  previous_rank: number | null;
}

export interface GenRankCategoryRankingsResponse {
  meta: { week_start?: string; measured_at?: string; generated_at?: string; methodology_version?: string };
  category: { key: string; name_ko: string; name_en: string; level: number };
  week_start: string;
  previous_week: string | null;
  total: number;
  rankings: GenRankRankingEntry[];
}

export interface GenRankCategoryQuestion {
  id: string;
  slug: string;
  text: string;
  intent?: string;
  status?: string;
  signals?: { naver_pc?: number; naver_mobile?: number; google?: number } | null;
}

export interface GenRankQuestionModelResponse {
  model_id: string;
  measured_at?: string;
  week_start?: string;
  response_text?: string;
  entities: { id: string; slug: string; name: string; rank: number; role?: string }[];
  citations: { url: string; domain: string; title?: string; type?: string }[];
  status?: string;
}

export interface GenRankQuestionResultsResponse {
  meta?: { week_start?: string; generated_at?: string };
  question: { id: string; slug: string; text: string; status: string; intent?: string; categories?: string[] };
  week_start: string;
  models: { model_id: string; name: string; provider: string; weight: number }[];
  responses: GenRankQuestionModelResponse[];
}

export interface GenRankEntityOverviewResponse {
  meta: { week_start?: string; measured_at?: string; generated_at?: string };
  entity: {
    id: string;
    slug: string;
    name: string;
    type?: string;
    description?: string | null;
    aliases?: string[];
    website?: string | null;
    score_summary?: { inclusion_rate_4w?: number } | null;
  };
  categories: {
    key: string;
    name_ko: string;
    name_en: string;
    level: number;
    rank: number;
    total: number;
    score: number;
    mentions_4w?: number;
  }[];
  questions: {
    slug: string;
    text: string;
    status?: string;
    from_week?: string;
    to_week?: string;
    inclusion_rate_4w?: number;
    mean_rank?: number;
  }[];
  co_mentions: {
    id: string;
    slug: string;
    name: string;
    answers: number;
    questions: number;
  }[];
  sources: {
    domain: string;
    type?: string;
    answers: number;
    questions: number;
  }[];
  trend: {
    category: { key: string; name_ko: string; name_en: string };
    points: { week_start: string; rank?: number | null; total?: number | null; score?: number | null }[];
  }[];
  runs?: GenRankRun[];
  partial?: string[];
}

// === SERVER-SIDE WEEKLY RUN-KEYED CACHE ===
// Automatically invalidates whenever GET /runs returns a newer Sunday week_start / run.id!
interface CacheEntry<T> {
  value: T;
  storedAt: number;
  runKey: string;
}

const RUN_CHECK_TTL_MS = 15 * 60 * 1000; // Check /runs every 15 minutes for a new weekly run
const globalCache = globalThis as unknown as {
  __genrankRun?: { run: GenRankRun; fetchedAt: number };
  __genrankData?: Map<string, CacheEntry<unknown>>;
  __genrankStats?: { hits: number; fetches: number; lastRunCheck: string | null };
};

if (!globalCache.__genrankData) globalCache.__genrankData = new Map();
if (!globalCache.__genrankStats) globalCache.__genrankStats = { hits: 0, fetches: 0, lastRunCheck: null };

function getApiKey(): string {
  const key = process.env.GENRANK_API_KEY?.trim();
  if (!key) {
    throw new GenRankApiError(
      "서버 환경변수 GENRANK_API_KEY가 설정되어 있지 않습니다.",
      500,
      "MISSING_API_KEY"
    );
  }
  return key;
}

async function rawFetch<T>(pathWithQuery: string, attempt = 0): Promise<T> {
  const key = getApiKey();
  const url = `${BASE_URL}${pathWithQuery}`;
  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
        "User-Agent": "Chegamju-SSR/1.0 (+https://www.genrank.com)",
      },
      signal: AbortSignal.timeout(9000),
      cache: "no-store",
    });
  } catch (err) {
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
      return rawFetch<T>(pathWithQuery, attempt + 1);
    }
    const isTimeout = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    throw new GenRankApiError(
      isTimeout
        ? "GenRank.com API 응답이 지연되어 시간 제한(9초)을 초과했습니다."
        : "GenRank.com API 서버와 통신하지 못했습니다.",
      isTimeout ? 504 : 502,
      isTimeout ? "TIMEOUT" : "NETWORK_ERROR"
    );
  }

  if (!res.ok) {
    const retryAfter = res.headers.get("Retry-After") ?? undefined;
    // Automatically retry transient HTTP 429 / 5xx bursts with bounded backoff
    if ((res.status === 429 || res.status >= 500) && attempt < 2) {
      const retrySec = retryAfter ? Number(retryAfter) : NaN;
      const delayMs = Number.isFinite(retrySec) && retrySec > 0 && retrySec <= 8 ? retrySec * 1000 : 1600 * (attempt + 1);
      await new Promise((r) => setTimeout(r, delayMs));
      return rawFetch<T>(pathWithQuery, attempt + 1);
    }
    if (res.status === 429) {
      throw new GenRankApiError(
        "GenRank.com API 요청 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.",
        429,
        "RATE_LIMITED",
        retryAfter
      );
    }
    if (res.status === 404) {
      throw new GenRankApiError("요청한 GenRank.com 데이터를 찾을 수 없습니다.", 404, "NOT_FOUND");
    }
    throw new GenRankApiError(`GenRank.com API 오류 (HTTP ${res.status})`, res.status, "UPSTREAM_ERROR");
  }

  globalCache.__genrankStats!.fetches += 1;
  return (await res.json()) as T;
}

export async function getLatestCompletedRun(): Promise<GenRankRun> {
  const now = Date.now();
  const cached = globalCache.__genrankRun;
  if (cached && now - cached.fetchedAt < RUN_CHECK_TTL_MS) {
    globalCache.__genrankStats!.hits += 1;
    return cached.run;
  }

  let data: { runs: GenRankRun[] };
  try {
    data = await rawFetch<{ runs: GenRankRun[] }>("/runs?language=ko");
  } catch (err) {
    // Graceful fallback to last completed run metadata on transient rate-limit
    if (cached) return cached.run;
    throw err;
  }
  const latest =
    data.runs?.find((r) => r.status === "completed") ??
    data.runs?.[0] ?? {
      id: "fallback",
      week_start: new Date().toISOString().slice(0, 10),
      scope: "national",
      language: "ko",
      status: "completed",
      questions_total: 0,
      questions_completed: 0,
    };

  // If a newer weekly run arrived, evict stale entries from prior week!
  if (cached && cached.run.id !== latest.id) {
    globalCache.__genrankData!.clear();
  }

  globalCache.__genrankRun = { run: latest, fetchedAt: now };
  globalCache.__genrankStats!.lastRunCheck = new Date(now).toISOString();
  return latest;
}

async function cachedByRun<T>(pathWithQuery: string): Promise<{ data: T; run: GenRankRun; fromCache: boolean }> {
  const run = await getLatestCompletedRun();
  const cacheKey = `${run.id}:${pathWithQuery}`;
  const store = globalCache.__genrankData!;
  const hit = store.get(cacheKey) as CacheEntry<T> | undefined;
  if (hit && hit.runKey === run.id) {
    globalCache.__genrankStats!.hits += 1;
    return { data: hit.value, run, fromCache: true };
  }

  const fresh = await rawFetch<T>(pathWithQuery);
  store.set(cacheKey, { value: fresh, storedAt: Date.now(), runKey: run.id });
  store.set(`lastGood:${pathWithQuery}`, { value: fresh, storedAt: Date.now(), runKey: run.id });
  return { data: fresh, run, fromCache: false };
}

/** Graceful stale-snapshot fallback if upstream GenRank API returns 429/5xx */
export async function cachedByRunWithFallback<T>(pathWithQuery: string): Promise<{ data: T; run: GenRankRun; fromCache: boolean; staleFallback?: boolean }> {
  try {
    return await cachedByRun<T>(pathWithQuery);
  } catch (err) {
    const fallback = globalCache.__genrankData?.get(`lastGood:${pathWithQuery}`) as CacheEntry<T> | undefined;
    const lastRun = globalCache.__genrankRun?.run;
    if (fallback && lastRun) {
      return { data: fallback.value, run: lastRun, fromCache: true, staleFallback: true };
    }
    throw err;
  }
}

export async function fetchAllCategoriesKo() {
  return cachedByRunWithFallback<{ meta: { week_start?: string }; total: number; categories: GenRankCategoryItem[] }>(
    "/categories?language=ko"
  );
}

export async function fetchCategoryRankings(categoryKey: string, limit = 30) {
  return cachedByRun<GenRankCategoryRankingsResponse>(
    `/categories/${encodeURIComponent(categoryKey)}/rankings?language=ko&limit=${limit}`
  );
}

export async function fetchCategoryQuestions(categoryKey: string, limit = 12) {
  return cachedByRun<{
    category: { key: string; name_ko: string; name_en: string };
    total: number;
    questions: GenRankCategoryQuestion[];
  }>(`/categories/${encodeURIComponent(categoryKey)}/questions?language=ko&limit=${limit}`);
}

export async function fetchEntityOverview(entityIdOrSlug: string) {
  return cachedByRun<GenRankEntityOverviewResponse>(
    `/entities/${encodeURIComponent(entityIdOrSlug)}/overview?language=ko`
  );
}

export async function fetchQuestionResults(questionSlug: string) {
  return cachedByRun<GenRankQuestionResultsResponse>(
    `/questions/${encodeURIComponent(questionSlug)}/results?language=ko`
  );
}

export async function fetchModelsKo() {
  return cachedByRun<{
    models: { model_id: string; name: string; provider: string; weight: number }[];
  }>("/models?language=ko");
}

export function getGenRankCacheStats() {
  return {
    cachedEntries: globalCache.__genrankData?.size ?? 0,
    hits: globalCache.__genrankStats?.hits ?? 0,
    fetches: globalCache.__genrankStats?.fetches ?? 0,
    activeRunId: globalCache.__genrankRun?.run.id ?? null,
    activeWeekStart: globalCache.__genrankRun?.run.week_start ?? null,
    lastRunCheck: globalCache.__genrankStats?.lastRunCheck ?? null,
  };
}

// Official GenRank.com public deep-link URLs
export function genrankCategoryUrl(key: string): string {
  return `https://www.genrank.com/ko-kr/c/${encodeURIComponent(key)}`;
}

export function genrankEntityUrl(slug: string): string {
  return `https://www.genrank.com/ko-kr/e/${encodeURIComponent(slug)}`;
}

export function genrankQuestionUrl(slug: string): string {
  return `https://www.genrank.com/ko-kr/q/${encodeURIComponent(slug)}`;
}

/** Format YYYY-MM-DD Sunday week_start into readable Korean week label (e.g. "2026년 12월 3주차 · 2026.12.20 측정") */
export function formatWeekLabel(weekStart?: string | null): string {
  if (!weekStart) return "최신 측정 주";
  const parts = weekStart.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return weekStart;
  const [y, m, d] = parts;
  const weekOfMonth = Math.ceil(d / 7);
  return `${y}년 ${m}월 ${weekOfMonth}주차 (${y}.${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")} 측정)`;
}

/** Next Sunday measurement countdown from GenRank weekly run week_start (+7 days) */
export function formatNextRunCountdown(weekStart?: string | null): string {
  if (!weekStart) return "매주 일요일 새 측정 갱신";
  const parts = weekStart.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return "매주 일요일 새 측정 갱신";
  const startUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  const nextUtc = startUtc + 7 * 86400_000;
  const nextDt = new Date(nextUtc);
  const nextStr = `${nextDt.getUTCFullYear()}-${String(nextDt.getUTCMonth() + 1).padStart(2, "0")}-${String(
    nextDt.getUTCDate()
  ).padStart(2, "0")}`;
  // Compute KST calendar day diff cleanly
  const nowKst = new Date(Date.now() + 9 * 3600_000);
  const todayUtc = Date.UTC(nowKst.getUTCFullYear(), nowKst.getUTCMonth(), nowKst.getUTCDate());
  const diffDays = Math.max(0, Math.round((nextUtc - todayUtc) / 86400_000));
  return diffDays === 0 ? `다음 새 측정 ${nextStr} (오늘 갱신)` : `다음 새 측정 ${nextStr}까지 D-${diffDays}`;
}
