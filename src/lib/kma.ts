/**
 * 기상청 API허브 — 서울 현재 날씨 (서버 전용: 인증키 KMA_API_KEY 를 씀)
 * 호출 방식은 peak_app 의 supabase/functions/weather-forecast 를 따름.
 *
 * - 초단기실황(getUltraSrtNcst): 지금 강수형태 · 기온 · 풍속 — 매시 정시 발표, 10분쯤 뒤 조회 가능
 * - 초단기예보(getUltraSrtFcst): 하늘상태 — 매시 30분 발표, 45분쯤 뒤 조회 가능
 * - 둘 다 안 되면 단기예보(getVilageFcst, peak_app 이 쓰는 것)의 이번 시간 값으로 대신함
 */
import type { SeoulObs } from "@/shared/weather";

const BASE = "https://apihub.kma.go.kr/api/typ02/openApi/VilageFcstInfoService_2.0";
/** 서울(중구) 기상청 격자 */
const SEOUL = { nx: 60, ny: 127 };
const TIMEOUT_MS = 8_000;
const HOUR = 3_600_000;

interface KmaItem {
  category: string;
  baseDate: string;
  baseTime: string;
  /** 실황 */
  obsrValue?: string;
  /** 예보 */
  fcstDate?: string;
  fcstTime?: string;
  fcstValue?: string;
}

async function call(op: string, baseDate: string, baseTime: string, key: string): Promise<KmaItem[]> {
  const params = new URLSearchParams({
    pageNo: "1",
    numOfRows: "1000",
    dataType: "JSON",
    base_date: baseDate,
    base_time: baseTime,
    nx: String(SEOUL.nx),
    ny: String(SEOUL.ny),
    authKey: key,
  });
  const res = await fetch(`${BASE}/${op}?${params}`, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  if (!res.ok) throw new Error(`${op}: HTTP ${res.status}`);
  const json = await res.json().catch(() => null);
  const header = json?.response?.header;
  if (header?.resultCode !== "00") throw new Error(`${op}: [${header?.resultCode}] ${header?.resultMsg ?? "알 수 없는 응답"}`);
  const items = json?.response?.body?.items?.item;
  if (!Array.isArray(items) || items.length === 0) throw new Error(`${op}: 빈 응답`);
  return items as KmaItem[];
}

/** KST 기준 날짜 · 시각 문자열 */
function kst(ms: number) {
  const d = new Date(ms + 9 * HOUR);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`,
    hh: pad(d.getUTCHours()),
    min: d.getUTCMinutes(),
  };
}

/** 발표 시각(base) 고르기: 발표(정시 또는 30분) 뒤 delayMin 분이 안 지났으면 한 시간 전 발표를 씀 */
function base(ms: number, minute: "00" | "30", delayMin: number) {
  const now = kst(ms);
  const ready = now.min >= (minute === "30" ? 30 : 0) + delayMin;
  const b = ready ? now : kst(ms - HOUR);
  return { baseDate: b.date, baseTime: `${b.hh}${minute}` };
}

const num = (v: string | undefined) => {
  const n = Number(v);
  return v === undefined || Number.isNaN(n) ? null : n;
};

/** 예보 목록에서 지금 시각(또는 그 다음) 값 */
function nearestFcst(items: KmaItem[], category: string, ms: number): string | undefined {
  const now = kst(ms);
  const nowKey = `${now.date}${now.hh}00`;
  return items
    .filter((i) => i.category === category && `${i.fcstDate}${i.fcstTime}` >= nowKey)
    .sort((a, b) => `${a.fcstDate}${a.fcstTime}`.localeCompare(`${b.fcstDate}${b.fcstTime}`))[0]?.fcstValue;
}

/** 단기예보 발표 슬롯 (peak_app getBaseDateTime 과 같음: 02·05·…·23시, 발표 뒤 1시간 여유) */
function vilageBase(ms: number) {
  const now = kst(ms);
  const mins = Number(now.hh) * 60 + now.min;
  const slots = [2, 5, 8, 11, 14, 17, 20, 23].map((h) => h * 60);
  const valid = slots.filter((m) => m <= mins - 60);
  if (valid.length) {
    const h = String(Math.floor(valid[valid.length - 1] / 60)).padStart(2, "0");
    return { baseDate: now.date, baseTime: `${h}00` };
  }
  return { baseDate: kst(ms - 24 * HOUR).date, baseTime: "2300" };
}

/** 서울 지금 날씨. 셋 다 실패하면 throw */
export async function fetchSeoulObs(key: string, ms = Date.now()): Promise<SeoulObs> {
  const n = base(ms, "00", 10);
  const f = base(ms, "30", 15);
  const [ncst, fcst] = await Promise.allSettled([
    call("getUltraSrtNcst", n.baseDate, n.baseTime, key),
    call("getUltraSrtFcst", f.baseDate, f.baseTime, key),
  ]);

  if (ncst.status === "fulfilled" || fcst.status === "fulfilled") {
    const obs = new Map(ncst.status === "fulfilled" ? ncst.value.map((i) => [i.category, i.obsrValue]) : []);
    const fc = fcst.status === "fulfilled" ? fcst.value : [];
    return {
      pty: num(obs.get("PTY") ?? nearestFcst(fc, "PTY", ms)) ?? 0,
      sky: num(nearestFcst(fc, "SKY", ms)),
      temp: num(obs.get("T1H") ?? nearestFcst(fc, "T1H", ms)),
      wind: num(obs.get("WSD") ?? nearestFcst(fc, "WSD", ms)),
    };
  }

  // 초단기가 둘 다 안 되면 단기예보 (peak_app 과 같은 API)
  const v = vilageBase(ms);
  const items = await call("getVilageFcst", v.baseDate, v.baseTime, key).catch((e) => {
    throw new Error(`기상청 조회 실패 — 초단기실황: ${String(ncst.reason)} / 초단기예보: ${String(fcst.reason)} / 단기예보: ${String(e)}`);
  });
  return {
    pty: num(nearestFcst(items, "PTY", ms)) ?? 0,
    sky: num(nearestFcst(items, "SKY", ms)),
    temp: num(nearestFcst(items, "TMP", ms)),
    wind: num(nearestFcst(items, "WSD", ms)),
  };
}
