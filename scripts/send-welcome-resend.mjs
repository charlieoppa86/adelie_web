/**
 * Resend 로 웰컴 메일(간단한 버전) 테스트 발송
 * 실행: node scripts/send-welcome-resend.mjs [닉네임] [받는주소]
 *
 * - 키: functions/.secret.local 의 RESEND_API_KEY=re_... (git 에 안 올라감)
 * - 도메인 인증 전에는 보내는 주소가 onboarding@resend.dev 이고,
 *   받는 주소는 **Resend 계정 이메일만** 가능 (다른 주소는 Resend 가 거절)
 * - 기본 받는 주소: functions/.env.adelie-8e417 의 MAIL_USER
 */
import { readFileSync } from "node:fs";
import { simpleWelcomeMessage } from "../functions/welcome.js";

const readEnv = (file) => {
  try {
    return Object.fromEntries(
      readFileSync(new URL(file, import.meta.url), "utf8")
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith("#") && l.includes("="))
        .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]),
    );
  } catch {
    return {};
  }
};

const key = readEnv("../functions/.secret.local").RESEND_API_KEY;
const name = process.argv[2] ?? "오스카";
const to = process.argv[3] ?? readEnv("../functions/.env.adelie-8e417").MAIL_USER;
const from = process.env.RESEND_FROM ?? "남극캠퍼스.ai <onboarding@resend.dev>";

if (!key) {
  console.error("RESEND_API_KEY 가 없어요 — functions/.secret.local 에 RESEND_API_KEY=re_... 한 줄을 넣어 주세요.");
  process.exit(1);
}
if (!to) {
  console.error("받는 주소가 없어요 — 두 번째 인자로 넣거나 functions/.env.adelie-8e417 에 MAIL_USER 를 넣어 주세요.");
  process.exit(1);
}

const { subject, html, text } = simpleWelcomeMessage(name);
const res = await fetch("https://api.resend.com/emails", {
  method: "POST",
  headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
  body: JSON.stringify({ from, to: [to], subject, html, text }),
});
const body = await res.json().catch(() => ({}));
if (!res.ok) {
  console.error(`발송 실패 (HTTP ${res.status}):`, body?.message ?? body);
  process.exit(1);
}
console.log(`발송 요청 완료 → ${to}`);
console.log(`제목: ${subject}`);
console.log(`Resend 메일 ID: ${body.id}`);
