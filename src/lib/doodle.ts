/**
 * 🖍️ 낙서장 — Realtime Database (doodle/main) + Storage (doodle/main/{fileId})
 *
 *   doodle/main/elements/{요소ID}  {uid, name, v, d, at}   선 · 도형 · 글 · 이미지 하나 (d = Excalidraw 요소 JSON)
 *   doodle/main/files/{파일ID}     {uid, url, mime, at}    붙여넣은 이미지 (실제 파일은 Storage)
 *   doodle/main/presence/{uid}    {name, x, y, sel, idle, at}  지금 낙서장을 연 펭귄 · 커서 · 선택 중인 요소 (나가면 자동 삭제)
 *
 * - 누구나(로그인한 펭귄) 새로 그릴 수 있음. 그린 것을 고치거나 옮기거나 지우는 건 **그린 본인과 관리자만** (규칙으로 강제)
 * - 지우기는 요소를 없애지 않고 Excalidraw 의 isDeleted 표시로 남김 (다른 화면과 엇갈리지 않게). 통째로 없애는 건 관리자 "전체 지우기"뿐
 * - 버전(v)이 더 높은 쪽이 이김 — Excalidraw 의 reconcileElements 로 합침
 */
import {
  get,
  onChildAdded,
  onChildChanged,
  onChildRemoved,
  onDisconnect,
  onValue,
  ref,
  remove,
  serverTimestamp,
  set,
  update,
  type Database,
} from "firebase/database";
import { deleteObject, getDownloadURL, listAll, ref as storageRef, uploadBytes } from "firebase/storage";
import { fileStorage, rtdb } from "@/lib/firebase";

export const DOODLE_BOARD_ID = "main";
const PATH = `doodle/${DOODLE_BOARD_ID}`;

/** 요소 하나의 JSON 길이 상한 (규칙과 같은 값). 긴 자유곡선도 보통 2만 자 안쪽 */
export const DOODLE_MAX_ELEMENT_CHARS = 60_000;
/** 이미지 한 장 상한 (Storage 규칙과 같은 값). Excalidraw 가 붙여넣을 때 1440px 로 줄여 줌 */
export const DOODLE_MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const DOODLE_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;

export interface DoodleRecord {
  uid: string;
  name: string;
  /** Excalidraw 요소 버전 */
  v: number;
  /** Excalidraw 요소 JSON */
  d: string;
  at: number;
}

export interface DoodleFile {
  uid: string;
  url: string;
  mime: string;
  at: number;
}

export interface DoodlePresence {
  name: string;
  /** 커서 위치 (낙서장 좌표) */
  x: number;
  y: number;
  /** 선택 중인 요소 ID들 (쉼표로 이음) */
  sel: string;
  /** 잠시 자리 비움 */
  idle: boolean;
  at: number;
}

/** 요소 목록 구독: 추가 · 변경 · 삭제(관리자 전체 지우기) */
export function watchDoodleElements(
  on: { put: (id: string, r: DoodleRecord) => void; drop: (id: string) => void; error?: (e: Error) => void },
  db: Database = rtdb(),
) {
  const r = ref(db, `${PATH}/elements`);
  const put = (s: { key: string | null; val: () => unknown }) => {
    const v = s.val() as DoodleRecord | null;
    if (s.key && v && typeof v.d === "string") on.put(s.key, v);
  };
  const offs = [
    onChildAdded(r, put, on.error),
    onChildChanged(r, put, on.error),
    onChildRemoved(r, (s) => s.key && on.drop(s.key), on.error),
  ];
  return () => offs.forEach((off) => off());
}

/** 바뀐 요소들을 한 번에 저장. 남의 요소는 관리자만 (아니면 규칙이 거부) */
export function saveDoodleElements(
  items: { id: string; uid: string; name: string; v: number; d: string }[],
  db: Database = rtdb(),
) {
  if (!items.length) return Promise.resolve();
  const patch: Record<string, unknown> = {};
  for (const it of items) patch[`${PATH}/elements/${it.id}`] = { uid: it.uid, name: it.name, v: it.v, d: it.d, at: serverTimestamp() };
  return update(ref(db), patch);
}

/** 이미지 목록 구독 */
export function watchDoodleFiles(on: (files: Record<string, DoodleFile>) => void, db: Database = rtdb()) {
  return onValue(ref(db, `${PATH}/files`), (s) => on((s.val() as Record<string, DoodleFile> | null) ?? {}));
}

/** 붙여넣은 이미지를 Storage 에 올리고 목록에 기록 */
export async function uploadDoodleFile(uid: string, fileId: string, blob: Blob, db: Database = rtdb()) {
  if (!(DOODLE_IMAGE_TYPES as readonly string[]).includes(blob.type)) throw new Error("type");
  if (blob.size >= DOODLE_MAX_IMAGE_BYTES) throw new Error("size");
  const r = storageRef(fileStorage(), `${PATH}/${fileId}`);
  await uploadBytes(r, blob, { contentType: blob.type });
  const url = await getDownloadURL(r);
  await set(ref(db, `${PATH}/files/${fileId}`), { uid, url, mime: blob.type, at: serverTimestamp() });
  return url;
}

/** 내 커서 · 선택 알리기 (창을 닫거나 끊기면 자동 삭제) */
export function joinDoodle(uid: string, name: string, db: Database = rtdb()) {
  const me = ref(db, `${PATH}/presence/${uid}`);
  let last: Omit<DoodlePresence, "at" | "name"> = { x: 0, y: 0, sel: "", idle: false };
  let live = true;
  const push = () => set(me, { name, ...last, at: serverTimestamp() }).catch(() => {});
  // 재연결될 때마다 다시 올림 (끊기면 서버가 onDisconnect 로 지웠기 때문)
  const offConn = onValue(ref(db, ".info/connected"), (s) => {
    if (!s.val() || !live) return;
    void onDisconnect(me)
      .remove()
      .then(() => {
        if (live) void push();
      });
  });
  return {
    update(next: Partial<Omit<DoodlePresence, "at" | "name">>) {
      last = { ...last, ...next };
      if (live) void push();
    },
    async leave() {
      live = false;
      offConn();
      await onDisconnect(me).cancel().catch(() => {});
      await remove(me).catch(() => {});
    },
  };
}

/** 지금 낙서장을 연 펭귄들 (맵의 낙서장 판 · 펭귄 머리 위 🖍️) */
export function watchDoodlePresence(on: (who: Record<string, DoodlePresence>) => void, db: Database = rtdb()) {
  return onValue(
    ref(db, `${PATH}/presence`),
    (s) => on((s.val() as Record<string, DoodlePresence> | null) ?? {}),
    () => on({}),
  );
}

/** 관리자: 전체 지우기 — 요소 · 이미지 기록을 없애고 Storage 파일도 지움 */
export async function clearDoodle(db: Database = rtdb()) {
  await update(ref(db, PATH), { elements: null, files: null });
  const list = await listAll(storageRef(fileStorage(), PATH)).catch(() => null);
  await Promise.allSettled((list?.items ?? []).map((it) => deleteObject(it)));
}

/** 관리자: 특정 펭귄이 그린 것만 지우기 */
export async function clearDoodleBy(targetUid: string, db: Database = rtdb()) {
  const [els, files] = await Promise.all([get(ref(db, `${PATH}/elements`)), get(ref(db, `${PATH}/files`))]);
  const patch: Record<string, null> = {};
  els.forEach((c) => {
    if ((c.val() as DoodleRecord).uid === targetUid) patch[`elements/${c.key}`] = null;
  });
  const fileIds: string[] = [];
  files.forEach((c) => {
    if ((c.val() as DoodleFile).uid === targetUid && c.key) {
      patch[`files/${c.key}`] = null;
      fileIds.push(c.key);
    }
  });
  if (Object.keys(patch).length) await update(ref(db, PATH), patch);
  await Promise.allSettled(fileIds.map((id) => deleteObject(storageRef(fileStorage(), `${PATH}/${id}`))));
  return Object.keys(patch).length;
}
