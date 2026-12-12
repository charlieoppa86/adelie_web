"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  PASSWORD_MIN,
  cancelDeletion,
  createProfile,
  recheckVerification,
  resendVerification,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutAccount,
  signUpWithEmail,
  watchAccount,
  type AccountState,
  type CreateProfileError,
  type EmailAuthError,
} from "@/lib/account";
import { NICKNAME_RE } from "@/shared/protocol";
import { formatDate } from "@/components/office/AccountDialog";

const CARD = "w-full max-w-sm rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur";
const PRIMARY =
  "mt-6 w-full rounded-full bg-brand-500 py-3.5 font-extrabold text-white shadow-brand transition hover:bg-brand-400 active:scale-[.98] disabled:opacity-60";

const PROFILE_ERRORS: Record<CreateProfileError, string> = {
  invalid: "한글·영문·숫자·_ 2~12자로 지어 주세요.",
  taken: "이미 다른 펭귄이 쓰고 있는 닉네임이에요.",
  unknown: "저장하지 못했어요. 잠시 후 다시 시도해 주세요.",
};

const EMAIL_ERRORS: Record<EmailAuthError, string> = {
  "invalid-email": "이메일 주소를 다시 확인해 주세요.",
  "weak-password": `비밀번호는 ${PASSWORD_MIN}자 이상으로 정해 주세요.`,
  "email-in-use": "이미 가입된 이메일이에요. 로그인하거나, Google로 가입했다면 Google로 입장해 주세요.",
  "wrong-credentials": "이메일 또는 비밀번호가 맞지 않아요.",
  "too-many": "시도가 너무 많았어요. 잠시 후 다시 시도해 주세요.",
  unknown: "처리하지 못했어요. 잠시 후 다시 시도해 주세요.",
};
const INPUT =
  "mt-2 w-full rounded-xl border border-white/15 bg-ink-900/60 px-4 py-3 text-white outline-none placeholder:text-ink-500 focus:border-brand-400";
const LINK = "text-xs text-ink-400 underline-offset-4 hover:text-ink-200 hover:underline";

/** 입장: Google 또는 이메일 로그인(이메일은 메일 인증 필요) → (처음이면) 닉네임 정하기 → 스터디룸 입장 */
export function EntryForm() {
  const router = useRouter();
  const [account, setAccount] = useState<AccountState>({ status: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** 이미 가입한 펭귄은 카드 없이 바로 스터디룸으로 (스터디룸의 나가기·로고에서 온 경우 ?stay 로 카드 유지) */
  const [entering, setEntering] = useState(false);

  useEffect(() => {
    const stay = new URLSearchParams(window.location.search).has("stay");
    return watchAccount((s) => {
      if (s.status === "ready" && !stay) {
        setEntering(true);
        router.replace("/office");
      }
      setAccount(s);
    });
  }, [router]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  if (account.status === "loading" || entering) {
    return (
      <div className={`${CARD} text-center text-sm text-ink-300`} role="status">
        {entering ? "남극캠퍼스.ai로 들어가는 중…" : "펭귄 확인 중…"}
      </div>
    );
  }

  if (account.status === "signedOut") {
    return (
      <div className={CARD}>
        <p className="text-center text-sm text-ink-300">가입하면 누구나 입장할 수 있어요.</p>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            run(async () => {
              try {
                await signInWithGoogle();
              } catch (e) {
                const code = (e as { code?: string })?.code;
                if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
                  console.error("[login]", e);
                  setError("로그인하지 못했어요. 팝업 차단을 확인하고 다시 시도해 주세요.");
                }
              }
            })
          }
          className="mt-5 flex w-full items-center justify-center gap-3 rounded-full bg-white py-3.5 font-extrabold text-ink-900 transition hover:bg-brand-50 active:scale-[.98] disabled:opacity-60"
        >
          <GoogleMark />
          Google로 입장하기
        </button>
        {error && <p className="mt-3 text-center text-xs text-coral-300">{error}</p>}
        <div className="my-5 flex items-center gap-3 text-xs text-ink-500" aria-hidden="true">
          <span className="h-px flex-1 bg-white/10" />
          또는 이메일로
          <span className="h-px flex-1 bg-white/10" />
        </div>
        <EmailForm />
      </div>
    );
  }

  if (account.status === "needsVerification") {
    return <VerifyEmail email={account.user.email ?? ""} onSignOut={() => run(signOutAccount)} />;
  }

  if (account.status === "pendingDeletion") {
    return (
      <div className={CARD}>
        <p className="text-center text-3xl" aria-hidden="true">
          🧳
        </p>
        <p className="mt-2 text-center text-lg font-extrabold">
          아델리 <span className="text-brand-300">{account.profile.name}</span> 님은 탈퇴 예정이에요
        </p>
        <p className="mt-2 text-center text-sm text-ink-300">
          <strong className="text-white">{formatDate(account.deleteAt)}</strong>에 계정과 기록이 지워져요.
          <br />그 전에 취소하면 그대로 돌아올 수 있어요.
        </p>
        <button
          type="button"
          disabled={busy}
          className={PRIMARY}
          onClick={() =>
            run(async () => {
              try {
                await cancelDeletion(account.user.uid);
                setEntering(true);
                router.replace("/office");
              } catch (e) {
                console.error("[account] 탈퇴 취소 실패", e);
                setError("취소하지 못했어요. 잠시 후 다시 시도해 주세요.");
              }
            })
          }
        >
          탈퇴 취소하고 돌아가기
        </button>
        {error && <p className="mt-3 text-center text-xs text-coral-300">{error}</p>}
        <button
          type="button"
          disabled={busy}
          onClick={() => run(signOutAccount)}
          className="mt-3 w-full text-center text-xs text-ink-400 underline-offset-4 hover:text-ink-200 hover:underline"
        >
          로그아웃
        </button>
      </div>
    );
  }

  if (account.status === "needsProfile") {
    return <NicknameForm key={account.user.uid} busy={busy} error={error} onSubmit={(name) =>
      run(async () => {
        const r = await createProfile(account.user, name);
        if (typeof r === "string") setError(PROFILE_ERRORS[r]);
        else {
          // 닉네임을 정하면 바로 입장
          setEntering(true);
          router.replace("/office");
        }
      })
    } onCancel={() => run(signOutAccount)} />;
  }

  const { profile, user } = account;
  return (
    <div className={CARD}>
      <p className="text-center text-sm text-ink-300">{user.email}</p>
      <p className="mt-1 text-center text-lg font-extrabold">
        {profile.role === "teacher" ? "🎓 선생" : "🎒 학생"} 아델리 <span className="text-brand-300">{profile.name}</span>
      </p>
      <button
        type="button"
        className={PRIMARY}
        onClick={() => router.push("/office")}
      >
        스터디룸 입장하기
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => run(signOutAccount)}
        className="mt-3 w-full text-center text-xs text-ink-400 underline-offset-4 hover:text-ink-200 hover:underline"
      >
        다른 계정으로 로그인
      </button>
    </div>
  );
}

type EmailMode = "signIn" | "signUp" | "reset";

/** 이메일 로그인 · 가입 · 비밀번호 찾기 (가입하면 인증 메일이 가고, 인증 전엔 입장 불가) */
function EmailForm() {
  const [mode, setMode] = useState<EmailMode>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const switchTo = (m: EmailMode) => {
    setMode(m);
    setError(null);
    setNotice(null);
    setPassword("");
    setConfirm("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setNotice(null);
    if (mode === "signUp" && password !== confirm) return setError("비밀번호 확인이 맞지 않아요.");
    setBusy(true);
    try {
      if (mode === "reset") {
        const r = await sendPasswordReset(email);
        if (r) setError(EMAIL_ERRORS[r]);
        else setNotice("가입된 이메일이라면 비밀번호 재설정 메일을 보냈어요. 메일함(스팸함도)을 확인해 주세요.");
      } else {
        // 성공하면 로그인 상태가 바뀌어 위 EntryForm 이 다음 카드(인증 · 닉네임 · 입장)로 넘어감
        const r = mode === "signUp" ? await signUpWithEmail(email, password) : await signInWithEmail(email, password);
        if (r) setError(EMAIL_ERRORS[r]);
      }
    } finally {
      setBusy(false);
    }
  };

  const title = { signIn: "로그인", signUp: "이메일로 가입하기", reset: "비밀번호 재설정 메일 받기" }[mode];

  return (
    <form onSubmit={submit} aria-label={title}>
      <label htmlFor="email" className="block text-sm font-bold text-brand-100">
        이메일
      </label>
      <input
        id="email"
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="email"
        placeholder="you@example.com"
        className={INPUT}
      />
      {mode !== "reset" && (
        <>
          <label htmlFor="password" className="mt-3 block text-sm font-bold text-brand-100">
            비밀번호
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={mode === "signUp" ? PASSWORD_MIN : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "signUp" ? "new-password" : "current-password"}
            placeholder={mode === "signUp" ? `${PASSWORD_MIN}자 이상` : undefined}
            className={INPUT}
          />
        </>
      )}
      {mode === "signUp" && (
        <>
          <label htmlFor="password-confirm" className="mt-3 block text-sm font-bold text-brand-100">
            비밀번호 확인
          </label>
          <input
            id="password-confirm"
            type="password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            className={INPUT}
          />
        </>
      )}
      {error && <p className="mt-3 text-center text-xs text-coral-300" role="alert">{error}</p>}
      {notice && <p className="mt-3 text-center text-xs text-brand-200" role="status">{notice}</p>}
      <button
        type="submit"
        disabled={busy}
        className="mt-4 w-full rounded-full bg-brand-500 py-3 font-extrabold text-white shadow-brand transition hover:bg-brand-400 active:scale-[.98] disabled:opacity-60"
      >
        {busy ? "잠시만요…" : mode === "signUp" ? "가입하고 인증 메일 받기" : mode === "reset" ? "재설정 메일 보내기" : "이메일로 로그인"}
      </button>
      <div className="mt-3 flex justify-center gap-4">
        {mode === "signIn" ? (
          <>
            <button type="button" className={LINK} onClick={() => switchTo("signUp")}>
              이메일로 가입하기
            </button>
            <button type="button" className={LINK} onClick={() => switchTo("reset")}>
              비밀번호를 잊으셨나요?
            </button>
          </>
        ) : (
          <button type="button" className={LINK} onClick={() => switchTo("signIn")}>
            로그인으로 돌아가기
          </button>
        )}
      </div>
    </form>
  );
}

/** 가입 직후 · 인증 전: 메일의 링크를 누른 뒤 "인증했어요" */
function VerifyEmail(props: { email: string; onSignOut: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);

  const check = async () => {
    setBusy(true);
    setMessage(null);
    try {
      // 인증됐으면 EntryForm 이 닉네임 카드로 넘어감
      if (!(await recheckVerification()))
        setMessage({ text: "아직 인증되지 않았어요. 메일의 링크를 누른 뒤 다시 눌러 주세요.", bad: true });
    } catch (e) {
      console.error("[account] 인증 확인 실패", e);
      setMessage({ text: EMAIL_ERRORS.unknown, bad: true });
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setBusy(true);
    setMessage(null);
    const r = await resendVerification();
    setBusy(false);
    setMessage(r ? { text: EMAIL_ERRORS[r], bad: true } : { text: "인증 메일을 다시 보냈어요." });
  };

  return (
    <div className={CARD}>
      <p className="text-center text-3xl" aria-hidden="true">
        📬
      </p>
      <p className="mt-2 text-center text-lg font-extrabold">메일함을 확인해 주세요</p>
      <p className="mt-2 text-center text-sm text-ink-300">
        <strong className="break-all text-white">{props.email}</strong>
        <br />
        으로 보낸 인증 링크를 누르면 입장할 수 있어요. 메일이 안 보이면 스팸함도 확인해 주세요.
      </p>
      <button type="button" disabled={busy} className={PRIMARY} onClick={check}>
        {busy ? "확인 중…" : "인증했어요"}
      </button>
      {message && (
        <p className={`mt-3 text-center text-xs ${message.bad ? "text-coral-300" : "text-brand-200"}`} role="status">
          {message.text}
        </p>
      )}
      <div className="mt-3 flex justify-center gap-4">
        <button type="button" disabled={busy} className={LINK} onClick={resend}>
          인증 메일 다시 보내기
        </button>
        <button type="button" disabled={busy} className={LINK} onClick={props.onSignOut}>
          다른 계정으로 로그인
        </button>
      </div>
    </div>
  );
}

function NicknameForm(props: {
  busy: boolean;
  error: string | null;
  onSubmit: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [touched, setTouched] = useState(false);
  const valid = NICKNAME_RE.test(name.trim());
  const message = props.error ?? (touched && !valid ? PROFILE_ERRORS.invalid : null);

  return (
    <form
      className={CARD}
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (valid) props.onSubmit(name);
      }}
    >
      <p className="text-sm text-ink-300">처음 오셨네요! 스터디룸에서 쓸 닉네임을 정해 주세요.</p>
      <label htmlFor="nick" className="mt-4 block text-sm font-bold text-brand-100">
        닉네임
      </label>
      <input
        id="nick"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => setTouched(true)}
        maxLength={12}
        placeholder="예) 펭귄공부왕"
        autoComplete="off"
        aria-invalid={!!message}
        aria-describedby="nick-help"
        className="mt-2 w-full rounded-xl border border-white/15 bg-ink-900/60 px-4 py-3 text-white outline-none placeholder:text-ink-500 focus:border-brand-400 aria-[invalid=true]:border-coral-500"
      />
      <p id="nick-help" className={`mt-1.5 text-xs ${message ? "text-coral-300" : "text-ink-400"}`}>
        {message ?? "한글·영문·숫자·_ 2~12자 (띄어쓰기 없이 — @태그에 쓰여요). 닉네임은 30일에 2번까지 바꿀 수 있어요."}
      </p>
      <p className="mt-3 text-xs text-ink-400">처음엔 🎒 학생 아델리로 시작하고, 선생 역할은 관리자가 부여해요.</p>
      <button type="submit" disabled={props.busy} className={PRIMARY}>
        이 닉네임으로 시작하기
      </button>
      <button
        type="button"
        disabled={props.busy}
        onClick={props.onCancel}
        className="mt-3 w-full text-center text-xs text-ink-400 underline-offset-4 hover:text-ink-200 hover:underline"
      >
        로그아웃
      </button>
    </form>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
