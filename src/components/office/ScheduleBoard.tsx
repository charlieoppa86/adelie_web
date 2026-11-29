"use client";

/**
 * 📅 강의 일정 판 — 스탠딩석 벽 가운데 (예전 "오늘의 목표" 자리). 다가오는 수업 3개를 보여 줌.
 * 강사 · 관리자에게만 "추가" 버튼이 보이고, 창에서 수업 날짜 · 시간 · 온/오프라인을 넣고 고치고 지움.
 * 요일은 날짜에서 바로 계산해 보여 줌.
 */
import { useEffect, useState } from "react";
import { ensureRoleSynced, type Me } from "@/lib/library";
import {
  MODE_LABEL,
  PLACE_MAX,
  addLecture,
  deleteLecture,
  fmtDay,
  fmtTime,
  isOver,
  updateLecture,
  watchSchedule,
  weekdayOf,
  type Lecture,
  type LectureInput,
  type LectureMode,
} from "@/lib/schedule";
import { SCHEDULE_BOARD } from "@/shared/officeMap";

const SHOWN = 3;
const TICK_MS = 60_000;

/** 지금 시각 (1분마다 갱신) — 처음 그릴 때(미리 만드는 HTML 포함)는 null 이라 시각을 읽지 않음 */
function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(t);
  }, []);
  return now;
}

/** 맵 클릭(이동)으로 번지지 않게 */
const stop = (e: React.PointerEvent) => e.stopPropagation();

/** 모든 강의 일정 (null = 불러오는 중) */
export function useSchedule(enabled: boolean) {
  const [list, setList] = useState<Lecture[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    return watchSchedule(
      (l) => {
        setList(l);
        setError(false);
      },
      (e) => {
        console.error("[schedule] 강의 일정 불러오기 실패", e);
        setError(true);
      },
    );
  }, [enabled]);
  return { list, error };
}

const label = (l: Lecture) => `${fmtDay(l.date)}(${weekdayOf(l.date)}) ${fmtTime(l.time)}`;

function ModeTag({ mode }: { mode: LectureMode }) {
  return (
    <span
      className={`rounded-full px-1.5 py-px text-[10px] font-extrabold ${
        mode === "offline" ? "bg-[#ffd66b] text-[#0b2a44]" : "bg-[#5ff2c1] text-[#0b2a44]"
      }`}
    >
      {MODE_LABEL[mode]}
    </span>
  );
}

/** 맵 위의 강의 일정 판 (공부 캠프 좌표) */
export function ScheduleBoard({
  list,
  canEdit,
  onOpen,
  onAdd,
}: {
  list: Lecture[] | null;
  canEdit: boolean;
  onOpen: () => void;
  onAdd: () => void;
}) {
  const { x, y, w, h } = SCHEDULE_BOARD;
  // 시작 뒤 12시간이 지난 강의는 판에서 내림 (DB 에는 남음). 1분마다 다시 확인
  const now = useNow();
  const upcoming = list && now !== null ? list.filter((l) => !isOver(l, now)) : [];
  const more = upcoming.length - SHOWN;

  return (
    <div
      className="absolute flex flex-col overflow-hidden rounded-xl border-[3px] border-[#bfe6f6] bg-[#1d5f88] shadow-[0_6px_0_#2f86b8,0_0_24px_rgba(143,209,236,.45)]"
      style={{ left: x, top: y, width: w, height: h, zIndex: y + h }}
      onPointerDown={stop}
    >
      {/* 눈 처마 */}
      <span className="pointer-events-none absolute inset-x-1 -top-1 h-2 rounded-full bg-[#fbfeff]" />
      <div className="flex items-center gap-2 px-3 pb-1 pt-2.5">
        <button type="button" onClick={onOpen} className="flex-1 text-left text-[13px] font-extrabold tracking-wide text-[#e6f6fc] hover:text-white">
          📅 강의 일정
        </button>
        {canEdit && (
          <button
            type="button"
            onClick={onAdd}
            className="rounded-full bg-[#ffd66b] px-2.5 py-0.5 text-[11px] font-extrabold text-[#0b2a44] shadow hover:bg-[#ffe08f]"
          >
            + 추가
          </button>
        )}
      </div>
      <span className="pointer-events-none mx-2 h-1 shrink-0 rounded-full bg-[#e6f6fc]/80" />
      <button type="button" onClick={onOpen} className="flex flex-1 flex-col justify-center gap-[3px] px-3 text-left" aria-label="강의 일정 전체 보기">
        {list === null || now === null ? (
          <span className="text-center text-xs text-[#bfe6f6]">불러오는 중…</span>
        ) : upcoming.length === 0 ? (
          <span className="text-center text-xs text-[#bfe6f6]">예정된 강의가 없어요</span>
        ) : (
          upcoming.slice(0, SHOWN).map((l, i) => (
            <span key={l.id} className="flex items-center gap-1.5 text-[12px] font-bold text-white">
              <span className={i === 0 ? "text-[#ffd66b]" : "text-[#8fd1ec]"}>{i === 0 ? "▶" : "•"}</span>
              <span className="flex-1 truncate" title={l.place || undefined}>
                {label(l)}
                {l.place && <span className="ml-1 text-[11px] font-semibold text-[#bfe6f6]">· {l.place}</span>}
              </span>
              <ModeTag mode={l.mode} />
            </span>
          ))
        )}
        {more > 0 && <span className="text-right text-[10px] font-bold text-[#8fd1ec]">외 {more}개 · 전체 보기</span>}
      </button>
    </div>
  );
}

const EMPTY: LectureInput = { date: "", time: "13:00", mode: "offline", place: "" };

function LectureForm({
  initial,
  submit,
  busy,
  onSave,
  onCancel,
}: {
  initial: LectureInput;
  submit: string;
  busy: boolean;
  onSave: (v: LectureInput) => void;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(v.date) && /^\d{2}:\d{2}$/.test(v.time);
  const input = "rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-sm text-white [color-scheme:dark]";
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok && !busy) onSave(v);
      }}
    >
      <label className="flex flex-col gap-1 text-[11px] font-bold text-ink-300">
        수업 일자
        <input type="date" required value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} className={input} />
      </label>
      <span className="flex flex-col gap-1 text-[11px] font-bold text-ink-300">
        요일
        <span className="grid h-[34px] w-10 place-items-center rounded-lg bg-white/5 text-sm text-white" aria-live="polite">
          {v.date ? weekdayOf(v.date) : "–"}
        </span>
      </span>
      <label className="flex flex-col gap-1 text-[11px] font-bold text-ink-300">
        시간
        <input type="time" required step={600} value={v.time} onChange={(e) => setV({ ...v, time: e.target.value })} className={input} />
      </label>
      <fieldset className="flex flex-col gap-1 text-[11px] font-bold text-ink-300">
        <legend className="mb-1">온/오프라인</legend>
        <div className="flex overflow-hidden rounded-lg border border-white/15">
          {(["offline", "online"] as const).map((m) => (
            <label key={m} className={`cursor-pointer px-2.5 py-1.5 text-sm ${v.mode === m ? "bg-brand-500 text-white" : "text-ink-200 hover:bg-white/10"}`}>
              <input type="radio" name="mode" value={m} checked={v.mode === m} onChange={() => setV({ ...v, mode: m })} className="sr-only" />
              {MODE_LABEL[m]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex w-full flex-col gap-1 text-[11px] font-bold text-ink-300">
        장소
        <input
          type="text"
          value={v.place}
          maxLength={PLACE_MAX}
          placeholder={v.mode === "offline" ? "예: 강남 스터디룸 3층" : "예: 줌 (링크는 스터디 LIVE 에서)"}
          onChange={(e) => setV({ ...v, place: e.target.value })}
          className={input}
        />
      </label>
      <div className="ml-auto flex gap-1.5">
        <button type="button" onClick={onCancel} className="rounded-full px-3 py-1.5 text-sm text-ink-300 hover:bg-white/10">
          취소
        </button>
        <button
          type="submit"
          disabled={!ok || busy}
          className="rounded-full bg-[#ffd66b] px-4 py-1.5 text-sm font-extrabold text-[#0b2a44] hover:bg-[#ffe08f] disabled:opacity-40"
        >
          {submit}
        </button>
      </div>
    </form>
  );
}

/** 강의 일정 창 — 모두 읽기, 강사 · 관리자는 추가 · 고치기 · 지우기 */
export function ScheduleDialog({
  list,
  error,
  me,
  startAdding,
  onClose,
  onToast,
}: {
  list: Lecture[] | null;
  error: boolean;
  me: Me | null;
  startAdding: boolean;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const canEdit = !!me && (me.role === "teacher" || me.role === "admin");
  const [adding, setAdding] = useState(startAdding && canEdit);
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const now = useNow() ?? 0;
  // 지난 강의(시작 뒤 12시간)는 학생에게는 숨기고, 강사 · 관리자에게는 흐리게 보여 줌 (고치거나 지울 수 있게)
  const shown = (list ?? []).filter((l) => canEdit || !isOver(l, now));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // 쓰기 권한은 Firestore 역할 사본으로 판단 — 틀어져 있으면 미리 맞춰 둠
  useEffect(() => {
    if (canEdit && me) void ensureRoleSynced(me);
  }, [canEdit, me]);

  const run = async (what: string, fn: () => Promise<unknown>, done: () => void) => {
    if (!me) return;
    setBusy(true);
    try {
      await fn();
      done();
      onToast(`📅 강의 일정을 ${what}.`);
    } catch (e) {
      console.error("[schedule]", e);
      onToast("강의 일정을 저장하지 못했어요. 잠시 뒤 다시 해 주세요.");
    } finally {
      setBusy(false);
    }
  };
  const by = me ? { uid: me.uid, name: me.name } : { uid: "", name: "" };

  return (
    <div className="absolute inset-0 z-50 grid place-items-center bg-night/60 p-4" onPointerDown={stop} onClick={onClose}>
      <div
        role="dialog"
        aria-label="강의 일정"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[min(100%,36rem)] w-[min(100%,36rem)] flex-col rounded-2xl border border-white/10 bg-ink-900/95 shadow-2xl backdrop-blur"
      >
        <div className="flex items-start gap-3 border-b border-white/10 px-5 pb-3 pt-5">
          <div className="flex-1">
            <p className="text-lg font-extrabold">📅 강의 일정</p>
            <p className="mt-1 text-sm text-ink-300">
              {canEdit ? "수업 일자 · 시간 · 온/오프라인 · 장소를 넣고 고칠 수 있어요. 요일은 날짜에 맞춰 자동으로 정해져요." : "다가오는 수업 일정이에요."}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="닫기" className="rounded-full px-2 py-1 text-ink-300 hover:bg-white/10 hover:text-white">
            ✕
          </button>
        </div>

        {error ? (
          <p className="px-5 py-10 text-center text-sm text-coral-300">강의 일정을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
        ) : list === null ? (
          <p className="px-5 py-10 text-center text-sm text-ink-300">불러오는 중…</p>
        ) : shown.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-ink-300">예정된 강의가 없어요.</p>
        ) : (
          <ul className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
            {shown.map((l) => {
              const past = isOver(l, now);
              if (editing === l.id)
                return (
                  <li key={l.id} className="rounded-xl bg-white/5 px-3 py-3">
                    <LectureForm
                      initial={{ date: l.date, time: l.time, mode: l.mode, place: l.place }}
                      submit="저장"
                      busy={busy}
                      onCancel={() => setEditing(null)}
                      onSave={(v) => run("고쳤어요", () => updateLecture(l.id, v, by), () => setEditing(null))}
                    />
                  </li>
                );
              return (
                <li key={l.id} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${past ? "opacity-45" : ""}`}>
                  <span className="w-28 shrink-0 font-bold text-white">{label(l)}</span>
                  <ModeTag mode={l.mode} />
                  <span className="min-w-0 flex-1 truncate text-ink-200" title={l.place || undefined}>
                    {l.place ? `📍 ${l.place}` : ""}
                  </span>
                  {past && <span className="text-[11px] text-ink-400">지난 강의 · 판에서 내려감</span>}
                  {canEdit && (
                    <span className="flex shrink-0 gap-1">
                      {confirmDel === l.id ? (
                        <>
                          <span className="self-center text-xs text-coral-300">지울까요?</span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => run("지웠어요", () => deleteLecture(l.id), () => setConfirmDel(null))}
                            className="rounded-full bg-coral-500/80 px-2.5 py-1 text-xs font-bold text-white hover:bg-coral-500"
                          >
                            지우기
                          </button>
                          <button type="button" onClick={() => setConfirmDel(null)} className="rounded-full px-2.5 py-1 text-xs text-ink-300 hover:bg-white/10">
                            취소
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(l.id);
                              setConfirmDel(null);
                            }}
                            className="rounded-full px-2.5 py-1 text-xs text-ink-200 hover:bg-white/10"
                          >
                            고치기
                          </button>
                          <button type="button" onClick={() => setConfirmDel(l.id)} className="rounded-full px-2.5 py-1 text-xs text-coral-300 hover:bg-white/10">
                            지우기
                          </button>
                        </>
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {canEdit && (
          <div className="border-t border-white/10 px-5 py-4">
            {adding ? (
              <LectureForm
                key={list?.length ?? 0}
                initial={EMPTY}
                submit="추가"
                busy={busy}
                onCancel={() => setAdding(false)}
                onSave={(v) => run("추가했어요", () => addLecture(v, by), () => setAdding(false))}
              />
            ) : (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="rounded-full bg-[#ffd66b] px-4 py-1.5 text-sm font-extrabold text-[#0b2a44] hover:bg-[#ffe08f]"
              >
                + 추가
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
