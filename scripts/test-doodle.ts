/**
 * 🖍️ 낙서장 규칙 검증 — Auth · Database 에뮬레이터
 * 실행: npm run test:doodle
 *
 * - 누구나 새로 그릴 수 있지만, 남이 그린 것을 고치거나 지우는 건 관리자만
 * - 작성자 · 닉네임을 속일 수 없음, 너무 큰 요소 · 옛 버전으로 덮어쓰기 거부
 * - 퇴장(ban)된 펭귄은 못 그림
 * - 커서(presence)는 본인 것만, 이미지 기록은 본인 이름으로 한 번만
 * - 전체 지우기는 관리자만, 프로필 없는 계정은 읽기도 불가
 */
process.env.FIREBASE_DATABASE_EMULATOR_HOST ??= "127.0.0.1:9000";
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";

import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { createVerifiedUser } from "./emulatorUser";
import { connectDatabaseEmulator, get, getDatabase, ref, serverTimestamp, set, update, type Database } from "firebase/database";

const PROJECT = "adelie-8e417";
const NS = `${PROJECT}-default-rtdb`;
const tag = Math.random().toString(36).slice(2, 6);
const B = "doodle/main";

const admin = async (method: "GET" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown) => {
  const res = await fetch(`http://127.0.0.1:9000/${path}.json?ns=${NS}`, {
    method,
    headers: { Authorization: "Bearer owner" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return res.json();
};

let pass = 0;
let fail = 0;
function ok(name: string, cond: boolean) {
  if (cond) pass++;
  else fail++;
  console.log(`  ${cond ? "✓" : "✗"} ${name}`);
}
const allowed = (p: Promise<unknown>) => p.then(() => true, () => false);
const denied = (p: Promise<unknown>) => p.then(() => false, (e) => /permission.denied/i.test(String(e)));

interface Client {
  app: FirebaseApp;
  db: Database;
  uid: string;
  name: string;
}

async function client(label: string, opts: { profile?: boolean; role?: "admin" } = {}): Promise<Client> {
  const app = initializeApp({ apiKey: "demo-key", projectId: PROJECT, databaseURL: `https://${NS}.firebaseio.com` }, `${label}-${tag}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const db = getDatabase(app);
  connectDatabaseEmulator(db, "127.0.0.1", 9000);
  const cred = await createVerifiedUser(auth, PROJECT, `${label}-${tag}@test.local`);
  const uid = cred.user.uid;
  const name = `${label}${tag}`;
  if (opts.profile !== false) await admin("PUT", `users/${uid}`, { name, role: opts.role ?? "student", createdAt: Date.now() });
  return { app, db, uid, name };
}

const el = (c: Client, id: string, v: number, extra: Record<string, unknown> = {}) => ({
  uid: c.uid,
  name: c.name,
  v,
  d: JSON.stringify({ id, type: "freedraw", version: v, ...extra }),
  at: serverTimestamp(),
});

async function main() {
  const ann = await client("ann");
  const bob = await client("bob");
  const boss = await client("boss", { role: "admin" });
  const ghost = await client("ghost", { profile: false });
  const id = `el-${tag}`;

  console.log("그리기 · 고치기");
  ok("학생이 새로 그림", await allowed(set(ref(ann.db, `${B}/elements/${id}`), el(ann, id, 1))));
  ok("본인 것은 고칠 수 있음 (버전 올림)", await allowed(set(ref(ann.db, `${B}/elements/${id}`), el(ann, id, 3))));
  ok("본인도 옛 버전으로 덮어쓰기는 불가", await denied(set(ref(ann.db, `${B}/elements/${id}`), el(ann, id, 2))));
  ok("본인 것을 지우개로 지움 (isDeleted 표시)", await allowed(set(ref(ann.db, `${B}/elements/${id}`), el(ann, id, 4, { isDeleted: true }))));
  ok("본인도 기록 자체를 없애지는 못함", await denied(set(ref(ann.db, `${B}/elements/${id}`), null)));

  console.log("남이 그린 것");
  ok("다른 학생은 고치거나 옮길 수 없음", await denied(set(ref(bob.db, `${B}/elements/${id}`), { ...el(ann, id, 9), name: ann.name })));
  ok("다른 학생은 지울 수 없음", await denied(set(ref(bob.db, `${B}/elements/${id}`), null)));
  ok("남의 이름으로 새로 그릴 수 없음 (uid 속이기)", await denied(set(ref(bob.db, `${B}/elements/b-${tag}`), el(ann, `b-${tag}`, 1))));
  ok(
    "닉네임 속이기 불가",
    await denied(set(ref(bob.db, `${B}/elements/c-${tag}`), { ...el(bob, `c-${tag}`, 1), name: "관리자" })),
  );
  ok("관리자는 남의 것을 고칠 수 있음 (작성자는 그대로)", await allowed(set(ref(boss.db, `${B}/elements/${id}`), el(ann, id, 10))));
  ok("관리자가 고쳐도 작성자는 바꿀 수 없음", await denied(set(ref(boss.db, `${B}/elements/${id}`), el(boss, id, 11))));
  ok("관리자는 남의 것을 없앨 수 있음", await allowed(set(ref(boss.db, `${B}/elements/${id}`), null)));

  console.log("크기 · 형식");
  ok("너무 큰 요소는 거부", await denied(set(ref(ann.db, `${B}/elements/big-${tag}`), { ...el(ann, `big-${tag}`, 1), d: "x".repeat(60_001) })));
  ok("이상한 ID 는 거부", await denied(set(ref(ann.db, `${B}/elements/bad~id`), el(ann, "bad~id", 1))));

  console.log("퇴장 · 프로필 없음");
  await admin("PUT", `bans/${bob.uid}`, { until: Date.now() + 60_000, by: boss.uid });
  ok("퇴장된 펭귄은 그릴 수 없음", await denied(set(ref(bob.db, `${B}/elements/ban-${tag}`), el(bob, `ban-${tag}`, 1))));
  await admin("DELETE", `bans/${bob.uid}`);
  ok("퇴장이 풀리면 다시 그림", await allowed(set(ref(bob.db, `${B}/elements/ban-${tag}`), el(bob, `ban-${tag}`, 1))));
  ok("프로필 없는 계정은 읽기 불가", await denied(get(ref(ghost.db, `${B}/elements`))));
  ok("프로필 없는 계정은 그릴 수 없음", await denied(set(ref(ghost.db, `${B}/elements/g-${tag}`), el(ghost, `g-${tag}`, 1))));

  console.log("커서 (presence)");
  const pres = (c: Client) => ({ name: c.name, x: 10, y: 20, sel: "", idle: false, at: serverTimestamp() });
  ok("본인 커서는 올림", await allowed(set(ref(ann.db, `${B}/presence/${ann.uid}`), pres(ann))));
  ok("남의 커서는 못 올림", await denied(set(ref(ann.db, `${B}/presence/${bob.uid}`), pres(bob))));
  ok("다른 닉네임으로 커서 못 올림", await denied(set(ref(ann.db, `${B}/presence/${ann.uid}`), { ...pres(ann), name: "누구" })));

  console.log("이미지 기록");
  const fid = `f${tag}`;
  const file = (c: Client, url = `https://firebasestorage.googleapis.com/v0/b/x/o/doodle%2Fmain%2F${fid}?alt=media&token=t`) => ({
    uid: c.uid,
    url,
    mime: "image/png",
    at: serverTimestamp(),
  });
  ok("본인 이름으로 이미지 기록", await allowed(set(ref(ann.db, `${B}/files/${fid}`), file(ann))));
  ok("남이 이미지 기록을 덮어쓸 수 없음", await denied(set(ref(bob.db, `${B}/files/${fid}`), file(bob))));
  ok("우리 Storage 가 아닌 주소는 거부", await denied(set(ref(bob.db, `${B}/files/x${tag}`), file(bob, "https://evil.example/x.png"))));

  console.log("전체 지우기");
  ok("학생은 전체 지우기 불가", await denied(update(ref(ann.db, B), { elements: null, files: null })));
  ok("관리자는 전체 지우기", await allowed(update(ref(boss.db, B), { elements: null, files: null })));
  ok("지운 뒤 비어 있음", (await admin("GET", `${B}/elements`)) === null);

  await admin("DELETE", `${B}/presence/${ann.uid}`);
  await Promise.all([ann, bob, boss, ghost].map((c) => deleteApp(c.app)));
  console.log(`\n${pass}개 통과, ${fail}개 실패`);
  process.exit(fail ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
