/**
 * 🖍️ 낙서장(Excalidraw) 글꼴을 public/excalidraw-assets/fonts 로 복사 — 외부 CDN 대신 우리 서버에서 받게
 * npm run dev · build 전에 자동으로 돌아감 (predev · prebuild). 복사본은 git 에 넣지 않음
 */
import { cpSync, existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "node_modules/@excalidraw/excalidraw/dist/prod/fonts");
const to = join(root, "public/excalidraw-assets/fonts");

if (!existsSync(from)) {
  console.error("[excalidraw] 글꼴 폴더가 없어요:", from);
  process.exit(1);
}
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
console.log("[excalidraw] 글꼴 복사 완료 →", "public/excalidraw-assets/fonts");
