/**
 * 시즌 장식 기간 — 한국 시간 기준.
 * 연말 · 크리스마스: 12월 1일 ~ 1월 6일 (매년 자동으로 다시 나옴)
 */
export function isYearEndSeason(ms: number): boolean {
  const [, m, d] = new Date(ms).toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }).split("-").map(Number);
  return m === 12 || (m === 1 && d <= 6);
}
