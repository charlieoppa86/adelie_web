/**
 * 🖍️ 낙서장: 펭귄마다 고정 색 — 커서 · 선택 테두리 · 작성자 꼬리표 · 판 위 아바타
 * Excalidraw 는 협업자 색을 넘겨줘도 쓰지 않고 ID 로 직접 고르므로(getClientColor) 같은 계산을 그대로 따름.
 * 밝은 파스텔(명도 83%)이라 위에 쓰는 글자는 진한 색(DOODLE_INK)
 */
export const DOODLE_INK = "#0b1220";

export function doodleColorOf(uid: string) {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) hash = (hash << 5) - hash + uid.charCodeAt(i);
  return `hsl(${(Math.abs(hash) % 37) * 10}, 100%, 83%)`;
}
