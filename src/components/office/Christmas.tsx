/**
 * 연말 · 크리스마스 장식 — 12월 1일 ~ 1월 6일(한국 시간)에만 스터디룸과 바깥 풍경에 나타납니다.
 * 바닥에 서는 장식(트리 · 눈사람 · 루돌프 · 산타 · 선물)은 원래 얼음 결정 자리나 빈 구석에 두고
 * 충돌 영역을 새로 만들지 않으므로 걷는 길 · 자리는 그대로입니다.
 * 미리 보기: 주소 뒤에 ?xmas=on (끄기 ?xmas=off)
 */
import { memo, useEffect, useState } from "react";
import { WALL_BASE } from "@/shared/officeMap";
import { isYearEndSeason } from "@/shared/season";

const SNOW = "#fbfeff";
const RED = "#e5484d";
const RED_D = "#b8323a";
const GREEN = "#237a52";
const GREEN_D = "#17573a";
const GOLD = "#ffd66b";
const BLUE = "#2fa8d9";
export const XMAS_BULBS = [RED, "#3fbf7f", GOLD];

/** 지금 연말 장식을 보일지. 처음 그릴 때(서버 미리 만들기 포함)는 꺼 두고, 화면에 붙은 뒤 날짜를 읽음 */
export function useXmas(clockOffset = 0): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const force = new URLSearchParams(window.location.search).get("xmas");
    const check = () => setOn(force === "on" ? true : force === "off" ? false : isYearEndSeason(Date.now() + clockOffset));
    check();
    const t = window.setInterval(check, 10 * 60_000);
    return () => window.clearInterval(t);
  }, [clockOffset]);
  return on;
}

/** 장식이 대신 차지하는 원래 소품 (얼음 결정) */
export const XMAS_REPLACES = new Set(["crystal-1", "crystal-2", "crystal-3"]);

function starPath(cx: number, cy: number, R: number, r: number) {
  return (
    Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r : R;
      return `${i ? "L" : "M"}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`;
    }).join("") + "Z"
  );
}

function Gift({ x, y, w, h, fill, ribbon }: { x: number; y: number; w: number; h: number; fill: string; ribbon: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="2" fill={fill} />
      <rect x={x - 1} y={y} width={w + 2} height={Math.max(4, h * 0.22)} rx="2" fill={fill} stroke="#00000018" />
      <rect x={x + w / 2 - 2} y={y} width="4" height={h} fill={ribbon} />
      <path d={`M${x + w / 2} ${y}q-7 -7 -9 -1q2 3 9 1q7 2 9 -1q-2 -6 -9 1`} fill={ribbon} />
    </g>
  );
}

function Wreath({ x, y, r = 22 }: { x: number; y: number; r?: number }) {
  const n = Math.round(r * 0.9);
  return (
    <g>
      <circle cx={x} cy={y + 2} r={r} fill="none" stroke="#0b3a5e" strokeOpacity=".25" strokeWidth={r * 0.5} />
      <circle cx={x} cy={y} r={r} fill="none" stroke={GREEN_D} strokeWidth={r * 0.5} />
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return (
          <circle
            key={i}
            cx={x + Math.cos(a) * r}
            cy={y + Math.sin(a) * r}
            r={r * 0.2}
            fill={i % 2 ? GREEN : "#2f9663"}
          />
        );
      })}
      {[0.4, 1.6, 2.7, 3.9, 5.1].map((a, i) => (
        <circle key={i} cx={x + Math.cos(a) * r} cy={y + Math.sin(a) * r} r={r * 0.12} fill={i % 2 ? GOLD : RED} />
      ))}
      <path d={`M${x} ${y + r}l-${r * 0.5} -${r * 0.3}v${r * 0.6}zM${x} ${y + r}l${r * 0.5} -${r * 0.3}v${r * 0.6}z`} fill={RED} />
      <path d={`M${x} ${y + r}l-${r * 0.3} ${r * 0.7}M${x} ${y + r}l${r * 0.3} ${r * 0.7}`} stroke={RED} strokeWidth={r * 0.14} strokeLinecap="round" />
      <circle cx={x} cy={y + r} r={r * 0.14} fill={RED_D} />
    </g>
  );
}

function Stocking({ x, y, fill = RED }: { x: number; y: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 -14V0" stroke="#8a5a3b" strokeWidth="1.5" />
      <path d="M-7 0H7V20Q7 28 -2 30H-12Q-18 28 -16 22Q-14 18 -7 18Z" fill={fill} />
      <rect x="-9" y="-3" width="18" height="7" rx="3" fill={SNOW} />
      <circle cx="-12" cy="26" r="1.6" fill={SNOW} />
      <circle cx="0" cy="12" r="2" fill={GOLD} />
    </g>
  );
}

/* ============================================================
   빙벽 · 이글루 장식 — MapFloor SVG 안에 그림 (깊이 정렬 없음)
   ============================================================ */
export const XmasWall = memo(function XmasWall() {
  // 집중석 · 스탠딩석 벽 윗선을 따라 늘어진 전나무 가랜드 (카페는 랜턴 줄이 있으므로 1090까지)
  const anchors = Array.from({ length: 11 }, (_, i) => 84 + i * 100.6);
  const swags = anchors.slice(1).map((x2, i) => {
    const x1 = anchors[i];
    return { x1, x2, d: `M${x1} 80Q${(x1 + x2) / 2} 104 ${x2} 80` };
  });
  // 입구 이글루 돔을 따라 꼬마전구
  const dome = (t: number) => {
    const q = (a: number, b: number, c: number, u: number) => (1 - u) ** 2 * a + 2 * (1 - u) * u * b + u * u * c;
    return t < 0.5
      ? [q(863, 863, 938, t * 2), q(800, 754, 752, t * 2)]
      : [q(938, 1013, 1013, t * 2 - 1), q(752, 754, 800, t * 2 - 1)];
  };
  const wall = WALL_BASE - 200; // 빙벽 장식은 예전 좌표(밑선 200) 기준 + 이만큼
  return (
    <g>
      {/* 가랜드 */}
      {swags.map((s, i) => (
        <g key={i}>
          <path d={s.d} stroke={GREEN_D} strokeWidth="8" strokeLinecap="round" fill="none" />
          <path d={s.d} stroke="#2f9663" strokeWidth="4" strokeDasharray="2 5" strokeLinecap="round" fill="none" />
          {[0.2, 0.4, 0.6, 0.8].map((t, k) => {
            const x = s.x1 + (s.x2 - s.x1) * t;
            const y = 80 + 4 * t * (1 - t) * 12 + 3;
            return (
              <g key={k}>
                <rect x={x - 1.5} y={y - 2} width="3" height="3" fill="#44566a" />
                <ellipse
                  cx={x}
                  cy={y + 3.5}
                  rx="3"
                  ry="4"
                  fill={XMAS_BULBS[(i + k) % 3]}
                  className="twinkle"
                  style={{ animationDelay: `${((i * 4 + k) % 7) * 0.35}s` }}
                />
              </g>
            );
          })}
        </g>
      ))}
      {anchors.map((x, i) => (
        <g key={i}>
          <path d={`M${x} 80l-7 -5v10zM${x} 80l7 -5v10z`} fill={RED} />
          <circle cx={x} cy="80" r="2.6" fill={RED_D} />
        </g>
      ))}

      {/* 판 사이 빈 벽: 리스 · 양말 */}
      <Wreath x={455} y={150 + wall} />
      <Wreath x={765} y={150 + wall} />
      <Stocking x={1078} y={128 + wall} />
      <Stocking x={1078} y={174 + wall} fill="#2f9663" />

      {/* 카페 이글루: 간판에 산타 모자 (문은 카운터에 가려서 리스 없음) */}
      <g transform={`translate(1216 ${92 + wall}) rotate(-18)`}>
        <path d="M-12 2Q-6 -22 14 -20Q8 -10 12 2Z" fill={RED} />
        <circle cx="15" cy="-20" r="4" fill={SNOW} />
        <rect x="-15" y="-1" width="30" height="7" rx="3.5" fill={SNOW} />
      </g>

      {/* 입구 이글루: 돔 꼬마전구 + 문 위 리스 */}
      {Array.from({ length: 13 }, (_, i) => {
        const [x, y] = dome(0.04 + (i / 12) * 0.92);
        return (
          <circle
            key={i}
            cx={x}
            cy={y - 3}
            r="2.8"
            fill={XMAS_BULBS[i % 3]}
            className="twinkle"
            style={{ animationDelay: `${(i % 5) * 0.4}s` }}
          />
        );
      })}
      <Wreath x={938} y={763} r={7} />
    </g>
  );
});

/* ============================================================
   바닥에 서는 장식 (펭귄 · 소품과 y 기준 깊이 정렬)
   ============================================================ */
function Tree({ gifts = true }: { gifts?: boolean }) {
  const tiers: [number, number, number][] = [
    [110, 176, 48],
    [70, 138, 38],
    [36, 102, 28],
    [12, 66, 18],
  ];
  const balls: [number, number, string, boolean][] = [
    [22, 168, RED, false],
    [52, 172, BLUE, true],
    [80, 166, GOLD, false],
    [36, 150, GOLD, true],
    [66, 148, RED, false],
    [28, 128, BLUE, false],
    [58, 124, RED, true],
    [76, 130, GOLD, false],
    [42, 92, RED, false],
    [62, 96, GOLD, true],
    [34, 98, BLUE, true],
    [50, 56, GOLD, false],
    [40, 60, RED, true],
  ];
  return (
    <svg width="100%" height="100%" viewBox="0 0 96 196" overflow="visible" aria-hidden="true">
      <circle cx="48" cy="10" r="26" fill={GOLD} opacity=".22" className="twinkle" />
      <ellipse cx="48" cy="192" rx="46" ry="6" fill="#7cc4e4" opacity=".45" />
      <rect x="41" y="170" width="14" height="22" rx="2" fill="#8a5a3b" />
      {tiers.map(([top, bot, hw], i) => (
        <g key={i}>
          <path d={`M48 ${top}L${48 + hw} ${bot}Q48 ${bot + 10} ${48 - hw} ${bot}Z`} fill={GREEN} />
          <path d={`M48 ${top}L${48 - hw} ${bot}Q${48 - hw / 2} ${bot + 7} 48 ${bot + 5}Z`} fill={GREEN_D} opacity=".55" />
          <path
            d={`M${48 - hw + 3} ${bot - 1}Q48 ${bot + 9} ${48 + hw - 3} ${bot - 1}`}
            stroke={SNOW}
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          <path d={`M48 ${top + 2}l-5 8M48 ${top + 2}l5 8`} stroke={SNOW} strokeWidth="3" strokeLinecap="round" opacity=".8" />
        </g>
      ))}
      {/* 금빛 띠 */}
      <path d="M18 160Q48 172 82 152M26 122Q48 132 72 114M32 86Q48 94 64 80" stroke={GOLD} strokeWidth="2.2" strokeDasharray="1 4" strokeLinecap="round" fill="none" />
      {balls.map(([x, y, c, tw], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="4.2" fill={c} className={tw ? "twinkle" : undefined} style={tw ? { animationDelay: `${(i % 4) * 0.5}s` } : undefined} />
          <circle cx={x - 1.3} cy={y - 1.3} r="1.2" fill="#fff" opacity=".8" />
        </g>
      ))}
      <path d={starPath(48, 10, 11, 4.6)} fill={GOLD} stroke="#e0a92e" strokeWidth="1.5" strokeLinejoin="round" />
      {gifts && (
        <g>
          <Gift x={4} y={172} w={26} h={20} fill={RED} ribbon={GOLD} />
          <Gift x={66} y={176} w={24} h={16} fill={BLUE} ribbon={SNOW} />
          <Gift x={30} y={182} w={18} h={12} fill="#3fbf7f" ribbon={RED} />
        </g>
      )}
    </svg>
  );
}

function Snowman() {
  return (
    <svg width="100%" height="100%" viewBox="0 0 54 82" overflow="visible" aria-hidden="true">
      <ellipse cx="27" cy="80" rx="22" ry="4" fill="#7cc4e4" opacity=".45" />
      <path d="M10 38L-4 28M-4 28l-2 -6M-4 28l-6 0M44 38L58 26M58 26l1 -6M58 26l6 1" stroke="#8a5a3b" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="27" cy="62" r="18" fill={SNOW} stroke="#d6eaf4" strokeWidth="2" />
      <circle cx="27" cy="36" r="13" fill={SNOW} stroke="#d6eaf4" strokeWidth="2" />
      <circle cx="27" cy="16" r="10" fill={SNOW} stroke="#d6eaf4" strokeWidth="2" />
      {[30, 37, 58, 66].map((y) => (
        <circle key={y} cx="27" cy={y} r="1.8" fill="#24364a" />
      ))}
      <circle cx="23" cy="14" r="1.6" fill="#24364a" />
      <circle cx="31" cy="14" r="1.6" fill="#24364a" />
      <path d="M27 17l9 2l-9 2z" fill="#ff9f5a" />
      <path d="M17 26Q27 31 37 26" stroke={RED} strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M33 28l3 12" stroke={RED} strokeWidth="5" strokeLinecap="round" />
      <path d="M33 34l3 0" stroke={SNOW} strokeWidth="1.4" />
      {/* 산타 모자 */}
      <path d="M17 9Q22 -10 40 -4Q32 0 37 9Z" fill={RED} />
      <circle cx="41" cy="-4" r="3.4" fill={SNOW} />
      <rect x="15" y="6" width="24" height="6" rx="3" fill={SNOW} />
    </svg>
  );
}

/** 루돌프 — 입구 이글루(오른쪽)를 바라봄 */
function Rudolph() {
  return (
    <svg width="100%" height="100%" viewBox="0 0 64 70" overflow="visible" aria-hidden="true">
      <ellipse cx="30" cy="68" rx="24" ry="4" fill="#7cc4e4" opacity=".45" />
      {[14, 22, 36, 44].map((x, i) => (
        <g key={x}>
          <rect x={x - 2.5} y="46" width="5" height="20" rx="2" fill={i % 2 ? "#8b5733" : "#a0673f"} />
          <rect x={x - 3} y="63" width="6" height="4" rx="1.5" fill="#3b2a20" />
        </g>
      ))}
      <path d="M8 40q-6 -4 -4 -9q5 1 6 6z" fill="#a0673f" />
      <circle cx="5" cy="31" r="3" fill={SNOW} />
      <ellipse cx="28" cy="42" rx="22" ry="12" fill="#a0673f" />
      <ellipse cx="28" cy="47" rx="14" ry="5" fill="#e8c9a6" />
      {/* 목 · 목걸이 방울 */}
      <path d="M40 40L46 20L56 24L50 44Z" fill="#a0673f" />
      <path d="M41 36Q47 40 52 36" stroke={RED} strokeWidth="4" strokeLinecap="round" fill="none" />
      <circle cx="47" cy="41" r="3" fill={GOLD} stroke="#c98b52" />
      {/* 뿔 */}
      <path d="M46 14L40 0M42 4L36 2M43 7l-6 3M54 13L58 -1M57 3l5 -2M56 7l6 2" stroke="#6b4425" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      {/* 머리 */}
      <ellipse cx="51" cy="20" rx="10" ry="8.5" fill="#a0673f" />
      <ellipse cx="58" cy="24" rx="6" ry="5" fill="#b77a4c" />
      <path d="M42 15q-6 -3 -8 1q4 3 8 1z" fill="#8b5733" />
      <circle cx="52" cy="17" r="1.8" fill="#24364a" />
      <circle cx="52.6" cy="16.4" r=".6" fill="#fff" />
      {/* 빨간 코 */}
      <circle cx="63" cy="23" r="9" fill="#ff5b5b" opacity=".3" className="twinkle" />
      <circle cx="63" cy="23" r="4.4" fill="#ff3b3b" />
      <circle cx="61.6" cy="21.6" r="1.3" fill="#fff" opacity=".85" />
    </svg>
  );
}

/** 산타 — 입구 이글루(왼쪽)를 바라보며 손을 흔듦 */
function Santa() {
  return (
    <svg width="100%" height="100%" viewBox="0 0 58 78" overflow="visible" aria-hidden="true">
      <ellipse cx="30" cy="76" rx="24" ry="4" fill="#7cc4e4" opacity=".45" />
      {/* 선물 자루 */}
      <path d="M38 40Q60 38 58 62Q56 74 44 72Q34 70 36 52Z" fill="#8a5a3b" />
      <path d="M40 42q6 -8 12 -2" stroke="#6b4425" strokeWidth="3" fill="none" />
      <rect x="44" y="30" width="10" height="10" rx="1.5" fill={BLUE} transform="rotate(12 49 35)" />
      <rect x="38" y="33" width="8" height="8" rx="1.5" fill={GOLD} transform="rotate(-10 42 37)" />
      {/* 다리 · 부츠 */}
      <rect x="18" y="60" width="8" height="12" fill={RED_D} />
      <rect x="30" y="60" width="8" height="12" fill={RED_D} />
      <path d="M14 70h13v5h-15zM29 70h13v5h-13z" fill="#24364a" />
      {/* 몸 */}
      <path d="M12 62Q10 36 28 32Q44 34 44 62Z" fill={RED} />
      <rect x="11" y="58" width="34" height="6" rx="3" fill={SNOW} />
      <rect x="12" y="48" width="32" height="6" fill="#24364a" />
      <rect x="24" y="47" width="8" height="8" rx="1" fill="none" stroke={GOLD} strokeWidth="2" />
      <path d="M28 34V58" stroke={SNOW} strokeWidth="4" />
      {/* 흔드는 팔 (왼쪽 = 이글루 쪽) */}
      <g className="xmas-wave">
        <path d="M16 40Q4 34 4 22" stroke={RED} strokeWidth="7" strokeLinecap="round" fill="none" />
        <circle cx="4" cy="19" r="4.4" fill={SNOW} />
      </g>
      {/* 머리 · 수염 */}
      <circle cx="28" cy="24" r="9" fill="#f6d3b8" />
      <path d="M18 24Q16 40 28 42Q40 40 38 24Q34 30 28 30Q22 30 18 24Z" fill={SNOW} />
      <path d="M23 29q5 -3 10 0" stroke="#e3e8ee" strokeWidth="3" strokeLinecap="round" fill="none" />
      <circle cx="28" cy="26" r="2" fill="#f2a08a" />
      <circle cx="24" cy="22" r="1.4" fill="#24364a" />
      <circle cx="32" cy="22" r="1.4" fill="#24364a" />
      {/* 모자 */}
      <path d="M18 18Q20 2 34 4Q44 6 46 18Q40 12 38 18Z" fill={RED} />
      <circle cx="46" cy="18" r="3.6" fill={SNOW} />
      <rect x="16" y="14" width="24" height="6" rx="3" fill={SNOW} />
    </svg>
  );
}

function GiftPile() {
  return (
    <svg width="100%" height="100%" viewBox="0 0 46 40" overflow="visible" aria-hidden="true">
      <ellipse cx="23" cy="38" rx="22" ry="3.5" fill="#7cc4e4" opacity=".45" />
      <Gift x={2} y={18} w={22} h={20} fill="#3fbf7f" ribbon={RED} />
      <Gift x={24} y={22} w={20} h={16} fill={RED} ribbon={GOLD} />
      <Gift x={12} y={4} w={18} h={14} fill={GOLD} ribbon={RED} />
    </svg>
  );
}

type XmasKind = "tree" | "treeMid" | "treeSmall" | "snowman" | "rudolph" | "santa" | "gifts";
const XMAS_SIZE: Record<XmasKind, [number, number]> = {
  tree: [96, 196],
  treeMid: [76, 155],
  treeSmall: [64, 131],
  snowman: [54, 82],
  rudolph: [64, 70],
  santa: [58, 78],
  gifts: [46, 40],
};
/** 바닥 중앙 기준점 (캠프 좌표). 트리 · 눈사람은 얼음 결정 자리(crystal-1 · 3 · 2)를 대신함 */
const XMAS_ITEMS: { kind: XmasKind; x: number; y: number }[] = [
  { kind: "tree", x: 138, y: 246 },
  { kind: "treeSmall", x: 1468, y: 318 },
  { kind: "snowman", x: 138, y: 790 },
  { kind: "rudolph", x: 830, y: 798 },
  { kind: "santa", x: 1046, y: 798 },
  { kind: "gifts", x: 1466, y: 794 },
  // 집중 개인석: 책상 열 사이 통로 아래 끝에 트리 2그루(선물 포함) + 방 양쪽 가장자리 선물 더미
  { kind: "treeMid", x: 338, y: 796 },
  { kind: "treeMid", x: 566, y: 796 },
  { kind: "gifts", x: 134, y: 520 },
  { kind: "gifts", x: 772, y: 380 },
  { kind: "gifts", x: 772, y: 650 },
];

export const XmasProps = memo(function XmasProps() {
  return (
    <>
      {XMAS_ITEMS.map((it, i) => {
        const [w, h] = XMAS_SIZE[it.kind];
        return (
          <div
            key={i}
            className="pointer-events-none absolute"
            style={{ left: it.x - w / 2, top: it.y - h, width: w, height: h, zIndex: Math.round(it.y) }}
          >
            {it.kind === "tree" || it.kind === "treeMid" ? (
              <Tree />
            ) : it.kind === "treeSmall" ? (
              <Tree gifts={false} />
            ) : it.kind === "snowman" ? (
              <Snowman />
            ) : it.kind === "rudolph" ? (
              <Rudolph />
            ) : it.kind === "santa" ? (
              <Santa />
            ) : (
              <GiftPile />
            )}
          </div>
        );
      })}
    </>
  );
});

/* ============================================================
   책상 · 테이블 위 작은 장식 (PropSvg 안, 각 소품의 로컬 좌표)
   ============================================================ */
/** 얼음 책상 왼쪽 윗면 (x 26~50, 윗면 y≈36) */
export function DeskXmas({ variant }: { variant: number }) {
  switch (variant % 4) {
    case 0: // 미니 트리
      return (
        <g>
          <rect x="35" y="32" width="4" height="5" fill="#8a5a3b" />
          <path d="M37 14L46 33H28Z" fill={GREEN} />
          <path d="M30 30Q37 34 44 30" stroke={SNOW} strokeWidth="2" fill="none" strokeLinecap="round" />
          <circle cx="34" cy="26" r="1.6" fill={RED} />
          <circle cx="40" cy="22" r="1.6" fill={GOLD} />
          <circle cx="41" cy="29" r="1.6" fill={BLUE} />
          <path d={starPath(37, 13, 3.6, 1.6)} fill={GOLD} />
        </g>
      );
    case 1: // 사탕 지팡이
      return (
        <g>
          <path d="M38 37V20Q38 14 33 14Q28 14 28 19" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M38 37V20Q38 14 33 14Q28 14 28 19" stroke={RED} strokeWidth="4" strokeDasharray="3 3" strokeLinecap="round" fill="none" />
        </g>
      );
    case 2: // 선물 상자
      return <Gift x={28} y={24} w={16} h={13} fill={RED} ribbon={GOLD} />;
    default: // 스노글로브
      return (
        <g>
          <rect x="29" y="32" width="16" height="6" rx="2" fill="#8a5a3b" />
          <circle cx="37" cy="24" r="10" fill="#dff3fc" opacity=".9" stroke="#a9ddf1" />
          <path d="M33 30L37 20L41 30Z" fill={GREEN} />
          <circle cx="32" cy="19" r="1" fill="#fff" />
          <circle cx="41" cy="22" r="1" fill="#fff" />
          <circle cx="36" cy="16" r=".9" fill="#fff" />
        </g>
      );
  }
}

/** 스탠딩 테이블 윗면 오른쪽: 호랑가시 화분 */
export function TallTableXmas() {
  return (
    <g>
      <rect x="52" y="16" width="12" height="10" rx="2" fill={RED_D} />
      <path d="M53 16q-6 -6 -1 -8q4 2 5 8M63 16q6 -6 1 -8q-4 2 -5 8M58 16q0 -8 0 -9" stroke={GREEN} strokeWidth="4" strokeLinecap="round" fill="none" />
      <circle cx="56" cy="13" r="1.8" fill={RED} />
      <circle cx="60" cy="12" r="1.8" fill={RED} />
    </g>
  );
}

/** 카페 테이블 가운데: 호랑가시를 두른 촛불 */
export function CafeTableXmas() {
  return (
    <g>
      <circle cx="44" cy="4" r="9" fill={GOLD} opacity=".25" className="twinkle" />
      <rect x="41" y="8" width="6" height="14" rx="1.5" fill="#fff6e6" stroke="#e8dccb" />
      <path d="M44 8q-3 -4 0 -7q3 3 0 7" fill="#ffb347" />
      <path d="M36 22q4 -4 8 0q4 -4 8 0" stroke={GREEN} strokeWidth="3.4" strokeLinecap="round" fill="none" />
      <circle cx="44" cy="21" r="1.8" fill={RED} />
    </g>
  );
}

/** 카운터 주전자 위 산타 모자 (주전자 뚜껑 x 40~68, y 4) */
export function CounterXmas() {
  return (
    <g>
      <path d="M42 8Q46 -12 66 -8Q58 -4 64 8Z" fill={RED} />
      <circle cx="67" cy="-8" r="3.4" fill={SNOW} />
      <rect x="39" y="5" width="28" height="6" rx="3" fill={SNOW} />
    </g>
  );
}

/* ============================================================
   바깥 풍경 (Landscape SVG 안, 풍경 좌표)
   ============================================================ */
/** 펭귄 머리(0, -40) 위 산타 모자 — Emperor 로컬 좌표 */
export function PenguinHat() {
  return (
    <g>
      <path d="M-5 -44Q-1 -56 10 -53Q6 -50 7 -44Z" fill={RED} />
      <circle cx="10.5" cy="-53" r="2.2" fill={SNOW} />
      <rect x="-6.5" y="-46" width="14" height="3.4" rx="1.7" fill={SNOW} />
    </g>
  );
}

export function XmasSky({ baseY }: { baseY: number }) {
  return (
    <g>
      {/* 가장 높은 설산 꼭대기의 별 */}
      <circle cx="1000" cy="112" r="30" fill={GOLD} opacity=".2" className="twinkle" />
      <path d={starPath(1000, 112, 15, 6)} fill={GOLD} stroke="#e0a92e" strokeWidth="1.5" strokeLinejoin="round" />

      {/* 밤하늘을 나는 산타 썰매 + 순록 */}
      <g className="bob" style={{ animationDuration: "6s" }}>
        <g transform="translate(250 92) rotate(-6)">
          <path d="M-4 -2Q40 -16 96 -24" stroke="#c9a46a" strokeWidth="1" opacity=".7" fill="none" />
          {[0, 26, 52].map((x, i) => (
            <g key={x} transform={`translate(${44 + x} ${-12 - i * 4})`}>
              <ellipse cx="0" cy="0" rx="9" ry="4.5" fill="#a0673f" />
              <path d="M-6 3l-4 6M-2 4l-1 6M4 3l3 6M7 2l5 5" stroke="#8b5733" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M6 -2l5 -6" stroke="#a0673f" strokeWidth="3" strokeLinecap="round" />
              <circle cx="12" cy="-8" r="3.4" fill="#a0673f" />
              <path d="M11 -11l-2 -6M10 -15l-3 0M13 -11l2 -6M14 -15l3 -1" stroke="#6b4425" strokeWidth="1.2" strokeLinecap="round" />
              {i === 2 && (
                <g>
                  <circle cx="15.5" cy="-7.5" r="5" fill="#ff5b5b" opacity=".35" className="twinkle" />
                  <circle cx="15.5" cy="-7.5" r="2" fill="#ff3b3b" />
                </g>
              )}
            </g>
          ))}
          {/* 썰매 */}
          <path d="M-20 -4H8Q14 -4 14 -12V-16H0Q-4 -8 -12 -8H-20Z" fill={RED} />
          <path d="M-24 2H12Q18 2 18 -4" stroke={GOLD} strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M-14 -4V2M4 -4V2" stroke={GOLD} strokeWidth="1.6" />
          <rect x="-18" y="-18" width="9" height="9" rx="1" fill="#3fbf7f" />
          <rect x="-10" y="-22" width="8" height="10" rx="1" fill={BLUE} />
          <circle cx="4" cy="-20" r="4" fill="#f6d3b8" />
          <path d="M0 -21Q3 -30 9 -26L7 -21Z" fill={RED} />
          <path d="M0 -18q4 6 8 0" fill={SNOW} />
        </g>
      </g>

      {/* 멀리 탐험대 캠프 옆 작은 트리 */}
      <g transform={`translate(1606 ${baseY})`}>
        <path d="M0 -26L9 -6H-9Z" fill={GREEN} />
        <path d="M0 -34L7 -18H-7Z" fill={GREEN} />
        <rect x="-1.5" y="-6" width="3" height="6" fill="#8a5a3b" />
        <path d={starPath(0, -35, 3.4, 1.5)} fill={GOLD} />
        {[
          [-4, -10, RED],
          [3, -14, GOLD],
          [-2, -22, BLUE],
        ].map(([x, y, c], i) => (
          <circle key={i} cx={x as number} cy={y as number} r="1.5" fill={c as string} className="twinkle" style={{ animationDelay: `${i * 0.5}s` }} />
        ))}
      </g>
    </g>
  );
}
