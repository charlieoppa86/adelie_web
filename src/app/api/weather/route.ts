/**
 * GET /api/weather — 스터디룸 날씨 (서울 실제 날씨 기반)
 *
 * 기상청은 서버에서만 부르고 결과를 10분 동안 메모리에 둡니다.
 * 접속자가 몇 명이든 기상청 호출은 서버 인스턴스마다 10분에 한 번.
 * 기상청이 안 되면 마지막 성공 값을 1시간까지 쓰고, 그것도 없으면 id: null → 화면이 시간별 날씨로 대신함.
 */
import { connection } from "next/server";
import { fetchSeoulObs } from "@/lib/kma";
import { fromSeoulObs, type SeoulObs, type WeatherResponse } from "@/shared/weather";

const FRESH_MS = 10 * 60_000;
const STALE_MS = 60 * 60_000;
/** 기상청 호출이 실패했을 때 다시 시도하기까지 */
const RETRY_MS = 2 * 60_000;

let last: { obs: SeoulObs; at: number } | null = null;
let inflight: Promise<void> | null = null;
let lastTry = 0;

async function refresh(key: string) {
  lastTry = Date.now();
  try {
    last = { obs: await fetchSeoulObs(key), at: Date.now() };
  } catch (e) {
    console.error("[weather]", e instanceof Error ? e.message : e);
  }
}

export async function GET() {
  await connection();
  const key = process.env.KMA_API_KEY;
  const now = Date.now();

  if (key && (!last || now - last.at > FRESH_MS) && (inflight || now - lastTry > RETRY_MS)) {
    // 동시에 들어온 요청은 한 번의 기상청 호출을 같이 기다림
    inflight ??= refresh(key).finally(() => (inflight = null));
    await inflight;
  } else if (!key) {
    console.warn("[weather] KMA_API_KEY 가 없어 시간별 날씨로 대신합니다");
  }

  const usable = last && Date.now() - last.at <= STALE_MS ? last : null;
  const body: WeatherResponse = usable
    ? { id: fromSeoulObs(usable.obs, Date.now()), obs: usable.obs, fetchedAt: usable.at }
    : { id: null, obs: null, fetchedAt: null };

  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
