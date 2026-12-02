/**
 * 웰컴 메일 — 새 펭귄이 닉네임을 정하면(users/{uid}/name 생성) 가입한 Google 이메일로 한 번 보냄
 *
 * - 이메일은 DB에 없고 Firebase Auth 에만 있으므로 서버에서 Auth 로 조회
 * - 한 번만: mail/welcome/{uid} 에 트랜잭션으로 먼저 표시 (RTDB 트리거는 드물게 두 번 올 수 있음)
 *   mail/ 은 규칙상 클라이언트가 읽고 쓸 수 없음 (루트 기본 차단) — 서버만
 * - 발송: Gmail SMTP (앱 비밀번호). 나중에 도메인이 생기면 sendMail 만 Resend 로 바꾸면 됨
 * - 실패해도 가입에는 영향 없음 — 기록(state: failed)만 남김
 * - 광고성 내용은 넣지 않음 (가입 안내 = 거래성 메일 → 수신 동의 불필요)
 *
 * 설정: MAIL_USER(보내는 Gmail 주소, functions/.env.adelie-8e417) · MAIL_APP_PASSWORD(비밀값, Secret Manager)
 * 에뮬레이터: 실제 사용자에게 보내지 않음 — 앱 비밀번호가 있으면 MAIL_USER 본인에게만, 없으면 로그만
 */
import { getAuth } from "firebase-admin/auth";
import { defineSecret } from "firebase-functions/params";
import { onValueCreated } from "firebase-functions/v2/database";
import nodemailer from "nodemailer";

// 보내는 주소는 비밀이 아니라 functions/.env.adelie-8e417 의 MAIL_USER 로 둠 (배포 · 에뮬레이터 모두 process.env 로 읽힘).
// defineString 은 값이 없으면 에뮬레이터가 입력을 기다리며 멈춰서(기존 테스트까지) 쓰지 않음. 비어 있으면 발송 실패로 기록됨
const MAIL_APP_PASSWORD = defineSecret("MAIL_APP_PASSWORD");

const EMULATOR = process.env.FUNCTIONS_EMULATOR === "true";
const REGION = EMULATOR ? "us-central1" : "asia-southeast1";
const APP_URL = "https://adelie-web--adelie-8e417.asia-southeast1.hosted.app";
const SITE_URL = "https://adelie-ai.vercel.app";

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** 메일 제목 · 본문 (HTML + 텍스트) */
export function welcomeMessage(name) {
  const n = esc(name);
  const subject = `🐧 ${name} 님, 남극캠퍼스.ai에 오신 걸 환영해요`;
  const items = [
    ["🪑", "내 자리 골라 앉기", "집중 개인석 · 스탠딩석 · 카페석 중 오늘 기분에 맞는 자리에 앉으면 공부 시간이 기록돼요."],
    ["📺", "스터디 LIVE · 강의 일정", "선생 아델리의 라이브 강의가 열리면 ‘🔴 LIVE 중’ 버튼이 떠요. 일정판에서 다가오는 수업도 확인해요."],
    ["📚", "자료실", "선생 아델리들이 정리한 AI 학습 자료를 스터디룸 안에서 바로 읽을 수 있어요."],
  ];
  const html = `<!doctype html>
<html lang="ko"><body style="margin:0;padding:0;background:#060d19;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#060d19;padding:32px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#0e1c2f;border:1px solid #1d4b68;border-radius:20px;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#cbd8e3;">
<tr><td style="padding:28px 28px 8px;">
  <img src="${SITE_URL}/assets/brand/logo-horizontal-dark.png" alt="남극캠퍼스.ai" width="180" style="display:block;border:0;height:auto;">
</td></tr>
<tr><td style="padding:16px 28px 0;">
  <h1 style="margin:0 0 12px;font-size:22px;line-height:1.4;color:#f3f8fc;">${n} 님, 환영해요! 🐧</h1>
  <p style="margin:0;font-size:15px;line-height:1.7;">남극캠퍼스.ai의 새 학생 아델리가 되신 걸 축하해요.<br>남극 빙붕 위 스터디룸에서 다른 펭귄들과 함께 AI를 공부해요.</p>
</td></tr>
<tr><td style="padding:20px 28px 4px;">
  ${items
    .map(
      ([icon, title, body]) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;background:#12324a;border-radius:12px;">
    <tr><td style="padding:14px 16px;font-size:14px;line-height:1.6;"><strong style="color:#f3f8fc;">${icon} ${title}</strong><br>${body}</td></tr>
  </table>`,
    )
    .join("\n  ")}
</td></tr>
<tr><td align="center" style="padding:12px 28px 28px;">
  <a href="${APP_URL}" style="display:inline-block;background:#2fa8d9;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 28px;border-radius:12px;">스터디룸 입장하기</a>
</td></tr>
<tr><td style="padding:16px 28px 24px;border-top:1px solid #1d4b68;font-size:12px;line-height:1.6;color:#8698aa;">
  이 메일은 남극캠퍼스.ai 가입 안내로 한 번만 보내드려요. 궁금한 점은 이 메일에 답장해 주세요.<br>
  <a href="${SITE_URL}" style="color:#8fd1ec;">${SITE_URL.replace("https://", "")}</a>
</td></tr>
</table>
</td></tr>
</table>
</body></html>`;
  const text = [
    `${name} 님, 환영해요! 🐧`,
    "",
    "남극캠퍼스.ai의 새 학생 아델리가 되신 걸 축하해요.",
    "남극 빙붕 위 스터디룸에서 다른 펭귄들과 함께 AI를 공부해요.",
    "",
    ...items.map(([icon, title, body]) => `${icon} ${title} — ${body}`),
    "",
    `스터디룸 입장하기: ${APP_URL}`,
    "",
    "이 메일은 남극캠퍼스.ai 가입 안내로 한 번만 보내드려요. 궁금한 점은 이 메일에 답장해 주세요.",
  ].join("\n");
  return { subject, html, text };
}

/** 간단한 버전 — 짧은 인사 + 입장 버튼 하나 (Resend 테스트용 초안) */
export function simpleWelcomeMessage(name) {
  const n = esc(name);
  const subject = `${name} 님, 남극캠퍼스.ai에 오신 걸 환영해요 🐧`;
  const html = `<!doctype html>
<html lang="ko"><body style="margin:0;padding:24px 12px;background:#f3f8fc;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#2b3a4a;">
<tr><td style="padding:32px 28px 8px;font-size:15px;line-height:1.8;">
  <img src="${SITE_URL}/assets/brand/icon-192.png" alt="남극캠퍼스.ai" width="64" height="64" style="display:block;border:0;width:64px;height:64px;border-radius:14px;margin:0 0 16px;">
  <h1 style="margin:0 0 16px;font-size:20px;color:#0b1220;">안녕하세요, ${n} 님!</h1>
  <p style="margin:0 0 12px;">남극캠퍼스.ai의 새 학생 아델리가 되신 걸 환영해요.</p>
  <p style="margin:0;">남극 빙붕 위 스터디룸에 자리를 잡고,<br>다른 펭귄들과 함께 AI 공부를 시작해 보세요.</p>
</td></tr>
<tr><td style="padding:24px 28px;">
  <a href="${APP_URL}" style="display:inline-block;background:#2fa8d9;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 24px;border-radius:10px;">스터디룸 입장하기</a>
</td></tr>
<tr><td style="padding:0 28px 28px;font-size:15px;line-height:1.8;">
  같이 하면 덜 추워요. 곧 스터디룸에서 만나요!<br>
  <strong>남극캠퍼스.ai 드림</strong>
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #e4ecf0;font-size:12px;line-height:1.6;color:#7c8a97;">
  가입 안내로 한 번만 보내드리는 메일이에요.
</td></tr>
</table>
</td></tr></table>
</body></html>`;
  const text = [
    `안녕하세요, ${name} 님!`,
    "",
    "남극캠퍼스.ai의 새 학생 아델리가 되신 걸 환영해요.",
    "남극 빙붕 위 스터디룸에 자리를 잡고, 다른 펭귄들과 함께 AI 공부를 시작해 보세요.",
    "",
    `스터디룸 입장하기: ${APP_URL}`,
    "",
    "같이 하면 덜 추워요. 곧 스터디룸에서 만나요!",
    "남극캠퍼스.ai 드림",
    "",
    "가입 안내로 한 번만 보내드리는 메일이에요.",
  ].join("\n");
  return { subject, html, text };
}

let transport = null;
function gmail(user, pass) {
  transport ??= nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  return transport;
}

/**
 * 웰컴 메일 처리 (트리거 · 테스트 공용)
 * @param root   RTDB 루트 ref
 * @param auth   Admin Auth
 * @param send   ({ to, subject, html, text }) => Promise — 실제 발송
 * @returns 기록한 state (중복이면 null)
 */
export async function handleWelcome(root, auth, uid, name, send) {
  const flag = root.child(`mail/welcome/${uid}`);
  const tx = await flag.transaction((cur) => (cur === null ? { state: "sending", at: Date.now() } : undefined));
  if (!tx.committed) return null; // 이미 보냈거나 보내는 중

  const email = await auth
    .getUser(uid)
    .then((u) => u.email)
    .catch(() => null);
  if (!email) {
    await flag.set({ state: "no-email", at: Date.now() });
    return "no-email";
  }
  try {
    await send({ to: email, ...welcomeMessage(name ?? "펭귄") });
    await flag.set({ state: "sent", at: Date.now() });
    return "sent";
  } catch (e) {
    console.error("[welcome] 발송 실패", uid, e?.message ?? e);
    await flag.set({ state: "failed", at: Date.now(), error: String(e?.message ?? e).slice(0, 200) });
    return "failed";
  }
}

export const sendWelcome = onValueCreated(
  { ref: "/users/{uid}/name", instance: "adelie-8e417-default-rtdb", region: REGION, secrets: [MAIL_APP_PASSWORD] },
  async (event) => {
    const user = process.env.MAIL_USER ?? "";
    const pass = MAIL_APP_PASSWORD.value();
    const send = async ({ to, subject, html, text }) => {
      if (EMULATOR) {
        // 에뮬레이터: 진짜 사용자에게는 절대 보내지 않음
        if (!user || !pass) return console.log("[welcome] (에뮬레이터 · 발송 생략)", to, subject);
        to = user;
      }
      if (!user || !pass) throw new Error("메일 설정 없음 (MAIL_USER · MAIL_APP_PASSWORD)");
      await gmail(user, pass).sendMail({ from: { name: "남극캠퍼스.ai", address: user }, to, subject, html, text });
    };
    const state = await handleWelcome(event.data.ref.root, getAuth(), event.params.uid, event.data.val(), send);
    console.log("[welcome]", event.params.uid, state ?? "중복 — 건너뜀");
  },
);
