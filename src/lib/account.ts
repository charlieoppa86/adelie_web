/**
 * 계정: Google 로그인 또는 이메일·비밀번호 가입(메일 인증 필수) + Realtime Database 프로필(users/{uid}) + 닉네임 예약(nicknames/{소문자 닉네임}).
 * 규칙은 firebase/database.rules.json 참고.
 *
 * - 닉네임 변경: 30일에 2번까지 (nameChangedAt · prevNameChangedAt 로 규칙이 셈)
 *   옛 닉네임 예약은 지우지 않아 다른 펭귄이 쓸 수 없음 — 나는 다시 그 이름으로 돌아갈 수 있음
 * - 회원 탈퇴: 신청하면 7일 유예(deleteAt) 뒤 서버가 지움. 그 전에 다시 로그인해 취소하면 복구 (functions/account.js)
 */
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { get, onValue, ref, remove, serverTimestamp, update } from "firebase/database";
import { httpsCallable } from "firebase/functions";
import { cloudFunctions, firebaseAuth, rtdb } from "@/lib/firebase";
import { NICKNAME_RE, type Role } from "@/shared/protocol";

/** 닉네임은 이 기간에 RENAME_LIMIT 번까지 바꿀 수 있음 (규칙과 같은 값) */
export const RENAME_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
export const RENAME_LIMIT = 2;

export interface AccountProfile {
  name: string;
  role: Role;
  /** 마지막 · 그 전 닉네임 변경 시각 */
  nameChangedAt?: number;
  prevNameChangedAt?: number;
  /** 탈퇴 신청 중이면 이 시각에 계정이 지워짐 */
  deleteAt?: number;
}

export type AccountState =
  | { status: "loading" }
  | { status: "signedOut" }
  /** 이메일로 가입했지만 메일의 인증 링크를 아직 누르지 않음 — 닉네임 정하기 · 입장 전 */
  | { status: "needsVerification"; user: User }
  | { status: "needsProfile"; user: User }
  | { status: "pendingDeletion"; user: User; profile: AccountProfile; deleteAt: number }
  | { status: "ready"; user: User; profile: AccountProfile };

const num = (v: unknown) => (typeof v === "number" ? v : undefined);

export async function loadAccountProfile(uid: string): Promise<AccountProfile | null> {
  const snap = await get(ref(rtdb(), `users/${uid}`));
  if (!snap.exists()) return null;
  const d = snap.val();
  return {
    name: String(d.name),
    role: (d.role as Role) ?? "student",
    nameChangedAt: num(d.nameChangedAt),
    prevNameChangedAt: num(d.prevNameChangedAt),
    deleteAt: num(d.deleteAt),
  };
}

/** 이메일·비밀번호로 가입한 계정인지 (Google 계정은 이메일이 이미 인증돼 있음) */
export const isPasswordUser = (user: User) => user.providerData.some((p) => p.providerId === "password");
const needsVerification = (user: User) => isPasswordUser(user) && !user.emailVerified;

/** 인증 링크를 누른 뒤 "인증했어요"를 누르면 모든 구독을 다시 평가하기 위한 목록 */
const rechecks = new Set<() => void>();

/** 로그인 상태와 프로필을 함께 구독합니다. 반환값은 구독 해제 함수. */
export function watchAccount(cb: (s: AccountState) => void): () => void {
  let seq = 0;
  const evaluate = async (user: User | null) => {
    const my = ++seq;
    if (!user) return cb({ status: "signedOut" });
    if (needsVerification(user)) return cb({ status: "needsVerification", user });
    cb({ status: "loading" });
    try {
      const profile = await loadAccountProfile(user.uid);
      if (my !== seq) return; // 그 사이 로그인 상태가 바뀜
      if (!profile) cb({ status: "needsProfile", user });
      else if (profile.deleteAt) cb({ status: "pendingDeletion", user, profile, deleteAt: profile.deleteAt });
      else cb({ status: "ready", user, profile });
    } catch (e) {
      console.error("[account] 프로필을 불러오지 못했어요", e);
      if (my === seq) cb({ status: "needsProfile", user });
    }
  };
  const recheck = () => void evaluate(firebaseAuth().currentUser);
  rechecks.add(recheck);
  const stop = onAuthStateChanged(firebaseAuth(), evaluate);
  return () => {
    rechecks.delete(recheck);
    stop();
  };
}

/**
 * 메일의 인증 링크를 눌렀는지 서버에서 다시 확인합니다.
 * 새 토큰(email_verified 포함)을 받아야 데이터베이스 규칙도 인증된 것으로 봅니다.
 */
export async function recheckVerification(): Promise<boolean> {
  const user = firebaseAuth().currentUser;
  if (!user) return false;
  await user.reload();
  if (user.emailVerified) await user.getIdToken(true);
  rechecks.forEach((r) => r());
  return user.emailVerified;
}

export async function signInWithGoogle() {
  await signInWithPopup(firebaseAuth(), new GoogleAuthProvider());
}

/* ---------- 이메일 · 비밀번호 ---------- */

export const PASSWORD_MIN = 8;

/** 인증 · 재설정 메일의 링크를 누르면 돌아올 곳 (입장 화면) */
const actionLink = () => ({ url: `${window.location.origin}/` });

export type EmailAuthError =
  | "invalid-email"
  | "weak-password"
  | "email-in-use"
  | "wrong-credentials"
  | "too-many"
  | "unknown";

function emailError(e: unknown): EmailAuthError {
  const code = (e as { code?: string })?.code ?? "";
  switch (code) {
    case "auth/invalid-email":
      return "invalid-email";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "weak-password";
    case "auth/email-already-in-use":
      return "email-in-use";
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "wrong-credentials";
    case "auth/too-many-requests":
      return "too-many";
    default:
      console.error("[account]", e);
      return "unknown";
  }
}

/** 이메일로 가입하고 인증 메일을 보냅니다. 성공하면 null */
export async function signUpWithEmail(email: string, password: string): Promise<EmailAuthError | null> {
  if (password.length < PASSWORD_MIN) return "weak-password";
  try {
    const cred = await createUserWithEmailAndPassword(firebaseAuth(), email.trim(), password);
    await sendEmailVerification(cred.user, actionLink()).catch((e) => console.error("[account] 인증 메일 실패", e));
    return null;
  } catch (e) {
    return emailError(e);
  }
}

export async function signInWithEmail(email: string, password: string): Promise<EmailAuthError | null> {
  try {
    await signInWithEmailAndPassword(firebaseAuth(), email.trim(), password);
    return null;
  } catch (e) {
    return emailError(e);
  }
}

/** 인증 메일 다시 보내기 */
export async function resendVerification(): Promise<EmailAuthError | null> {
  const user = firebaseAuth().currentUser;
  if (!user) return "unknown";
  try {
    await sendEmailVerification(user, actionLink());
    return null;
  } catch (e) {
    return emailError(e);
  }
}

/**
 * 비밀번호 재설정 메일. 가입하지 않은 이메일이어도 똑같이 "보냈어요"라고 답해
 * 어떤 이메일이 가입했는지 알 수 없게 합니다.
 */
export async function sendPasswordReset(email: string): Promise<EmailAuthError | null> {
  try {
    await sendPasswordResetEmail(firebaseAuth(), email.trim(), actionLink());
    return null;
  } catch (e) {
    const r = emailError(e);
    return r === "wrong-credentials" ? null : r;
  }
}

export async function signOutAccount() {
  await signOut(firebaseAuth());
}

export type CreateProfileError = "invalid" | "taken" | "unknown";

/** 닉네임을 예약하고 프로필을 만듭니다(한 번의 다중 경로 쓰기 — 둘 다 되거나 둘 다 안 됨). */
export async function createProfile(user: User, rawName: string): Promise<AccountProfile | CreateProfileError> {
  const name = rawName.trim();
  if (!NICKNAME_RE.test(name)) return "invalid";
  const db = rtdb();
  const key = name.toLowerCase();
  try {
    if ((await get(ref(db, `nicknames/${key}`))).exists()) return "taken";
    await update(ref(db), {
      [`nicknames/${key}`]: user.uid,
      [`users/${user.uid}`]: { name, role: "student", createdAt: serverTimestamp() },
    });
    return { name, role: "student" };
  } catch (e) {
    // 동시에 같은 닉네임을 잡으면 규칙(비어 있을 때만 쓰기)에 막혀 PERMISSION_DENIED 가 납니다.
    if (String((e as Error)?.message ?? e).includes("PERMISSION_DENIED")) return "taken";
    console.error("[account] 프로필 생성 실패", e);
    return "unknown";
  }
}

/* ---------- 닉네임 변경 ---------- */

/** 지금 몇 번 더 바꿀 수 있는지, 다 썼다면 언제 다시 되는지 */
export function renameAllowance(p: AccountProfile, now: number): { left: number; nextAt: number | null } {
  const recent = [p.nameChangedAt, p.prevNameChangedAt].filter((t): t is number => !!t && t > now - RENAME_WINDOW_MS);
  const left = Math.max(0, RENAME_LIMIT - recent.length);
  // 다 썼으면 둘 중 오래된 변경이 30일을 넘기는 때 다시 가능
  return { left, nextAt: left ? null : Math.min(...recent) + RENAME_WINDOW_MS };
}

export type RenameError = "invalid" | "same" | "taken" | "limit" | "unknown";

/**
 * 닉네임 바꾸기 — 새 이름 예약 + 프로필 이름 + 변경 시각을 한 번에 씀 (모두 되거나 모두 안 됨).
 * 스터디룸 이름표는 room.ts 가 프로필 이름을 지켜보다가 따라 바꿈.
 */
export async function renameNickname(uid: string, profile: AccountProfile, rawName: string, now: number): Promise<AccountProfile | RenameError> {
  const name = rawName.trim();
  if (!NICKNAME_RE.test(name)) return "invalid";
  if (name === profile.name) return "same";
  if (!renameAllowance(profile, now).left) return "limit";
  const db = rtdb();
  const key = name.toLowerCase();
  try {
    const owner = (await get(ref(db, `nicknames/${key}`))).val();
    if (owner && owner !== uid) return "taken";
    await update(ref(db), {
      ...(owner ? {} : { [`nicknames/${key}`]: uid }), // 내 옛 닉네임이면 예약이 이미 있음
      [`users/${uid}/name`]: name,
      [`users/${uid}/nameChangedAt`]: serverTimestamp(),
      ...(profile.nameChangedAt ? { [`users/${uid}/prevNameChangedAt`]: profile.nameChangedAt } : {}),
    });
    return (await loadAccountProfile(uid)) ?? { ...profile, name };
  } catch (e) {
    if (String((e as Error)?.message ?? e).includes("PERMISSION_DENIED")) {
      // 그 사이 누가 이름을 잡았거나, 다른 탭에서 이미 바꿔 횟수를 다 씀
      const owner = (await get(ref(db, `nicknames/${key}`)).catch(() => null))?.val();
      return owner && owner !== uid ? "taken" : "limit";
    }
    console.error("[account] 닉네임 변경 실패", e);
    return "unknown";
  }
}

/* ---------- 회원 탈퇴 (7일 유예) ---------- */

export type DeletionError = "cancelled" | "admin" | "banned" | "wrong-password" | "unknown";

/**
 * 본인 확인(Google 계정은 다시 로그인, 이메일 계정은 비밀번호) → 서버에 탈퇴 신청.
 * 성공하면 지워지는 시각
 */
export async function requestDeletion(user: User, password?: string): Promise<number | DeletionError> {
  try {
    if (isPasswordUser(user)) {
      if (!password || !user.email) return "wrong-password";
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
    } else {
      await reauthenticateWithPopup(user, new GoogleAuthProvider());
    }
    await user.getIdToken(true); // 방금 로그인한 시각이 담긴 토큰으로
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return "cancelled";
    if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/invalid-login-credentials")
      return "wrong-password";
    console.error("[account] 본인 확인 실패", e);
    return "unknown";
  }
  try {
    const r = await httpsCallable<void, { deleteAt: number }>(cloudFunctions(), "requestAccountDeletion")();
    return r.data.deleteAt;
  } catch (e) {
    const reason = (e as { details?: { reason?: string } })?.details?.reason;
    if (reason === "admin" || reason === "banned") return reason;
    console.error("[account] 탈퇴 신청 실패", e);
    return "unknown";
  }
}

/** 탈퇴 취소 — 유예 기간 안에 다시 로그인한 본인만 (규칙) */
export function cancelDeletion(uid: string) {
  return remove(ref(rtdb(), `users/${uid}/deleteAt`));
}

/** 다른 탭 · 기기에서 탈퇴를 신청하면 알림 */
export function watchDeletion(uid: string, on: (deleteAt: number | null) => void): () => void {
  return onValue(ref(rtdb(), `users/${uid}/deleteAt`), (s) => on(num(s.val()) ?? null), () => {});
}
