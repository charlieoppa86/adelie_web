"use client";

/**
 * 스터디룸 날씨 — 훅(서울 실제 날씨 · 없으면 정시 전환) · 맵 위 효과 레이어 · 바뀔 때 알림 배너 · 상단 칩.
 * 효과는 CSS 그라디언트 + transform/opacity 애니메이션만 써서 가볍게 유지합니다.
 */
import { useEffect, useRef, useState } from "react";
import { LANDSCAPE } from "@/shared/officeMap";
import {
  PREVIEW_ORDER,
  WEATHERS,
  nextChangeAt,
  weatherAt,
  type SeoulObs,
  type WeatherId,
  type WeatherResponse,
} from "@/shared/weather";

const FADE_MS = 3000;

export interface WeatherState {
  id: WeatherId;
  /** 페이드아웃 중인 이전 날씨 */
  prev: WeatherId | null;
  /** 이번 날씨가 입장 뒤 바뀐 것인지 (처음 입장 시엔 false) */
  changed: boolean;
  /** 시간별 날씨일 때 다음 정각 */
  nextAt: number;
  /** 바뀐 횟수 — 배너 재생용 키 */
  seq: number;
  /** 서울 실제 날씨(기상청)를 따르는 중인지 */
  live: boolean;
  obs: SeoulObs | null;
}

const HOUR = 3_600_000;
/** 서울 날씨를 따를 때 매시 몇 분에 확인할지 — 기상청 실황은 정시 발표 뒤 10분쯤부터 조회됨 */
const LIVE_CHECK_MIN = 15;
/** 서버에 못 물어봐도 마지막 서울 날씨를 계속 쓰는 시간 */
const LIVE_KEEP_MS = 2 * HOUR;

/**
 * 스터디룸 날씨: 입장할 때와 그 뒤 1시간마다(매시 15분) 서울 실제 날씨(기상청)를 확인해 바뀌면 전환.
 * 기상청 값이 없으면 예전처럼 정각마다 바뀌는 시간별 날씨. onChange 는 입장 뒤 바뀔 때만 호출
 */
export function useStudyWeather(clockOffset: number, onChange?: (id: WeatherId) => void) {
  const [state, setState] = useState<WeatherState | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let alive = true;
    let timer = 0;
    let lastCheck = 0;
    let lastLive: { id: WeatherId; obs: SeoulObs | null; at: number } | null = null;
    const now = () => Date.now() + clockOffset;

    const apply = (id: WeatherId, live: boolean, obs: SeoulObs | null) =>
      setState((s) => {
        const nextAt = nextChangeAt(now());
        if (!s) return { id, prev: null, changed: false, nextAt, seq: 0, live, obs };
        if (s.id === id) return { ...s, nextAt, live, obs };
        return { id, prev: s.id, changed: true, nextAt, seq: s.seq + 1, live, obs };
      });

    const check = async () => {
      lastCheck = Date.now();
      try {
        const res = await fetch("/api/weather", { cache: "no-store" });
        const data = (await res.json()) as WeatherResponse;
        if (data.id) lastLive = { id: data.id, obs: data.obs, at: Date.now() };
      } catch {
        // 네트워크 오류: 아래에서 마지막 값 또는 시간별 날씨로
      }
      if (!alive) return;
      const live = !!lastLive && Date.now() - lastLive.at <= LIVE_KEEP_MS;
      if (live && lastLive) apply(lastLive.id, true, lastLive.obs);
      else apply(weatherAt(now()), false, null);
      schedule(live);
    };

    // 다음 확인: 서울 날씨를 따르면 다음 매시 15분, 시간별 날씨면 다음 정각
    const schedule = (live: boolean) => {
      window.clearTimeout(timer);
      const t = now();
      let at = nextChangeAt(t) + 150;
      if (live) {
        at = Math.floor(t / HOUR) * HOUR + LIVE_CHECK_MIN * 60_000;
        if (at <= t) at += HOUR;
      }
      timer = window.setTimeout(() => void check(), Math.max(200, at - t));
    };
    // 탭을 오래 안 보다 돌아오면 (잠자기 등으로 타이머가 밀렸을 수 있음) 1시간 넘었을 때만 바로 확인
    const onVisible = () => {
      if (!document.hidden && Date.now() - lastCheck > HOUR) void check();
    };

    void check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [clockOffset]);

  // 바뀌면: 알림(onChange) + 이전 날씨 페이드아웃이 끝난 뒤 정리
  const seq = state?.seq ?? 0;
  const id = state?.id;
  useEffect(() => {
    if (seq === 0 || !id) return;
    onChangeRef.current?.(id);
    const fade = window.setTimeout(() => setState((s) => (s ? { ...s, prev: null } : s)), FADE_MS + 200);
    return () => window.clearTimeout(fade);
  }, [seq, id]);

  /** 개발용: 다음 날씨 미리보기 (실제 전환과 같은 연출) */
  const preview = () => {
    if (!state) return;
    const id = PREVIEW_ORDER[(PREVIEW_ORDER.indexOf(state.id) + 1) % PREVIEW_ORDER.length];
    setState({ ...state, id, prev: state.id, changed: true, seq: state.seq + 1 });
  };

  return { weather: state, preview };
}

/* ---------------- 맵 위 날씨 효과 (월드 좌표, 펭귄 위 · 이름표 아래) ---------------- */
function Effect({ id }: { id: WeatherId }) {
  switch (id) {
    case "clear":
      return (
        <>
          <div className="wx-sun absolute inset-0" />
          <div className="absolute inset-0 bg-[#fff2cf]/[.07]" />
        </>
      );
    case "snow":
      return <div className="snowfall absolute inset-0" />;
    case "blizzard":
      return (
        <>
          <div className="absolute inset-0 bg-[#eef6fa]/30" />
          <div className="wx-wind absolute inset-y-0 -left-full w-[200%]" />
          <div className="wx-blizzard absolute inset-0" />
          <div className="wx-blizzard wx-blizzard-2 absolute inset-0" />
        </>
      );
    case "aurora":
      return (
        <>
          <div className="absolute inset-0 bg-[#06123a]/40" />
          <div className="wx-aurora absolute inset-x-0 top-0 h-[55%]" />
          <div className="wx-stars absolute inset-0" />
        </>
      );
    case "fog":
      return (
        <>
          <div className="absolute inset-0 bg-[#e9f2f6]/25" />
          <div className="wx-fog absolute inset-y-0 -left-full w-[200%]" />
          <div className="wx-fog wx-fog-2 absolute inset-y-0 -left-full w-[200%]" />
        </>
      );
    case "rain":
      return (
        <>
          <div className="absolute inset-0 bg-[#0b1a2a]/30" />
          <div className="wx-rain absolute inset-y-0 -left-[10%] w-[120%]" />
          <div className="wx-rain wx-rain-2 absolute inset-y-0 -left-[10%] w-[120%]" />
        </>
      );
    case "diamond":
      return (
        <>
          <div className="wx-sun absolute inset-0" />
          <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${LANDSCAPE.w} ${LANDSCAPE.h}`} aria-hidden="true">
            {/* 햇무리와 환일(선독) */}
            <circle cx="1840" cy="40" r="22" fill="#fffbe6" opacity=".9" />
            <circle cx="1840" cy="40" r="92" fill="none" stroke="#fff6d1" strokeWidth="6" opacity=".45" />
            <circle cx="1840" cy="40" r="98" fill="none" stroke="#f6a894" strokeWidth="2" opacity=".35" />
            <circle cx="1748" cy="40" r="8" fill="#fff" opacity=".85" className="twinkle" />
            <circle cx="1932" cy="40" r="8" fill="#fff" opacity=".85" className="twinkle" style={{ animationDelay: ".8s" }} />
          </svg>
          <div className="wx-diamond absolute inset-0" />
          <div className="wx-diamond wx-diamond-2 absolute inset-0" />
        </>
      );
  }
}

export function WeatherLayer({ weather }: { weather: WeatherState | null }) {
  if (!weather) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {weather.prev && (
        <div key={`out-${weather.seq}`} className="wx-out absolute inset-0">
          <Effect id={weather.prev} />
        </div>
      )}
      <div key={`in-${weather.seq}`} className={`${weather.changed ? "wx-in" : ""} absolute inset-0`}>
        <Effect id={weather.id} />
      </div>
    </div>
  );
}

/* ---------------- 날씨가 바뀔 때 배너 (화면 좌표) ---------------- */
export function WeatherBanner({ weather }: { weather: WeatherState | null }) {
  if (!weather?.changed) return null;
  const w = WEATHERS[weather.id];
  const hour = new Date(weather.nextAt - HOUR).toLocaleTimeString("ko-KR", { hour: "numeric", hour12: false });
  const temp = weather.obs?.temp;
  const head = weather.live ? `서울 하늘이 바뀌었어요${temp != null ? ` · ${temp}°C` : ""}` : `${hour} 남극 날씨`;
  return (
    <div
      key={weather.seq}
      role="status"
      className="wx-banner pointer-events-none absolute left-1/2 top-14 z-30 flex items-center gap-3 rounded-2xl border border-white/15 bg-ink-900/85 px-5 py-3 shadow-2xl backdrop-blur"
    >
      <span className="wx-banner-emoji text-4xl" aria-hidden="true">
        {w.emoji}
      </span>
      <div>
        <p className="text-xs font-bold text-brand-200">{head}</p>
        <p className="text-lg font-extrabold text-white">
          {w.label} <span className="text-sm font-bold text-ink-200">· {w.announce}</span>
        </p>
      </div>
    </div>
  );
}

/* ---------------- 상단 날씨 칩 ---------------- */
export function WeatherChip({ weather, onPreview }: { weather: WeatherState | null; onPreview?: () => void }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  if (!weather) return null;
  const w = WEATHERS[weather.id];
  const mins = now === null ? null : Math.max(1, Math.ceil((weather.nextAt - now) / 60_000));
  const dev = process.env.NODE_ENV === "development";
  const temp = weather.obs?.temp;
  const title = weather.live ? "서울의 실제 날씨(기상청)를 따라 1시간마다 바뀌어요" : "날씨는 매시 정각에 바뀌어요";
  return (
    <button
      type="button"
      onClick={dev ? onPreview : undefined}
      title={dev ? `${title} · 개발 모드: 눌러서 다음 날씨 미리보기` : title}
      className={`flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold text-ink-100 ${dev ? "hover:bg-white/20" : "cursor-default"}`}
    >
      <span aria-hidden="true">{w.emoji}</span>
      {w.label}
      {weather.live ? (
        <span className="font-medium text-ink-400">· 서울{temp != null ? ` ${temp}°` : ""}</span>
      ) : (
        mins !== null && <span className="font-medium text-ink-400">· {mins}분 뒤 바뀜</span>
      )}
    </button>
  );
}
