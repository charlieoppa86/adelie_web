"use client";

/**
 * 🖍️ 낙서장 캔버스 — Excalidraw 편집기 + 실시간 함께 그리기 (DoodleDialog 가 열릴 때만 불러옴)
 *
 * - 남이 그린 것은 관리자가 아니면 잠김(locked)으로 보여 줌 → 고르기 · 옮기기 · 지우개가 안 됨.
 *   잠금을 풀고 고쳐도 저장하지 않고 원래대로 되돌림 (규칙도 거부)
 * - Figma 처럼: 함께 있는 펭귄의 커서 + 닉네임, 그 사람이 고른 요소 테두리(그 사람 색), 오른쪽 위 아바타(누르면 따라가기)
 * - 누가 그렸는지: 마우스를 올리면 "✏️ 닉네임" 꼬리표, "작성자 보기"를 켜면 모든 낙서에 꼬리표
 * - 이미지: 붙여넣기 · 끌어다 놓기 → Storage 에 올린 뒤에 다른 화면에 보임
 */
import "@excalidraw/excalidraw/index.css";
import {
  CaptureUpdateAction,
  Excalidraw,
  MainMenu,
  UserIdleState,
  WelcomeScreen,
  getCommonBounds,
  newElementWith,
  reconcileElements,
  restoreElements,
  sceneCoordsToViewportCoords,
} from "@excalidraw/excalidraw";
import type { OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type {
  AppState,
  BinaryFileData,
  BinaryFiles,
  Collaborator,
  DataURL,
  ExcalidrawImperativeAPI,
  SocketId,
} from "@excalidraw/excalidraw/types";
import type { FileId } from "@excalidraw/excalidraw/element/types";
import type { RemoteExcalidrawElement } from "@excalidraw/excalidraw/data/reconcile";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  DOODLE_IMAGE_TYPES,
  DOODLE_MAX_ELEMENT_CHARS,
  DOODLE_MAX_IMAGE_BYTES,
  joinDoodle,
  saveDoodleElements,
  uploadDoodleFile,
  watchDoodleElements,
  watchDoodleFiles,
  watchDoodlePresence,
  type DoodleFile,
  type DoodlePresence,
} from "@/lib/doodle";
import { DOODLE_INK, doodleColorOf as doodleColor } from "./doodleColor";

type DoodleTheme = "dark" | "light";
/** 낙서장 테마: 기본은 다크, 메뉴에서 바꾸면 이 브라우저에 기억 */
const THEME_KEY = "adelie.doodle.theme";
function savedTheme(): DoodleTheme {
  try {
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

declare global {
  interface Window {
    EXCALIDRAW_ASSET_PATH?: string | string[];
  }
}
// 글꼴은 우리 서버에서 (빌드 전에 scripts/copy-excalidraw-assets.mjs 가 public/excalidraw-assets 로 복사)
if (typeof window !== "undefined") window.EXCALIDRAW_ASSET_PATH = "/excalidraw-assets/";

/** 저장을 묶는 간격 · 커서를 보내는 간격 */
const FLUSH_MS = 150;
const POINTER_MS = 80;
/** 이만큼 아무것도 안 하면 "잠시 자리 비움" */
const IDLE_MS = 60_000;
/** "작성자 보기"에서 한 화면에 그리는 꼬리표 수 상한 */
const MAX_TAGS = 150;

type El = OrderedExcalidrawElement;

/** 순서값(fractional index)이 올바른지 — 잘못된 값이 섞이면 Excalidraw 가 그리다 멈추므로 받을 때 걸러냄 */
const BASE62 = /^[0-9A-Za-z]+$/;
function validIndex(key: unknown): key is string {
  if (typeof key !== "string" || !key || !BASE62.test(key)) return false;
  const h = key[0];
  const intLen = h >= "a" && h <= "z" ? h.charCodeAt(0) - 97 + 2 : h >= "A" && h <= "Z" ? 90 - h.charCodeAt(0) + 2 : 0;
  return intLen > 0 && key.length >= intLen && !key.slice(intLen).endsWith("0");
}

/** 버전 · 순서값 · 잠금처럼 화면 정리용 값을 빼고 내용이 같은지 (남의 요소를 몰래 고쳤는지 볼 때) */
const BOOKKEEPING = new Set(["version", "versionNonce", "index", "updated", "locked"]);
const contentOf = (e: El) => JSON.stringify(e, (k, v) => (BOOKKEEPING.has(k) ? undefined : v));

/** 서버에서 받은 요소 JSON → 안전한 Excalidraw 요소 (빠진 값 채우기 · 잘못된 순서값 버리기). 못 쓰면 null */
function parseRemote(id: string, json: string): El | null {
  try {
    const raw = JSON.parse(json) as Record<string, unknown>;
    if (!raw || raw.id !== id || typeof raw.type !== "string") return null;
    if (!validIndex(raw.index)) raw.index = null;
    const [el] = restoreElements([raw as never], null, { refreshDimensions: false, repairBindings: false });
    return el && el.id === id ? el : null;
  } catch {
    return null;
  }
}
interface Remote {
  uid: string;
  name: string;
  el: El;
}
interface Tag {
  id: string;
  name: string;
  color: string;
  left: number;
  top: number;
}

export interface DoodleCanvasProps {
  me: { uid: string; name: string };
  isAdmin: boolean;
  /** 작성자 꼬리표 전부 보기 */
  showAuthors: boolean;
  onToast: (msg: string) => void;
  /** 그린 사람별 요소 수 (관리자 "이 펭귄 낙서 지우기" 목록용) */
  onAuthors?: (authors: { uid: string; name: string; count: number }[]) => void;
}

export default function DoodleCanvas({ me, isAdmin, showAuthors, onToast, onAuthors }: DoodleCanvasProps) {
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const [theme, setTheme] = useState<DoodleTheme>(savedTheme);
  const pickTheme = useCallback((t: DoodleTheme) => {
    setTheme(t);
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {
      /* 저장 못 해도 이번 화면에선 바뀜 */
    }
  }, []);
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const remote = useRef(new Map<string, Remote>());
  /** 서버에 있는(또는 방금 보낸) 버전 — 이보다 높아진 내 요소만 보냄 */
  const sentV = useRef(new Map<string, number>());
  const pending = useRef(new Map<string, El>());
  /** 내 화면에서만 잠금 표시를 덧씌운 요소 (남이 그린 것) — 저장할 때 절대 섞이면 안 됨 */
  const forcedLock = useRef(new Set<string>());
  const flushTimer = useRef<number | null>(null);
  const applyFrame = useRef<number | null>(null);
  const remoteFiles = useRef<Record<string, DoodleFile>>({});
  const uploading = useRef(new Set<string>());
  const presence = useRef<ReturnType<typeof joinDoodle> | null>(null);
  const lastSel = useRef("");
  const lastPointerAt = useRef(0);
  const lastActive = useRef(0);
  const idle = useRef(false);
  const others = useRef<Record<string, DoodlePresence>>({});
  const following = useRef<string | null>(null);
  const hoverId = useRef<string | null>(null);
  const tooLongWarned = useRef(false);
  const [tags, setTags] = useState<Tag[]>([]);
  const showAuthorsRef = useRef(showAuthors);
  const onAuthorsRef = useRef(onAuthors);
  const onToastRef = useRef(onToast);
  useEffect(() => {
    showAuthorsRef.current = showAuthors;
    onAuthorsRef.current = onAuthors;
    onToastRef.current = onToast;
  });

  const ownerOf = useCallback((id: string) => remote.current.get(id)?.uid ?? me.uid, [me.uid]);
  const lockedForMe = useCallback((uid: string) => !isAdmin && uid !== me.uid, [isAdmin, me.uid]);

  /* ---------- 작성자 꼬리표 (마우스를 올린 요소 + "작성자 보기") ---------- */
  const refreshTags = useCallback(() => {
    const a = apiRef.current;
    if (!a) return;
    const st = a.getAppState();
    const els = a.getSceneElements().filter((e) => !("containerId" in e && e.containerId));
    const pick = showAuthorsRef.current ? els : els.filter((e) => e.id === hoverId.current || st.selectedElementIds[e.id]);
    const out: Tag[] = [];
    for (const e of pick) {
      if (out.length >= MAX_TAGS) break;
      const uid = ownerOf(e.id);
      const name = uid === me.uid ? "나" : (remote.current.get(e.id)?.name ?? "펭귄");
      const [x1, y1] = getCommonBounds([e]);
      const { x, y } = sceneCoordsToViewportCoords({ sceneX: x1, sceneY: y1 }, st);
      if (x < st.offsetLeft - 80 || y < st.offsetTop - 20 || x > st.offsetLeft + st.width || y > st.offsetTop + st.height) continue;
      out.push({ id: e.id, name, color: doodleColor(uid), left: x - st.offsetLeft, top: y - st.offsetTop });
    }
    setTags(out);
  }, [me.uid, ownerOf]);
  useEffect(() => refreshTags(), [showAuthors, refreshTags]);

  /** 그린 사람별 요소 수 */
  const reportAuthors = useCallback(() => {
    if (!onAuthorsRef.current) return;
    const by = new Map<string, { uid: string; name: string; count: number }>();
    for (const r of remote.current.values()) {
      if (r.el.isDeleted) continue;
      const cur = by.get(r.uid) ?? { uid: r.uid, name: r.name, count: 0 };
      cur.count++;
      by.set(r.uid, cur);
    }
    onAuthorsRef.current([...by.values()].sort((a, b) => b.count - a.count));
  }, []);

  /* ---------- 서버 → 화면 ---------- */
  const applyRemote = useCallback(() => {
    applyFrame.current = null;
    const a = apiRef.current;
    if (!a) return;
    const local = a.getSceneElementsIncludingDeleted();
    // 남이 그린 것은 잠금 표시 (내 화면에서만 — 버전은 그대로)
    const wasForced = forcedLock.current;
    const nowForced = new Set<string>();
    const remoteEls = [...remote.current.values()].map((r) => {
      if (!lockedForMe(r.uid)) return r.el;
      nowForced.add(r.el.id);
      return r.el.locked ? r.el : ({ ...r.el, locked: true } as El);
    });
    const byId = new Map(remoteEls.map((e) => [e.id, e]));
    // 관리자가 아니면 남의 요소는 언제나 서버 값 (몰래 고친 것 되돌리기).
    // 잠금 표시를 덧씌웠던 요소(예: 창을 연 채 관리자가 됨)도 한 번은 서버 값으로 바꿔 덧씌운 잠금이 저장되지 않게.
    // 서버에서 사라진 요소(전체 지우기)는 뺌
    const merged = reconcileElements(local, remoteEls as RemoteExcalidrawElement[], a.getAppState())
      .map((e) => (nowForced.has(e.id) || wasForced.has(e.id) ? (byId.get(e.id) ?? e) : e))
      .filter((e) => remote.current.has(e.id) || !sentV.current.has(e.id));
    forcedLock.current = nowForced;
    try {
      a.updateScene({ elements: merged, captureUpdate: CaptureUpdateAction.NEVER });
    } catch (e) {
      console.error("[doodle] 화면에 반영하지 못했어요", e);
    }
    reportAuthors();
    refreshTags();
  }, [lockedForMe, reportAuthors, refreshTags]);
  const scheduleApply = useCallback(() => {
    if (applyFrame.current === null) applyFrame.current = requestAnimationFrame(applyRemote);
  }, [applyRemote]);

  useEffect(() => {
    const off = watchDoodleElements({
      put: (id, r) => {
        const el = parseRemote(id, r.d);
        if (!el) return console.warn("[doodle] 읽을 수 없는 요소를 건너뜀", id);
        remote.current.set(id, { uid: r.uid, name: r.name, el });
        sentV.current.set(id, Math.max(sentV.current.get(id) ?? 0, r.v));
        scheduleApply();
      },
      drop: (id) => {
        remote.current.delete(id);
        scheduleApply();
      },
      error: (e) => console.error("[doodle] 불러오기 실패", e),
    });
    return () => {
      off();
      if (applyFrame.current !== null) cancelAnimationFrame(applyFrame.current);
    };
  }, [scheduleApply]);
  useEffect(() => {
    if (api) scheduleApply();
  }, [api, scheduleApply]);

  /* ---------- 화면 → 서버 ---------- */
  const flush = useCallback(() => {
    flushTimer.current = null;
    const items: Parameters<typeof saveDoodleElements>[0] = [];
    for (const [id, el] of pending.current) {
      // 이미지는 파일을 다 올린 뒤에 보냄 (다른 화면에 빈 상자로 보이지 않게)
      if (el.type === "image" && el.fileId && !remoteFiles.current[el.fileId]) continue;
      pending.current.delete(id);
      if (el.version <= (sentV.current.get(id) ?? 0)) continue;
      const uid = ownerOf(id);
      const name = uid === me.uid ? me.name : (remote.current.get(id)?.name ?? me.name);
      const body = el.type === "image" ? { ...el, status: "saved" } : el;
      const d = JSON.stringify(body);
      if (d.length > DOODLE_MAX_ELEMENT_CHARS) {
        if (!tooLongWarned.current) onToastRef.current("너무 긴 선은 저장되지 않아요. 짧게 나눠 그려 주세요.");
        tooLongWarned.current = true;
        continue;
      }
      sentV.current.set(id, el.version);
      items.push({ id, uid, name, v: el.version, d });
    }
    if (items.length)
      saveDoodleElements(items).catch((e) => {
        console.error("[doodle] 저장 실패", e);
        onToastRef.current("낙서를 저장하지 못했어요. 연결을 확인해 주세요.");
      });
  }, [me.name, me.uid, ownerOf]);

  /* ---------- 이미지: 서버 목록 → 화면 ---------- */
  useEffect(() => {
    if (!api) return;
    return watchDoodleFiles((files) => {
      remoteFiles.current = files;
      const have = api.getFiles();
      const add: BinaryFileData[] = Object.entries(files)
        .filter(([id]) => !have[id])
        .map(([id, f]) => ({ id: id as FileId, mimeType: f.mime as BinaryFileData["mimeType"], dataURL: f.url as DataURL, created: f.at }));
      if (add.length) api.addFiles(add);
      flush(); // 올리기를 기다리던 이미지 요소 보내기
    });
  }, [api, flush]);

  const uploadImage = useCallback(
    async (fileId: string, f: BinaryFileData) => {
      uploading.current.add(fileId);
      try {
        const blob = await (await fetch(f.dataURL)).blob();
        if (blob.size >= DOODLE_MAX_IMAGE_BYTES || !(DOODLE_IMAGE_TYPES as readonly string[]).includes(blob.type))
          throw new Error(blob.size >= DOODLE_MAX_IMAGE_BYTES ? "size" : "type");
        await uploadDoodleFile(me.uid, fileId, blob);
      } catch (e) {
        console.error("[doodle] 이미지 올리기 실패", e);
        const why = e instanceof Error && e.message === "size" ? "4MB 보다 커요" : e instanceof Error && e.message === "type" ? "PNG · JPG · WebP · GIF 만 돼요" : "연결을 확인해 주세요";
        onToastRef.current(`이미지를 올리지 못했어요 (${why}).`);
        // 올리지 못한 이미지는 내 화면에서도 지움
        const a = apiRef.current;
        if (a)
          a.updateScene({
            elements: a
              .getSceneElementsIncludingDeleted()
              .map((el) => (el.type === "image" && el.fileId === fileId && !remote.current.has(el.id) ? newElementWith(el, { isDeleted: true }) : el)),
            captureUpdate: CaptureUpdateAction.NEVER,
          });
        for (const [id, el] of pending.current) if (el.type === "image" && el.fileId === fileId) pending.current.delete(id);
      } finally {
        uploading.current.delete(fileId);
      }
    },
    [me.uid],
  );

  const markActive = useCallback(() => {
    lastActive.current = Date.now();
    if (idle.current) {
      idle.current = false;
      presence.current?.update({ idle: false });
    }
  }, []);

  const onChange = useCallback(
    (elements: readonly El[], appState: AppState, files: BinaryFiles) => {
      let revert = false;
      for (const el of elements) {
        const r = remote.current.get(el.id);
        if (r && lockedForMe(r.uid)) {
          // 순서값 정리처럼 내용이 그대로면 되돌리지 않음 (되돌리기 ↔ 정리가 끝없이 반복되지 않게)
          if (el.version !== r.el.version && contentOf(el) !== contentOf(r.el)) revert = true;
          continue;
        }
        if (forcedLock.current.has(el.id)) continue; // 잠금을 덧씌운 화면용 사본은 보내지 않음
        if (el.version <= (sentV.current.get(el.id) ?? 0)) continue;
        if (el.isDeleted && !r) continue; // 보내기 전에 지운 것
        pending.current.set(el.id, el);
      }
      if (revert) scheduleApply();
      if (pending.current.size && flushTimer.current === null) {
        markActive();
        flushTimer.current = window.setTimeout(flush, FLUSH_MS);
      }
      // 새로 붙여넣은 이미지 올리기
      for (const [id, f] of Object.entries(files)) {
        if (remoteFiles.current[id] || uploading.current.has(id) || !f.dataURL.startsWith("data:")) continue;
        void uploadImage(id, f);
      }
      // 내가 고른 요소 → 다른 펭귄 화면에 내 색 테두리
      const sel = Object.keys(appState.selectedElementIds).filter((k) => appState.selectedElementIds[k]).join(",").slice(0, 4000);
      if (sel !== lastSel.current) {
        lastSel.current = sel;
        presence.current?.update({ sel });
        refreshTags();
      }
    },
    [flush, lockedForMe, markActive, refreshTags, scheduleApply, uploadImage],
  );

  /* ---------- 함께 있는 펭귄: 커서 · 선택 · 아바타 ---------- */
  useEffect(() => {
    const p = joinDoodle(me.uid, me.name);
    presence.current = p;
    lastActive.current = Date.now();
    const t = window.setInterval(() => {
      if (!idle.current && Date.now() - lastActive.current > IDLE_MS) {
        idle.current = true;
        p.update({ idle: true });
      }
    }, 10_000);
    return () => {
      window.clearInterval(t);
      presence.current = null;
      void p.leave();
    };
  }, [me.uid, me.name]);

  useEffect(() => {
    if (!api) return;
    return watchDoodlePresence((who) => {
      others.current = who;
      const collaborators = new Map<SocketId, Collaborator>();
      for (const [uid, p] of Object.entries(who)) {
        const self = uid === me.uid;
        collaborators.set(uid as SocketId, {
          id: uid,
          socketId: uid as SocketId,
          username: self ? `${p.name} (나)` : p.name,
          isCurrentUser: self,
          userState: p.idle ? UserIdleState.IDLE : UserIdleState.ACTIVE,
          pointer: self ? undefined : { x: p.x, y: p.y, tool: "pointer" },
          selectedElementIds: self ? undefined : Object.fromEntries(p.sel ? p.sel.split(",").map((id) => [id, true as const]) : []),
        });
      }
      api.updateScene({ collaborators });
      // 따라가기: 그 펭귄의 커서를 화면 가운데로
      const f = following.current ? who[following.current] : undefined;
      if (f) {
        const st = api.getAppState();
        api.updateScene({
          appState: { scrollX: st.width / 2 / st.zoom.value - f.x, scrollY: st.height / 2 / st.zoom.value - f.y },
          captureUpdate: CaptureUpdateAction.NEVER,
        });
      }
    });
  }, [api, me.uid]);

  const onPointerUpdate = useCallback(
    ({ pointer }: { pointer: { x: number; y: number } }) => {
      // 마우스 아래 요소 (작성자 꼬리표)
      const a = apiRef.current;
      if (a) {
        let hit: string | null = null;
        const els = a.getSceneElements();
        for (let i = els.length - 1; i >= 0; i--) {
          const e = els[i];
          if ("containerId" in e && e.containerId) continue;
          const [x1, y1, x2, y2] = getCommonBounds([e]);
          if (pointer.x >= x1 - 4 && pointer.x <= x2 + 4 && pointer.y >= y1 - 4 && pointer.y <= y2 + 4) {
            hit = e.id;
            break;
          }
        }
        if (hit !== hoverId.current) {
          hoverId.current = hit;
          refreshTags();
        }
      }
      const now = Date.now();
      if (now - lastPointerAt.current < POINTER_MS) return;
      lastPointerAt.current = now;
      markActive();
      presence.current?.update({ x: Math.round(pointer.x), y: Math.round(pointer.y) });
    },
    [markActive, refreshTags],
  );

  useEffect(
    () => () => {
      if (flushTimer.current !== null) {
        window.clearTimeout(flushTimer.current);
        flush();
      }
    },
    [flush],
  );

  return (
    <div className="absolute inset-0">
      <Excalidraw
        excalidrawAPI={(a) => {
          apiRef.current = a;
          setApi(a);
        }}
        langCode="ko-KR"
        theme={theme}
        isCollaborating
        aiEnabled={false}
        onChange={onChange}
        onPointerUpdate={onPointerUpdate}
        onScrollChange={refreshTags}
        onUserFollow={({ userToFollow, action }) => {
          following.current = action === "FOLLOW" ? userToFollow.socketId : null;
        }}
        UIOptions={{
          canvasActions: {
            changeViewBackgroundColor: false,
            clearCanvas: false,
            export: false,
            loadScene: false,
            saveToActiveFile: false,
            toggleTheme: true,
            saveAsImage: true,
          },
          tools: { image: true },
        }}
      >
        <MainMenu>
          <MainMenu.DefaultItems.ToggleTheme onSelect={pickTheme} />
          <MainMenu.DefaultItems.SaveAsImage />
          <MainMenu.DefaultItems.Help />
        </MainMenu>
        <WelcomeScreen>
          <WelcomeScreen.Hints.ToolbarHint>위 도구를 골라 자유롭게 그려 보세요</WelcomeScreen.Hints.ToolbarHint>
          <WelcomeScreen.Center>
            <WelcomeScreen.Center.Heading>
              🖍️ 남극 낙서장
              <br />
              스터디룸 펭귄 모두가 함께 쓰는 종이예요
            </WelcomeScreen.Center.Heading>
          </WelcomeScreen.Center>
        </WelcomeScreen>
      </Excalidraw>

      {/* 작성자 꼬리표 (화면 좌표) */}
      <div className="pointer-events-none absolute inset-0 z-[2] overflow-hidden" aria-hidden="true">
        {tags.map((t) => (
          <span
            key={t.id}
            className="absolute -translate-y-full whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none shadow"
            style={{ left: t.left, top: t.top - 2, background: t.color, color: DOODLE_INK }}
          >
            ✏️ {t.name}
          </span>
        ))}
      </div>
    </div>
  );
}
