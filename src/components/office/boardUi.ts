/**
 * 집중 개인석 벽 세 판(📚 자료실 · 🖍️ 낙서장 · 📺 스터디 LIVE)이 함께 쓰는 모양
 * - 아래 영역: 버튼을 판 아래쪽에서 같은 거리에 붙임(justify-end + pb) → 세 판의 버튼 높낮이가 같음
 * - 버튼: 폭 · 높이 고정 (글자 길이와 상관없이 같은 크기)
 */
export const BOARD_BODY = "flex flex-1 flex-col items-center justify-end gap-1.5 px-2 pb-3 text-center";
export const BOARD_TITLE = "flex h-5 max-w-full items-center justify-center gap-1 text-[13px] font-extrabold leading-5 tracking-wide";
export const BOARD_CTA =
  "inline-flex h-7 w-[124px] shrink-0 items-center justify-center whitespace-nowrap rounded-full text-xs font-extrabold shadow-lg";
