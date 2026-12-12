/**
 * 웰컴 메일 트리거 검증 — Auth · Functions · Database 에뮬레이터
 * 실행: npm run test:welcome
 *
 * 에뮬레이터에선 실제 메일을 보내지 않음 (welcome.js: 설정이 없으면 로그만) → 기록(mail/welcome)으로 확인
 * - 새 펭귄이 닉네임을 정하면 mail/welcome/{uid} = sent 한 번
 * - 닉네임을 바꿔도 다시 보내지 않음
 * - 이미 기록이 있으면 보내지 않음 (중복 방지)
 * - 이메일 없는 계정은 no-email
 * - 본인도 mail/ 기록을 읽거나 쓸 수 없음 (서버 전용)
 */
process.env.FIREBASE_DATABASE_EMULATOR_HOST ??= "127.0.0.1:9000";
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";

import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInAnonymously, type UserCredential } from "firebase/auth";
import { createVerifiedUser } from "./emulatorUser";
import { connectDatabaseEmulator, get, getDatabase, ref, serverTimestamp, set, update, type Database } from "firebase/database";

const PROJECT = "adelie-8e417";
const NS = `${PROJECT}-default-rtdb`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const tag = Math.random().toString(36).slice(2, 6);

const admin = async (method: "GET" | "PUT" | "PATCH", path: string, body?: unknown) => {
  const res = await fetch(`http://127.0.0.1:9000/${path}.json?ns=${NS}`, {
    method,
    headers: { Authorization: "Bearer owner" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return res.json();
};

let pass = 0;
let fail = 0;
function ok(name: string, cond: boolean, extra = "") {
  if (cond) pass++;
  else fail++;
  console.log(`  ${cond ? "✓" : "✗"} ${name}${cond || !extra ? "" : `\n    ${extra}`}`);
}
async function until(cond: () => boolean | Promise<boolean>, ms = 8000) {
  const end = Date.now() + ms;
  while (!(await cond()) && Date.now() < end) await sleep(100);
  return cond();
}

interface Client {
  app: FirebaseApp;
  db: Database;
  uid: string;
}

async function client(label: string, withEmail = true): Promise<Client> {
  const app = initializeApp({ apiKey: "demo-key", projectId: PROJECT, databaseURL: `https://${NS}.firebaseio.com` }, `${label}-${tag}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const db = getDatabase(app);
  connectDatabaseEmulator(db, "127.0.0.1", 9000);
  const cred: UserCredential = withEmail
    ? await createVerifiedUser(auth, PROJECT, `${label}-${tag}@test.local`)
    : await signInAnonymously(auth);
  return { app, db, uid: cred.user.uid };
}

/** 가입 마무리(닉네임 정하기) — 실제 화면과 같은 쓰기 */
async function signUp(c: Client, name: string) {
  await update(ref(c.db), {
    [`nicknames/${name.toLowerCase()}`]: c.uid,
    [`users/${c.uid}`]: { name, role: "student", createdAt: serverTimestamp() },
  });
}

const flag = (uid: string) => admin("GET", `mail/welcome/${uid}`) as Promise<{ state?: string; at?: number } | null>;

async function main() {
  console.log("새 펭귄 → 웰컴 메일 한 번");
  const ann = await client("ann");
  await signUp(ann, `환영${tag}`);
  ok("닉네임을 정하면 발송 기록 sent", await until(async () => (await flag(ann.uid))?.state === "sent"), JSON.stringify(await flag(ann.uid)));
  const first = await flag(ann.uid);

  const renamed = `새이름${tag}`;
  await admin("PATCH", "", { [`users/${ann.uid}/name`]: renamed });
  await sleep(2500);
  ok("닉네임을 바꿔도 다시 보내지 않음", (await flag(ann.uid))?.at === first?.at);

  console.log("중복 방지");
  const bob = await client("bob");
  await admin("PUT", `mail/welcome/${bob.uid}`, { state: "sent", at: 1 });
  await signUp(bob, `중복${tag}`);
  await sleep(2500);
  ok("이미 기록이 있으면 보내지 않음", (await flag(bob.uid))?.at === 1);

  console.log("이메일 없는 계정");
  const anon = await client("anon", false);
  await signUp(anon, `익명${tag}`);
  ok("no-email 로 기록", await until(async () => (await flag(anon.uid))?.state === "no-email"), JSON.stringify(await flag(anon.uid)));

  console.log("규칙: mail/ 은 서버 전용");
  const denied = async (p: Promise<unknown>) => p.then(() => false, (e) => /permission.denied/i.test(String(e)));
  ok("본인도 읽기 불가", await denied(get(ref(ann.db, `mail/welcome/${ann.uid}`))));
  ok("본인도 쓰기 불가 (기록 지워 재발송 시도)", await denied(set(ref(ann.db, `mail/welcome/${ann.uid}`), null)));

  await Promise.all([ann, bob, anon].map((c) => deleteApp(c.app)));
  console.log(`\n${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
