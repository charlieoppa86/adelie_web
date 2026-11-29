/**
 * 📅 강의 일정 — Firestore schedule/{id} { date: "YYYY-MM-DD", time: "HH:mm", mode: "offline" | "online", place: string }
 * 로그인하면 누구나 읽기, 강사 · 관리자만 넣기 · 고치기 · 지우기 (firebase/firestore.rules).
 * 요일은 날짜에서 계산하므로 따로 저장하지 않음 (날짜와 요일이 어긋날 일이 없음)
 */
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { firestore } from "@/lib/firebase";

export type LectureMode = "offline" | "online";

export const MODE_LABEL: Record<LectureMode, string> = { offline: "오프라인", online: "온라인" };

export interface Lecture {
  id: string;
  date: string;
  time: string;
  mode: LectureMode;
  /** 장소 (오프라인: 강의실 · 주소, 온라인: 줌 · 미트 등). 비어 있을 수 있음 */
  place: string;
}

export const PLACE_MAX = 60;

export type LectureInput = Omit<Lecture, "id">;

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** "2026-11-29" → "일" (날짜만 보고 계산 — 시간대 영향 없음) */
export function weekdayOf(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** "13:00" → "1PM", "09:30" → "9:30AM" */
export function fmtTime(time: string) {
  const [h, m] = time.split(":").map(Number);
  const h12 = h % 12 || 12;
  return `${h12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "AM" : "PM"}`;
}

/** "2026-11-29" → "11/29" */
export const fmtDay = (date: string) => {
  const [, m, d] = date.split("-").map(Number);
  return `${m}/${d}`;
};

/** 수업 시작 뒤 이만큼(12시간, D+0.5일) 지나면 스터디룸 판 · 목록에서 내림 (DB 에는 그대로 남음) */
export const HIDE_AFTER_MS = 12 * 60 * 60 * 1000;

/** 수업 시작 시각 (ms) — 일정은 한국 시간 기준으로 넣으므로 +09:00 으로 읽음 */
export const startMs = (l: Pick<Lecture, "date" | "time">) => Date.parse(`${l.date}T${l.time}:00+09:00`);

/** 시작 뒤 12시간이 지났는가 */
export const isOver = (l: Pick<Lecture, "date" | "time">, now: number) => now >= startMs(l) + HIDE_AFTER_MS;

/** 날짜 · 시간 순으로 모든 일정을 지켜봄 */
export function watchSchedule(cb: (list: Lecture[]) => void, onError: (e: Error) => void): () => void {
  return onSnapshot(
    collection(firestore(), "schedule"),
    (snap) =>
      cb(
        snap.docs
          .map((s) => {
            const d = s.data();
            return { id: s.id, date: String(d.date), time: String(d.time), mode: d.mode === "online" ? "online" : "offline", place: String(d.place ?? "") } as Lecture;
          })
          .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
      ),
    onError,
  );
}

const clean = (v: LectureInput): LectureInput => ({ ...v, place: v.place.trim().slice(0, PLACE_MAX) });

const stamp = (by: { uid: string; name: string }) => ({ updatedBy: by.uid, updatedByName: by.name, updatedAt: serverTimestamp() });

export function addLecture(input: LectureInput, by: { uid: string; name: string }) {
  return addDoc(collection(firestore(), "schedule"), { ...clean(input), ...stamp(by) });
}

export function updateLecture(id: string, input: LectureInput, by: { uid: string; name: string }) {
  return setDoc(doc(firestore(), "schedule", id), { ...clean(input), ...stamp(by) });
}

export function deleteLecture(id: string) {
  return deleteDoc(doc(firestore(), "schedule", id));
}
