/**
 * 스터디룸 날씨.
 * - 평소: 서울의 실제 날씨(기상청)를 남극 테마 날씨로 바꿔 보여 줌 → fromSeoulObs()
 * - 기상청 응답이 없을 때: 시각(시간 단위)으로 정해지는 날씨 → weatherAt()
 *   (서버 없이도 모든 사람이 같은 날씨를 봄)
 */

export type WeatherId = "clear" | "snow" | "blizzard" | "aurora" | "fog" | "diamond" | "rain";

export interface Weather {
  id: WeatherId;
  emoji: string;
  label: string;
  /** 날씨가 바뀔 때 띄우는 한 줄 */
  announce: string;
}

export const WEATHERS: Record<WeatherId, Weather> = {
  clear: { id: "clear", emoji: "☀️", label: "맑음", announce: "햇살이 빙붕을 반짝 비춰요" },
  snow: { id: "snow", emoji: "🌨️", label: "함박눈", announce: "포근한 함박눈이 내려요" },
  blizzard: { id: "blizzard", emoji: "🌬️", label: "눈보라", announce: "눈보라가 몰아쳐요! 꼭 붙어 있어요" },
  aurora: { id: "aurora", emoji: "🌌", label: "오로라 밤", announce: "하늘에 오로라가 춤춰요" },
  fog: { id: "fog", emoji: "🌫️", label: "해무", announce: "바다 안개가 천천히 밀려와요" },
  diamond: { id: "diamond", emoji: "✨", label: "다이아몬드 더스트", announce: "공기 중 얼음 결정이 반짝여요" },
  rain: { id: "rain", emoji: "🌧️", label: "비", announce: "차가운 빗줄기가 빙붕을 두드려요" },
};

/** 기상청 응답이 없을 때 돌아가며 보여 줄 날씨 (비는 실제로 올 때만) */
export const WEATHER_ORDER: WeatherId[] = ["clear", "snow", "blizzard", "aurora", "fog", "diamond"];
/** 개발용 미리보기 순서 */
export const PREVIEW_ORDER: WeatherId[] = [...WEATHER_ORDER, "rain"];

const HOUR = 3_600_000;

/** 정수 해시 (시간 번호 → 의사 난수) */
function hash(n: number): number {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return (x ^ (x >>> 16)) >>> 0;
}

function rawWeather(hourIndex: number): WeatherId {
  return WEATHER_ORDER[hash(hourIndex) % WEATHER_ORDER.length];
}

/**
 * 해당 시각의 날씨. 바로 전 시간에 "보여준" 날씨와 같으면 다른 날씨로 넘겨 매시간 꼭 바뀌게 합니다.
 * (하루 전부터 차례로 계산 — 24번 반복이라 가벼움)
 */
export function weatherAt(ms: number): WeatherId {
  const h = Math.floor(ms / HOUR);
  let prev = rawWeather(h - 24);
  for (let i = h - 23; i <= h; i++) {
    let cur = rawWeather(i);
    if (cur === prev) {
      const shift = 1 + (hash(i * 31) % (WEATHER_ORDER.length - 1));
      cur = WEATHER_ORDER[(WEATHER_ORDER.indexOf(cur) + shift) % WEATHER_ORDER.length];
    }
    prev = cur;
  }
  return prev;
}

export function nextChangeAt(ms: number): number {
  return (Math.floor(ms / HOUR) + 1) * HOUR;
}

/* ---------------- 서울 실제 날씨 → 스터디룸 날씨 ---------------- */

/** 기상청 초단기 실황 · 예보에서 뽑은 서울 날씨 */
export interface SeoulObs {
  /** 강수형태 PTY: 0 없음 · 1 비 · 2 비/눈 · 3 눈 · 4 소나기 · 5 빗방울 · 6 빗방울눈날림 · 7 눈날림 */
  pty: number;
  /** 하늘상태 SKY: 1 맑음 · 3 구름많음 · 4 흐림 (모르면 null) */
  sky: number | null;
  /** 기온 (°C) */
  temp: number | null;
  /** 풍속 (m/s) */
  wind: number | null;
}

/** GET /api/weather 응답 */
export interface WeatherResponse {
  /** null 이면 기상청 값이 없음 → 화면에서 시간별 날씨로 대신 */
  id: WeatherId | null;
  obs: SeoulObs | null;
  /** 기상청 값을 받은 시각 (ms) */
  fetchedAt: number | null;
}

/** 눈보라로 보는 풍속 (m/s) — 기상청 '강풍' 체감 기준(약 9m/s 이상)에 맞춤 */
const BLIZZARD_WIND = 9;
/** 다이아몬드 더스트로 보는 기온 (°C 이하) */
const DIAMOND_TEMP = -5;

/** 서울 월별 평균 일출 · 일몰 (KST, 분) — 15분 안팎 오차는 날씨 연출엔 충분 */
const SEOUL_SUN: [number, number][] = [
  [7 * 60 + 45, 17 * 60 + 35], [7 * 60 + 25, 18 * 60 + 8], [6 * 60 + 50, 18 * 60 + 36], [6 * 60 + 5, 19 * 60 + 3],
  [5 * 60 + 30, 19 * 60 + 30], [5 * 60 + 11, 19 * 60 + 55], [5 * 60 + 22, 19 * 60 + 53], [5 * 60 + 47, 19 * 60 + 25],
  [6 * 60 + 13, 18 * 60 + 43], [6 * 60 + 40, 18 * 60 + 0], [7 * 60 + 10, 17 * 60 + 24], [7 * 60 + 37, 17 * 60 + 15],
];

/** 서울이 밤인지 (일몰 ~ 일출) */
export function isSeoulNight(ms: number): boolean {
  const kst = new Date(ms + 9 * HOUR);
  const mins = kst.getUTCHours() * 60 + kst.getUTCMinutes();
  const [rise, set] = SEOUL_SUN[kst.getUTCMonth()];
  return mins < rise || mins >= set;
}

/**
 * 서울 날씨를 남극 테마 날씨로 바꿈.
 * 눈(+강풍이면 눈보라) → 비 → 흐림은 해무 → 맑음·구름많음은 낮엔 맑음(아주 추우면 다이아몬드 더스트), 밤엔 오로라
 */
export function fromSeoulObs(obs: SeoulObs, ms: number): WeatherId {
  const windy = (obs.wind ?? 0) >= BLIZZARD_WIND;
  const cold = obs.temp !== null && obs.temp <= 1;
  const snow = obs.pty === 3 || obs.pty === 7 || ((obs.pty === 2 || obs.pty === 6) && cold);
  if (snow) return windy ? "blizzard" : "snow";
  if (obs.pty !== 0) return "rain";
  if (obs.sky === 4) return "fog";
  if (isSeoulNight(ms)) return "aurora";
  if (obs.temp !== null && obs.temp <= DIAMOND_TEMP) return "diamond";
  return "clear";
}
