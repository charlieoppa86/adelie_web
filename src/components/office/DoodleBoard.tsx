"use client";

/**
 * 🖍️ 낙서장 — 집중 개인석 벽 가운데 판 + 누르면 열리는 낙서장 창
 * 편집기(Excalidraw, 큼)는 창을 처음 열 때만 불러옴 → 스터디룸 로딩에는 영향 없음
 */
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { clearDoodle, clearDoodleBy, watchDoodlePresence, type DoodlePresence } from "@/lib/doodle";
import { DOODLE_BOARD } from "@/shared/officeMap";
import { DOODLE_INK, doodleColorOf } from "./doodleColor";

const DoodleCanvas = dynamic(() => import("./DoodleCanvas"), {
  ssr: false,
  loading: () => <p className="grid h-full place-items-center text-sm font-bold text-ink-400">🖍️ 낙서장을 펼치는 중…</p>,
});

/** 맵 클릭(이동)으로 번지지 않게 */
const stop = (e: React.PointerEvent) => e.stopPropagation();

/** 지금 낙서장을 연 펭귄들 (uid → 정보) */
export function useDoodlePresence(enabled: boolean) {
  const [who, setWho] = useState<Record<string, DoodlePresence>>({});
  useEffect(() => {
    if (!enabled) return;
    return watchDoodlePresence(setWho);
  }, [enabled]);
  return who;
}

/** 맵 위의 낙서장 판 (공부 캠프 좌표) */
export function DoodleBoard({ who, onOpen }: { who: Record<string, DoodlePresence>; onOpen: () => void }) {
  const { x, y, w, h } = DOODLE_BOARD;
  const list = Object.entries(who);
  return (
    <div
      className="absolute flex flex-col overflow-hidden rounded-xl border-[3px] border-[#bfe6f6] bg-[#fbfeff] shadow-[0_6px_0_#2f86b8,0_0_24px_rgba(143,209,236,.45)]"
      style={{ left: x, top: y, width: w, height: h, zIndex: y + h }}
      onPointerDown={stop}
    >
      {/* 눈 처마 */}
      <span className="pointer-events-none absolute inset-x-1 -top-1 h-2 rounded-full bg-white" />
      {/* 종이 위 낙서 */}
      <svg className="pointer-events-none mx-3 mt-3 h-[30px] shrink-0" viewBox="0 0 160 30" aria-hidden="true">
        <path d="M6 22 C 20 4, 30 28, 44 12 S 66 6, 72 20" fill="none" stroke="#ec7a5f" strokeWidth="3" strokeLinecap="round" />
        <rect x="84" y="6" width="22" height="18" rx="3" fill="none" stroke="#2fa8d9" strokeWidth="3" transform="rotate(-6 95 15)" />
        <circle cx="128" cy="15" r="9" fill="none" stroke="#8b7bff" strokeWidth="3" />
        <path d="M144 24 l8 -16" stroke="#ffd66b" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <div className="flex flex-1 flex-col items-center justify-center gap-1 px-2 text-center">
        <p className="flex items-center gap-1 text-[13px] font-extrabold tracking-wide text-[#0b2a44]">
          🖍️ 낙서장
          {list.length > 0 && (
            <span className="flex items-center" title={list.map(([, p]) => p.name).join(", ")}>
              {list.slice(0, 4).map(([uid, p]) => (
                <span
                  key={uid}
                  className="-ml-1 grid h-4 w-4 place-items-center rounded-full border border-white text-[8px] font-extrabold first:ml-0.5"
                  style={{ background: doodleColorOf(uid), color: DOODLE_INK }}
                >
                  {p.name.slice(0, 1)}
                </span>
              ))}
              <span className="ml-1 text-[10px] font-bold text-[#2f86b8]">{list.length}명</span>
            </span>
          )}
        </p>
        <button
          type="button"
          onClick={onOpen}
          className="rounded-full bg-[#2fa8d9] px-4 py-1.5 text-xs font-extrabold text-white shadow-lg hover:bg-[#45b6e2]"
        >
          {list.length ? "함께 그리기 →" : "낙서하러 가기 →"}
        </button>
      </div>
    </div>
  );
}

/** 낙서장 창 */
export function DoodleDialog(props: {
  me: { uid: string; name: string };
  isAdmin: boolean;
  who: Record<string, DoodlePresence>;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const [showAuthors, setShowAuthors] = useState(false);
  const [authors, setAuthors] = useState<{ uid: string; name: string; count: number }[]>([]);
  const [adminOpen, setAdminOpen] = useState(false);
  /** 두 번 눌러야 지워지는 버튼: 지금 확인을 기다리는 대상 ("all" 또는 uid) */
  const [confirm, setConfirm] = useState<string | null>(null);
  useEffect(() => {
    if (!confirm) return;
    const t = window.setTimeout(() => setConfirm(null), 3000);
    return () => window.clearTimeout(t);
  }, [confirm]);
  const others = Object.entries(props.who).filter(([uid]) => uid !== props.me.uid);

  const clear = (target: string) => {
    if (confirm !== target) return setConfirm(target);
    setConfirm(null);
    (target === "all" ? clearDoodle() : clearDoodleBy(target))
      .then(() => props.onToast(target === "all" ? "🧹 낙서장을 모두 지웠어요." : "🧹 그 펭귄의 낙서를 지웠어요."))
      .catch(() => props.onToast("지우지 못했어요."));
  };

  return (
    <div className="absolute inset-0 z-50 bg-night/60 p-2 sm:p-4" onPointerDown={stop} data-doodle>
      <div role="dialog" aria-label="낙서장" className="flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-ink-900 shadow-2xl">
        <div className="flex shrink-0 items-center gap-2 px-3 py-2">
          <p className="text-sm font-extrabold">🖍️ 낙서장</p>
          <p className="truncate text-xs text-ink-300">
            {others.length ? `${others.map(([, p]) => p.name).join(", ")} 님과 함께 그리는 중` : "지금은 나 혼자예요"}
            {!props.isAdmin && " · 남이 그린 건 볼 수만 있어요"}
          </p>
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              aria-pressed={showAuthors}
              onClick={() => setShowAuthors((v) => !v)}
              className={`rounded-full px-3 py-1 text-xs font-bold ${showAuthors ? "bg-brand-500 text-white" : "bg-white/10 text-ink-200 hover:bg-white/15"}`}
            >
              ✏️ 작성자 보기
            </button>
            {props.isAdmin && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAdminOpen((v) => !v)}
                  className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-ink-200 hover:bg-white/15"
                >
                  🧹 관리
                </button>
                {adminOpen && (
                  <div className="absolute right-0 top-full z-20 mt-1 w-60 rounded-xl border border-white/10 bg-ink-900/95 p-2 shadow-2xl backdrop-blur">
                    <button
                      type="button"
                      onClick={() => clear("all")}
                      className="w-full rounded-lg bg-red-500/90 px-3 py-2 text-left text-xs font-extrabold text-white hover:bg-red-500"
                    >
                      {confirm === "all" ? "정말 모두 지울까요? 한 번 더 누르기" : "낙서장 전체 지우기"}
                    </button>
                    <p className="mt-2 px-1 text-[11px] font-bold text-ink-400">펭귄별로 지우기</p>
                    <ul className="mt-1 max-h-60 overflow-y-auto">
                      {authors.length === 0 && <li className="px-1 py-1 text-xs text-ink-400">아직 낙서가 없어요</li>}
                      {authors.map((a) => (
                        <li key={a.uid} className="flex items-center gap-2 px-1 py-1 text-xs">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: doodleColorOf(a.uid) }} />
                          <span className="truncate">{a.name}</span>
                          <span className="text-ink-400">{a.count}개</span>
                          <button
                            type="button"
                            onClick={() => clear(a.uid)}
                            className="ml-auto shrink-0 rounded-md bg-white/10 px-2 py-0.5 font-bold text-coral-300 hover:bg-white/15"
                          >
                            {confirm === a.uid ? "한 번 더" : "지우기"}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={props.onClose}
              aria-label="낙서장 닫기"
              className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-ink-200 hover:bg-white/15"
            >
              닫기 ✕
            </button>
          </div>
        </div>
        <div className="relative flex-1 bg-white">
          <DoodleCanvas me={props.me} isAdmin={props.isAdmin} showAuthors={showAuthors} onToast={props.onToast} onAuthors={setAuthors} />
        </div>
      </div>
    </div>
  );
}
