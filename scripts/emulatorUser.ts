/**
 * 테스트용: Auth 에뮬레이터에 이메일 계정을 만들고 메일 인증까지 마친 상태로 돌려줍니다.
 * (규칙이 이메일 · 비밀번호 가입자에게 email_verified 를 요구하기 때문)
 */
import { createUserWithEmailAndPassword, type Auth, type UserCredential } from "firebase/auth";

const AUTH_EMULATOR = "http://127.0.0.1:9099";

/** 에뮬레이터 관리 API(Bearer owner)로 인증 표시 */
export async function markEmailVerified(projectId: string, uid: string) {
  const r = await fetch(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:update`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer owner" },
    body: JSON.stringify({ localId: uid, emailVerified: true }),
  });
  if (!r.ok) throw new Error(`emailVerified 표시 실패: ${r.status} ${await r.text()}`);
}

export async function createVerifiedUser(auth: Auth, projectId: string, email: string, password = "password123"): Promise<UserCredential> {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await markEmailVerified(projectId, cred.user.uid);
  await cred.user.reload();
  await cred.user.getIdToken(true); // email_verified 가 담긴 새 토큰 → 데이터베이스 연결에도 반영
  return cred;
}
