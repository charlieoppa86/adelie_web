/**
 * 남극 빙붕 위 공부 캠프 — 바닥 레이어(깊이 정렬 없음)와 소품(펭귄과 함께 y 기준 깊이 정렬).
 * 모두 정적 SVG이고, 움직임은 CSS 애니메이션 몇 개(오로라·전구·유빙·김·물고기)만 씁니다.
 */
import { memo } from "react";
import { CafeTableXmas, CounterXmas, DeskXmas, TallTableXmas, XMAS_BULBS, XMAS_REPLACES, XmasProps, XmasWall } from "./Christmas";
import { DIVIDER_SEGMENTS, FLOOR_TRANSFORM, PROPS, SEATS, WALL_BASE, WORLD, ZONES, fy, type MapProp } from "@/shared/officeMap";

const SNOW = "#fbfeff";
const ICE_LINE = "#9fd3ea";

/** 지그재그 빙벽 윗선 (눈 처마) */
const CLIFF_TOP =
  "M78 96L120 84L170 98L215 78L270 92L330 72L390 90L450 70L515 88L575 74L640 92L700 70L760 86L820 66L880 84L940 70L1000 90L1060 72L1120 88L1180 70L1240 86L1300 68L1360 88L1420 74L1480 90L1522 80";

/* ============================================================
   바닥 레이어
   ============================================================ */
export const MapFloor = memo(function MapFloor({ xmas = false }: { xmas?: boolean }) {
  const { w, h } = WORLD;
  const [focus, standing] = ZONES;
  // 바닥 그림은 처음 설계 좌표(빙벽 밑선 200 ~ 아래 962)로 그리고 FLOOR_TRANSFORM 으로 세로를 줄임
  const top = 200;
  const bottom = 962;
  return (
    <svg className="absolute inset-0" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <defs>
        <linearGradient id="cliff" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e6f6fd" />
          <stop offset=".35" stopColor="#a9ddf1" />
          <stop offset=".8" stopColor="#57b8e0" />
          <stop offset="1" stopColor="#2f86b8" />
        </linearGradient>
        <radialGradient id="snowfield" cx=".5" cy=".45" r=".75">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".7" stopColor="#f1f9fd" />
          <stop offset="1" stopColor="#dcedf6" />
        </radialGradient>
        <linearGradient id="blueice" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c9ecfa" />
          <stop offset=".5" stopColor="#aee0f4" />
          <stop offset="1" stopColor="#9bd6ef" />
        </linearGradient>
        <radialGradient id="warm" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#ffcf7a" stopOpacity=".55" />
          <stop offset=".6" stopColor="#ffb38a" stopOpacity=".18" />
          <stop offset="1" stopColor="#ffb38a" stopOpacity="0" />
        </radialGradient>
        {/* 바람이 깎아 만든 눈결(사스트루기) */}
        <pattern id="sastrugi" width="220" height="90" patternUnits="userSpaceOnUse">
          <path
            d="M10 30q30 -10 60 0t60 0M120 70q24 -8 48 0t48 0M0 78q14 -5 28 0"
            stroke="#d6eaf4"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx="90" cy="54" r="1.4" fill="#fff" />
          <circle cx="180" cy="20" r="1.2" fill="#fff" />
        </pattern>
      </defs>

      {/* 바다 · 하늘 · 설산 · 동물은 Landscape(전체 풍경)에서 그림 */}
      <g transform={FLOOR_TRANSFORM}>
      {/* ---- 빙붕 (옆면 · 윗면 눈밭) ---- */}
      <path d="M78 214Q78 190 104 188H1496Q1522 190 1522 214V950Q1522 990 1484 992H116Q78 990 78 950Z" fill="#4aa3d4" />
      <path d="M92 972H1508M100 982H1500" stroke="#2f86b8" strokeWidth="2" opacity=".5" />
      <path d="M78 200Q78 176 104 174H1496Q1522 176 1522 200V936Q1522 966 1490 968H110Q78 966 78 936Z" fill="url(#snowfield)" />
      <path d="M78 200Q78 176 104 174H1496Q1522 176 1522 200V936Q1522 966 1490 968H110Q78 966 78 936Z" fill="url(#sastrugi)" />
      {/* 가장자리 눈더미 */}
      <path d="M82 960Q90 920 140 930Q190 900 240 936Q280 930 300 966Z" fill={SNOW} />
      <path d="M1520 560Q1484 590 1490 640Q1470 690 1520 720Z" fill={SNOW} />
      <path d="M1210 966Q1250 940 1300 950Q1350 936 1400 966Z" fill={SNOW} opacity=".9" />

      {/* ---- 구역 바닥 ---- */}
      {/* 집중석: 매끈한 청빙 */}
      <path
        d={`M${focus.rect.x1 + 2} ${top + 30}Q${focus.rect.x1 + 2} ${top + 8} 160 ${top + 6}H${focus.rect.x2 - 22}Q${focus.rect.x2 - 10} ${top + 8} ${focus.rect.x2 - 10} ${top + 30}V${bottom - 40}Q${focus.rect.x2 - 14} ${bottom - 14} ${focus.rect.x2 - 50} ${bottom - 16}H170Q${focus.rect.x1 + 4} ${bottom - 18} ${focus.rect.x1 + 2} ${bottom - 60}Z`}
        fill="url(#blueice)"
        opacity=".85"
      />
      <path
        d="M140 330l60 22l40 -10l70 28M380 260l30 40l-10 50l40 30M600 420l50 18l30 -14l60 26M200 600l40 -20l60 16M420 700l36 30l-6 46l44 20M640 560l40 -30l50 10M180 850l60 -18l50 14l40 -10M560 880l40 -24l70 8"
        stroke="#fff"
        strokeWidth="2"
        fill="none"
        opacity=".75"
      />
      <path
        d="M140 330l60 22l40 -10M600 420l50 18M420 700l36 30M560 880l40 -24"
        stroke="#7cc4e4"
        strokeWidth="1.2"
        fill="none"
        transform="translate(2 3)"
      />
      {[
        [230, 400],
        [520, 560],
        [300, 760],
        [690, 330],
        [610, 760],
      ].map(([x, y], i) => (
        <path
          key={i}
          d={`M${x} ${y}l70 -40M${x + 18} ${y + 10}l40 -24`}
          stroke="#fff"
          strokeWidth="5"
          strokeLinecap="round"
          opacity=".45"
        />
      ))}

      {/* 스탠딩석: 다져진 눈길 + 펭귄 발자국 */}
      <path
        d={`M${standing.rect.x1 + 30} ${top + 10}Q938 ${top - 4} ${standing.rect.x2 - 30} ${top + 10}Q${standing.rect.x2 - 14} 560 ${standing.rect.x2 - 26} ${bottom - 6}H${standing.rect.x1 + 26}Q${standing.rect.x1 + 14} 560 ${standing.rect.x1 + 30} ${top + 10}Z`}
        fill="#e7eff4"
      />
      <path
        d={`M${standing.rect.x1 + 30} ${top + 10}Q${standing.rect.x1 + 14} 560 ${standing.rect.x1 + 26} ${bottom - 6}M${standing.rect.x2 - 30} ${top + 10}Q${standing.rect.x2 - 14} 560 ${standing.rect.x2 - 26} ${bottom - 6}`}
        stroke="#d2e2eb"
        strokeWidth="6"
        fill="none"
      />
      {Array.from({ length: 22 }, (_, i) => {
        const y = 940 - i * 33;
        const x = 900 + (i % 2) * 22 + Math.sin(i * 0.9) * 26;
        return (
          <path key={i} d={`M${x} ${y}l-5 -9M${x} ${y}v-10M${x} ${y}l5 -9`} stroke="#b4c8d6" strokeWidth="2.4" strokeLinecap="round" />
        );
      })}

      {/* 카페석: 랜턴 불빛이 고인 눈밭 */}
      {[
        [1190, 450],
        [1390, 450],
        [1190, 650],
        [1390, 650],
        [1110, 860],
        [1290, 300],
      ].map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx={i === 5 ? 200 : 120} ry={i === 5 ? 70 : 80} fill="url(#warm)" />
      ))}
      </g>

      {/* 자리 표시 (얼음 의자 · 뜨개 방석 · 다진 눈 발판) */}
      {SEATS.map((s) =>
        s.kind === "desk" ? (
          <g key={s.id}>
            <ellipse cx={s.x} cy={s.y + 3} rx="22" ry="9" fill="#7cc4e4" opacity=".45" />
            <ellipse cx={s.x} cy={s.y} rx="20" ry="8" fill="#e3f4fb" stroke={ICE_LINE} />
          </g>
        ) : s.kind === "cafe" ? (
          <g key={s.id}>
            <ellipse cx={s.x} cy={s.y + 3} rx="22" ry="9" fill="#d85f45" opacity=".35" />
            <ellipse cx={s.x} cy={s.y} rx="20" ry="8" fill="#ec7a5f" />
            <path d={`M${s.x - 14} ${s.y - 2}h28M${s.x - 16} ${s.y + 2}h32`} stroke="#fde4de" strokeWidth="1.6" strokeDasharray="3 3" />
          </g>
        ) : s.kind === "standing" ? (
          <ellipse key={s.id} cx={s.x} cy={s.y} rx="22" ry="8" fill="#fff" stroke="#c9dde8" strokeWidth="2" />
        ) : null,
      )}

      {/* ---- 구역 경계: 얼음 블록 담 ---- */}
      {DIVIDER_SEGMENTS.map((r, i) => {
        const y2 = Math.min(r.y2, fy(bottom) - 4);
        const cx = (r.x1 + r.x2) / 2;
        const n = Math.max(1, Math.round((y2 - r.y1) / 24));
        const step = (y2 - r.y1) / n;
        return (
          <g key={i}>
            <rect x={cx - 13} y={r.y1 + 4} width="26" height={y2 - r.y1} rx="8" fill="#7cc4e4" opacity=".35" />
            {Array.from({ length: n }, (_, k) => {
              const off = k % 2 ? 2 : -2;
              return (
                <g key={k}>
                  <rect
                    x={cx - 12 + off}
                    y={r.y1 + k * step}
                    width="24"
                    height={step - 2}
                    rx="5"
                    fill="#e6f6fc"
                    stroke={ICE_LINE}
                    strokeWidth="1.5"
                  />
                  <path d={`M${cx - 7 + off} ${r.y1 + k * step + 5}l8 6`} stroke="#fff" strokeWidth="2" strokeLinecap="round" />
                </g>
              );
            })}
            {/* 블록 끝 눈 덩이 */}
            <ellipse cx={cx} cy={r.y1 + 2} rx="17" ry="8" fill={SNOW} stroke="#d6eaf4" />
            <ellipse cx={cx} cy={y2 - 2} rx="17" ry="8" fill={SNOW} stroke="#d6eaf4" />
          </g>
        );
      })}

      {/* ---- 빙하 절벽 ---- */}
      <path d={`${CLIFF_TOP}L1522 ${WALL_BASE}H78Z`} fill="url(#cliff)" />
      {/* 빙하 층리 */}
      {[120, 145, 170, 195].map((y, i) => (
        <path
          key={y}
          d={`M78 ${y}q120 ${i % 2 ? 6 : -6} 240 0t240 0t240 0t240 0t240 0t240 0`}
          stroke="#eaf8fe"
          strokeOpacity={0.5 - i * 0.08}
          strokeWidth="2"
          fill="none"
        />
      ))}
      {/* 크레바스 */}
      {[110, 250, 352, 505, 720, 860, 1010, 1100, 1470].map((x, i) => (
        <path key={x} d={`M${x} ${92 + (i % 3) * 4}l-6 ${60 + (i % 4) * 12}l10 -8l4 ${30 - (i % 3) * 6}z`} fill="#2f86b8" opacity=".55" />
      ))}
      {/* 눈 처마 */}
      <path d={CLIFF_TOP} stroke={SNOW} strokeWidth="12" strokeLinejoin="round" strokeLinecap="round" fill="none" />
      <path d={CLIFF_TOP} stroke="#d6eaf4" strokeWidth="3" fill="none" transform="translate(0 6)" />
      {/* 고드름 */}
      <path
        d={Array.from({ length: 48 }, (_, i) => {
          const x = 90 + i * 29.5;
          const len = 8 + ((i * 7) % 5) * 4;
          return `M${x} ${WALL_BASE}l5 ${len}l5 -${len}`;
        }).join("")}
        fill="#eaf8fe"
      />
      <path d={`M78 ${WALL_BASE}H1522`} stroke="#8fd1ec" strokeWidth="5" />

      {/* ---- 빙벽 장식: 벽이 높아진 만큼 아래로 (밑선 200 → WALL_BASE) ---- */}
      <g transform={`translate(0 ${WALL_BASE - 200})`}>
      {/* 집중석 벽: 왼쪽 📚 자료 보드 + 오른쪽 📺 스터디 LIVE — HTML 로 그 위에 그림 (LibraryBoard.tsx · LectureScreen.tsx, 좌표는 officeMap) */}

      {/* 스탠딩석 벽: 📅 강의 일정 판 — HTML 로 그림 (ScheduleBoard.tsx) */}

      {/* 카페석 벽: 빙벽에 붙여 지은 이글루 카페 */}
      <g>
        <path d="M1130 200Q1130 62 1285 58Q1440 62 1440 200Z" fill="#f4fbfe" stroke="#a9ddf1" strokeWidth="3" />
        <path
          d="M1140 170H1430M1150 140H1420M1168 112H1402M1196 86H1374M1230 66H1340M1200 200V170M1260 200V170M1320 200V170M1380 200V170M1180 170V140M1240 170V140M1330 170V140M1400 170V140M1210 140V112M1290 140V112M1360 140V112M1240 112V86M1320 112V86"
          stroke="#c9e6f3"
          strokeWidth="2"
          fill="none"
        />
        <path d="M1245 200V160Q1245 132 1285 132Q1325 132 1325 160V200Z" fill="#163a57" />
        <path d="M1255 200V164Q1255 142 1285 142Q1315 142 1315 164V200Z" fill="#ffcf7a" opacity=".55" />
        <rect x="1212" y="92" width="146" height="30" rx="6" fill="#8a5a3b" />
        <text x="1285" y="113" textAnchor="middle" fontSize="15" fontWeight="800" fill="#ffd66b">
          ☕ ADELIE CAFÉ
        </text>
        <text x="1235" y="158" textAnchor="end" fontSize="11" fontWeight="800" fill="#c25a40">
          빙하 라떼 · 핫초코
        </text>
        <text x="1335" y="158" fontSize="11" fontWeight="800" fill="#c25a40">
          크릴 쿠키 🐟
        </text>
      </g>
      {/* 랜턴 줄 */}
      <path d="M1096 54V200M1486 54V200" stroke="#8fd1ec" strokeWidth="6" strokeLinecap="round" />
      <path d="M1096 60Q1190 104 1290 64Q1390 104 1486 60" stroke="#44566a" strokeWidth="2" fill="none" />
      {Array.from({ length: 13 }, (_, i) => {
        const t = i / 12;
        const x = 1096 + t * 390;
        const y = 62 + Math.sin(((t * 2) % 1) * Math.PI) * 20;
        return (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="5"
            fill={(xmas ? XMAS_BULBS : ["#ffd66b", "#f6a894", "#ffcf7a"])[i % 3]}
            className="twinkle"
            style={{ animationDelay: `${(i % 5) * 0.4}s` }}
          />
        );
      })}

      </g>

      {/* 구역 명판 없음: 집중 개인석 자리는 스터디 LIVE 스크린이 아래까지 차지, 스탠딩석 · 카페는 원래 명판 없음 */}

      {/* ---- 입구: 카페 이글루를 닮은 눈벽돌 이글루. 새로 들어온 펭귄은 이 문 앞(SPAWN)에 나타남 ---- */}
      <g>
        <ellipse cx="938" cy="804" rx="92" ry="8" fill="#9fdcf5" opacity=".3" />
        {/* 돔 */}
        <path d="M863 800Q863 754 938 752Q1013 754 1013 800Z" fill="#f4fbfe" stroke="#a9ddf1" strokeWidth="3" />
        {/* 눈벽돌 줄눈 */}
        <path
          d="M865 788H1011M870 776H1006M882 764H994M890 800V788M986 800V788M880 788V776M996 788V776M904 776V764M972 776V764M920 764V755M956 764V755"
          stroke="#c9e6f3"
          strokeWidth="2"
          fill="none"
        />
        {/* 눈 처마 */}
        <path d="M880 764Q904 751 938 750Q972 751 996 764" stroke={SNOW} strokeWidth="6" strokeLinecap="round" fill="none" />
        {/* 문: 따뜻한 불빛 */}
        <path d="M914 800V784Q914 770 938 770Q962 770 962 784V800Z" fill="#163a57" />
        <path d="M921 800V786Q921 776 938 776Q955 776 955 786V800Z" fill="#ffcf7a" opacity=".55" />
      </g>
      {/* 입구 문패: 얼음판 앞면에 새김 (펭귄 이름표와 겹치지 않게 바닥 아래) */}
      <text x="938" y={fy(984)} textAnchor="middle" fontSize="11" fontWeight="800" fill="#eaf8fe" letterSpacing="1">
        {xmas ? "🎄 입구 · MERRY CHRISTMAS" : "🐧 입구 · WELCOME"}
      </text>

      {/* 연말 장식: 빙벽 가랜드 · 리스 · 양말 · 이글루 전구 (Christmas.tsx) */}
      {xmas && <XmasWall />}
    </svg>
  );
});

/**
 * 행사 현수막: 집중 개인석 맨 아래 줄 책상 앞 바닥에 얼음 기둥 두 개로 세운 가로 현수막 (600 × 120, 원본과 같은 5:1).
 * 원본 이미지에서 로고 · 글씨를 따로 잘라(색 프로필 없음) 판 위에 다시 배치 — 로고는 글씨 대비 원본보다 약 1.7배 크게.
 * 소품처럼 바닥(y) 기준으로 깊이 정렬 → 뒤쪽 트리 · 책상 아랫단은 현수막 뒤로, 앞을 지나는 펭귄은 앞으로 보임.
 * 행사가 끝나면 BANNER 를 null 로 바꾸면 기둥까지 함께 사라짐
 */
const BANNER: {
  alt: string;
  /** 왼쪽 로고 · 오른쪽 글씨 이미지와 그 픽셀 크기 */
  logo: { src: string; w: number; h: number };
  text: { src: string; w: number; h: number };
} | null = {
  alt: "센추리21 브런치데이, 어서오세요!",
  logo: { src: "/decor/century21-logo.png", w: 1260, h: 155 },
  text: { src: "/decor/century21-text.png", w: 1200, h: 415 },
};
/** 현수막 판 위치 (캠프 좌표). 맨 아래 줄 책상 자리(y 701) 바로 아래부터 얼음판 그림 끝(y 823)까지 — 그 줄에 앉은 펭귄을 가리지 않게. 아래 전구 끝(약 842)까지 화면에 담기도록 CAMP_FOCUS 아래 끝을 맞춰 둠. BANNER_GROUND 는 기둥이 눈에 꽂힌 곳 */
const BANNER_BOX = { x: 170, y: 704, w: 600, h: 120 } as const;
const BANNER_GROUND = 824;
/** 원본 이미지 1px → 현수막 px: 글씨 · 로고 (로고가 글씨보다 1.67배) */
const BANNER_TEXT_SCALE = 0.15;
const BANNER_LOGO_SCALE = 0.25;
const BANNER_BG = "#282828";
const BANNER_GOLD = "#bfb08a";

/** 전구 불빛이 한 칸 옮겨 가는 시간(초) — globals.css 의 .bulb-chase 한 바퀴(3칸)와 맞춤 */
const BULB_STEP = 0.35;
const BULB_COLORS = ["#ff4d5e", "#ffd23f", "#3ddc84", "#3fa9ff", "#ff7ad9", "#ff9f1c"];
/** 현수막 둘레 전구 자리: 위 · 아래 가장자리에 약 22px 간격 (양옆 · 모서리는 기둥과 겹쳐서 뺌). r 은 전구가 바깥을 향하도록 돌리는 각도 */
function bannerBulbs(bx: number, by: number, w: number, h: number) {
  const out: { x: number; y: number; r: number; c: string }[] = [];
  const n = Math.round(w / 22);
  for (let i = 1; i < n; i++) out.push({ x: bx + (w * i) / n, y: by - 2, r: 180, c: "" });
  for (let i = n - 1; i > 0; i--) out.push({ x: bx + (w * i) / n, y: by + h + 2, r: 0, c: "" });
  return out.map((b, i) => ({ ...b, c: BULB_COLORS[i % BULB_COLORS.length] }));
}

/** 0 ~ 1 사이 고정 난수 (그릴 때마다 같은 모양) */
const rand = (i: number) => {
  const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** 현수막 윗면에 쌓인 눈 · 흘러내린 눈 자국 · 아랫변 고드름 */
function BannerSnow({ bx, by, w, h }: { bx: number; by: number; w: number; h: number }) {
  const x0 = bx - 4;
  const x1 = bx + w + 4;
  const step = 26;
  const n = Math.round((x1 - x0) / step);
  const dx = (x1 - x0) / n;
  // 윗선: 봉긋봉긋한 눈 더미 (높이 8 ~ 15) — 전구가 눈에 꽂힌 것처럼 보이게 두툼하게
  let top = `M${x0} ${by + 3}`;
  for (let i = 0; i < n; i++) {
    const xa = x0 + dx * i;
    const hgt = 8 + rand(i) * 7;
    top += `Q${xa + dx / 2} ${by - hgt * 1.7} ${xa + dx} ${by - 3}`;
  }
  // 아랫선(오른쪽 → 왼쪽): 판 위로 7px 덮고, 군데군데 흘러내린 눈 (길이 7 ~ 23)
  const base = by + 7;
  let bottom = `L${x1} ${base}`;
  for (let i = n - 1; i >= 0; i--) {
    const xc = x0 + dx * (i + 0.5) + (rand(i + 50) - 0.5) * dx * 0.5;
    if (rand(i + 100) < 0.65) {
      const len = 7 + rand(i + 150) * 16;
      const r = 3 + rand(i + 200) * 2.6;
      bottom += `L${xc + r} ${base}C${xc + r} ${base + len} ${xc - r} ${base + len} ${xc - r} ${base}`;
    }
  }
  const d = `${top}${bottom}L${x0} ${base}Z`;
  // 고드름: 아랫변 전구 사이사이 (전구 간격의 가운데)
  const bulbN = Math.round(w / 22);
  const icicles = Array.from({ length: bulbN }, (_, i) => {
    const x = bx + (w * (i + 0.5)) / bulbN;
    const len = 4 + rand(i + 300) * 7;
    return `M${x - 2} ${by + h}L${x} ${by + h + len}L${x + 2} ${by + h}Z`;
  }).join("");
  return (
    <g>
      {/* 눈 그늘(살짝 아래로) → 눈 → 반짝이 */}
      <path d={d} transform="translate(0 1.6)" fill="#b9dcef" />
      <path d={d} fill={SNOW} />
      {Array.from({ length: 14 }, (_, i) => (
        <circle key={i} cx={x0 + rand(i + 400) * (x1 - x0)} cy={by - 4 - rand(i + 450) * 6} r={0.7 + rand(i + 500) * 0.6} fill="#ffffff" />
      ))}
      <path d={icicles} fill="#e6f6fd" stroke="#a9ddf1" strokeWidth=".6" strokeLinejoin="round" />
      {/* 아랫변 모서리에 걸린 눈 뭉치 */}
      <path d={`M${bx - 3} ${by + h + 1}q4 -6 11 -2q5 -3 8 2z`} fill={SNOW} />
      <path d={`M${bx + w + 3} ${by + h + 1}q-4 -6 -11 -2q-5 -3 -8 2z`} fill={SNOW} />
    </g>
  );
}

function EventBanner() {
  if (!BANNER) return null;
  const { x, y, w, h } = BANNER_BOX;
  const pad = 8; // 기둥이 판 밖으로 나오는 만큼
  const top = y - 16;
  const left = x - pad;
  const W = w + pad * 2;
  const H = BANNER_GROUND - top + 4;
  // 아래 SVG 는 (left, top) 기준 좌표
  const bx = pad;
  const by = y - top;
  const poles = [pad - 4, pad + w + 4];
  const ground = BANNER_GROUND - top;
  // 로고 | 구분선 | 글씨 를 판 가운데에 나란히
  const logoW = BANNER.logo.w * BANNER_LOGO_SCALE;
  const logoH = BANNER.logo.h * BANNER_LOGO_SCALE;
  const textW = BANNER.text.w * BANNER_TEXT_SCALE;
  const textH = BANNER.text.h * BANNER_TEXT_SCALE;
  const gap = 20;
  const startX = bx + (w - (logoW + gap * 2 + textW)) / 2;
  const midY = by + h / 2;
  const lineX = startX + logoW + gap;
  return (
    <div
      className="pointer-events-none absolute"
      style={{ left, top, width: W, height: H, zIndex: BANNER_GROUND }}
      role="img"
      aria-label={BANNER.alt}
    >
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} overflow="visible" aria-hidden="true">
        {/* 기둥: 눈에 꽂힌 얼음 막대 + 꼭대기 눈뭉치 */}
        {poles.map((px) => (
          <g key={px}>
            <ellipse cx={px} cy={ground} rx="12" ry="4" fill="#7cc4e4" opacity=".4" />
            <rect x={px - 4} y={6} width="8" height={ground - 6} rx="4" fill="#8fd1ec" />
            <rect x={px - 1.4} y={8} width="2.8" height={ground - 10} rx="1.4" fill="#e6f6fd" opacity=".8" />
            <circle cx={px} cy={6} r="7" fill={SNOW} stroke="#a9ddf1" strokeWidth="1.5" />
          </g>
        ))}
        {/* 끈 */}
        <path
          d={[by + 6, by + h / 2, by + h - 8]
            .map((sy) => `M${poles[0]} ${sy}L${bx + 3} ${sy}M${poles[1]} ${sy}L${bx + w - 3} ${sy}`)
            .join("")}
          stroke="#44566a"
          strokeWidth="1.6"
        />
        {/* 가독성: 판 전체(배경 · 테두리 · 이미지)를 함께 채도 ↑↑ · 대비 ↑ → 금색은 선명한 금빛, 흰 글씨는 새하얗게, 배경은 거의 검정 */}
        <defs>
          <filter id="event-banner-pop" colorInterpolationFilters="sRGB">
            <feColorMatrix type="saturate" values="2.6" />
            <feComponentTransfer>
              <feFuncR type="linear" slope="1.35" intercept="-0.175" />
              <feFuncG type="linear" slope="1.35" intercept="-0.175" />
              <feFuncB type="linear" slope="1.35" intercept="-0.175" />
            </feComponentTransfer>
          </filter>
        </defs>
        {/* 그림자 + 판 + 금색 이중 테두리 */}
        <rect x={bx + 4} y={by + 5} width={w} height={h} rx="3" fill="#163a57" opacity=".25" />
        <g filter="url(#event-banner-pop)">
          <rect x={bx} y={by} width={w} height={h} rx="3" fill={BANNER_BG} />
          <rect x={bx + 5} y={by + 5} width={w - 10} height={h - 10} fill="none" stroke={BANNER_GOLD} strokeWidth="2" />
          <rect x={bx + 8.5} y={by + 8.5} width={w - 17} height={h - 17} fill="none" stroke={BANNER_GOLD} strokeOpacity=".45" strokeWidth=".8" />
          <image href={BANNER.logo.src} x={startX} y={midY - logoH / 2} width={logoW} height={logoH} />
          <rect x={lineX} y={midY - h * 0.26} width="1.6" height={h * 0.52} fill={BANNER_GOLD} />
          <image href={BANNER.text.src} x={lineX + gap} y={midY - textH / 2} width={textW} height={textH} />
        </g>
        {/* 가장자리 꼬마전구: 판 둘레 전선 + 바깥쪽으로 매달린 형형색색 전구.
            세 개마다 하나씩 불이 들어오고, 그 자리가 시계 방향으로 돌아감 (bulb-chase, globals.css) */}
        <rect x={bx - 2} y={by - 2} width={w + 4} height={h + 4} rx="4" fill="none" stroke="#1d2b38" strokeWidth="1.4" />
        {/* 눈: 판 윗면에 소복이 쌓인 눈(아래로 흘러내린 자국) + 아랫변 고드름 — 남극 풍경과 어울리게 */}
        <BannerSnow bx={bx} by={by} w={w} h={h} />
        {bannerBulbs(bx, by, w, h).map((b, i) => (
          <g key={i} transform={`translate(${b.x} ${b.y}) rotate(${b.r}) scale(1.25)`}>
            <rect x="-1.6" y="-1" width="3.2" height="3" rx=".6" fill="#44566a" />
            <g className="bulb-chase" style={{ animationDelay: `${(i % 3) * BULB_STEP - BULB_STEP * 3}s` }}>
              <circle cy="6" r="7" fill={b.c} opacity=".4" />
              <ellipse cy="5.6" rx="2.8" ry="3.7" fill={b.c} />
              <ellipse cx="-.9" cy="4.4" rx=".8" ry="1.2" fill="#fff" opacity=".8" />
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* ============================================================
   소품 (y 기준 깊이 정렬)
   ============================================================ */
const SIZE: Record<MapProp["kind"], [number, number]> = {
  desk: [132, 80],
  tallTable: [80, 92],
  cafeTable: [92, 64],
  snowBench: [320, 56],
  counter: [368, 92],
  crystal: [46, 72],
  lantern: [40, 120],
};

function PropSvg({ kind, variant, xmas }: { kind: MapProp["kind"]; variant: number; xmas: boolean }) {
  const [w, h] = SIZE[kind];
  const common = { width: w, height: h, viewBox: `0 0 ${w} ${h}`, "aria-hidden": true, overflow: "visible" } as const;
  switch (kind) {
    case "desk":
      // 얼음을 깎은 책상 + 왼쪽 눈 블록 바람막이
      return (
        <svg {...common}>
          <ellipse cx="68" cy="78" rx="62" ry="5" fill="#7cc4e4" opacity=".35" />
          <rect x="0" y="40" width="16" height="38" rx="4" fill={SNOW} stroke="#d6eaf4" />
          <rect x="2" y="16" width="16" height="26" rx="4" fill={SNOW} stroke="#d6eaf4" />
          <rect x="8" y="46" width="120" height="32" rx="6" fill="#8fd1ec" />
          <path d="M20 50l14 24M60 50l10 20M100 52l12 22" stroke="#bfe6f7" strokeWidth="3" strokeLinecap="round" />
          <rect x="8" y="34" width="120" height="20" rx="6" fill="#e6f6fc" stroke="#fff" strokeWidth="2" />
          <path d="M14 36q12 -6 24 0t24 0t24 0t24 0t14 0" stroke={SNOW} strokeWidth="5" strokeLinecap="round" fill="none" />
          {xmas && <DeskXmas variant={variant} />}
          {variant % 3 === 0 && (
            <g>
              <circle cx="112" cy="26" r="16" fill="#ffd66b" opacity=".25" />
              <rect x="105" y="20" width="14" height="16" rx="3" fill="#fff6d1" stroke="#c98b52" strokeWidth="2" />
              <path d="M106 20h12l-2 -4h-8z" fill="#c98b52" />
            </g>
          )}
          {variant % 3 === 1 && (
            <g>
              <rect x="104" y="26" width="14" height="11" rx="3" fill="#ec7a5f" />
              <path
                d="M107 24q2 -6 0 -11M113 24q2 -6 0 -11"
                stroke="#fff"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
                className="steam"
              />
            </g>
          )}
          {variant % 3 === 2 && (
            <g>
              <rect x="100" y="30" width="20" height="5" rx="1" fill="#2fa8d9" />
              <rect x="102" y="25" width="18" height="5" rx="1" fill="#ffd66b" />
            </g>
          )}
        </svg>
      );
    case "tallTable":
      // 얼음 기둥 테이블
      return (
        <svg {...common}>
          <ellipse cx="40" cy="88" rx="26" ry="5" fill="#7cc4e4" opacity=".45" />
          <path d="M30 32L28 88H52L50 32Z" fill="#a9ddf1" />
          <path d="M34 36L33 84M44 38L46 82" stroke="#e6f6fc" strokeWidth="2" />
          <ellipse cx="40" cy="32" rx="38" ry="12" fill="#7cc4e4" />
          <ellipse cx="40" cy="28" rx="38" ry="12" fill="#e6f6fc" stroke="#fff" strokeWidth="2" />
          <path d="M8 26q8 -8 18 -6q8 -6 18 -2q10 -4 20 2q8 0 10 4" stroke={SNOW} strokeWidth="5" strokeLinecap="round" fill="none" />
          <rect x="30" y="20" width="18" height="12" rx="2" fill="#ffd66b" transform="rotate(-10 39 26)" />
          {xmas && <TallTableXmas />}
        </svg>
      );
    case "cafeTable":
      // 얼음 드럼 테이블 + 코코아
      return (
        <svg {...common}>
          <ellipse cx="46" cy="62" rx="24" ry="4" fill="#7cc4e4" opacity=".45" />
          <rect x="34" y="28" width="24" height="34" rx="6" fill="#a9ddf1" />
          <path d="M40 32v26M50 32v26" stroke="#e6f6fc" strokeWidth="2" />
          <ellipse cx="46" cy="30" rx="44" ry="15" fill="#7cc4e4" />
          <ellipse cx="46" cy="26" rx="44" ry="15" fill="#e6f6fc" stroke="#fff" strokeWidth="2" />
          <path d="M6 26q20 -12 40 -12t40 12" stroke={SNOW} strokeWidth="4" fill="none" strokeLinecap="round" />
          <rect x="20" y="16" width="13" height="11" rx="3" fill="#ec7a5f" />
          <path d="M24 14q2 -5 0 -9" stroke="#fff" strokeWidth="2" fill="none" className="steam" />
          <circle cx="62" cy="24" r="8" fill="#fff8ef" stroke="#e8dccb" />
          <circle cx="60" cy="22" r="3" fill="#c98b52" />
          <circle cx="66" cy="25" r="3" fill="#c98b52" />
          {xmas && <CafeTableXmas />}
        </svg>
      );
    case "snowBench":
      // 눈을 깎은 벤치 + 뜨개 담요
      return (
        <svg {...common}>
          <ellipse cx="160" cy="52" rx="160" ry="6" fill="#7cc4e4" opacity=".35" />
          <rect x="0" y="8" width="320" height="44" rx="16" fill={SNOW} stroke="#d6eaf4" strokeWidth="2" />
          <path d="M80 10V50M160 10V50M240 10V50M0 30H320" stroke="#e1eef5" strokeWidth="2" />
          {[
            [34, xmas ? "#e5484d" : "#ec7a5f"],
            [128, xmas ? "#2f9663" : "#ffd66b"],
            [222, xmas ? "#e5484d" : "#ec7a5f"],
          ].map(([x, c]) => (
            <g key={x as number}>
              <rect x={x as number} y="4" width="64" height="40" rx="8" fill={c as string} />
              <path
                d={`M${(x as number) + 4} 14h56M${(x as number) + 4} 24h56M${(x as number) + 4} 34h56`}
                stroke="#fff"
                strokeOpacity=".55"
                strokeWidth="2"
                strokeDasharray="4 4"
              />
            </g>
          ))}
        </svg>
      );
    case "counter":
      // 얼음 블록 바 카운터
      return (
        <svg {...common}>
          <ellipse cx="184" cy="90" rx="184" ry="5" fill="#7cc4e4" opacity=".35" />
          {[0, 1].map((row) =>
            Array.from({ length: 8 }, (_, i) => (
              <rect
                key={`${row}-${i}`}
                x={4 + i * 45 + (row ? 22 : 0) - (row && i === 7 ? 22 : 0)}
                y={50 + row * 20}
                width={row && i === 7 ? 22 : 44}
                height="19"
                rx="4"
                fill="#d9f0fa"
                stroke={ICE_LINE}
              />
            )),
          )}
          <rect x="4" y="30" width="360" height="22" rx="8" fill="#e6f6fc" stroke="#fff" strokeWidth="2" />
          <path
            d="M10 32q20 -7 40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t30 0"
            stroke={SNOW}
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
          {/* 주전자 · 보온병 */}
          <path d="M40 30V14Q40 4 54 4Q68 4 68 14V30Z" fill="#ec7a5f" />
          <path d="M68 14q12 2 12 12" stroke="#ec7a5f" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M52 2q2 -6 0 -12M58 2q2 -6 0 -12" stroke="#fff" strokeWidth="2" fill="none" className="steam" />
          {xmas && <CounterXmas />}
          <rect x="92" y="8" width="16" height="24" rx="4" fill="#2fa8d9" />
          {/* 쿠키 유리병 */}
          <rect x="150" y="6" width="56" height="26" rx="8" fill="#eaf8fe" opacity=".85" stroke="#a9ddf1" />
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={164 + i * 14} cy="22" r="5.5" fill="#c98b52" />
          ))}
          {[0, 1, 2].map((i) => (
            <rect key={i} x={262 + i * 16} y="18" width="12" height="14" rx="3" fill={["#fff", "#5ff2c1", "#ffd66b"][i]} />
          ))}
          <text x="184" y="66" textAnchor="middle" fontSize="12" fontWeight="800" fill="#1d8fc0">
            ORDER HERE
          </text>
        </svg>
      );
    case "crystal":
      // 얼음 결정 (펜텐테)
      return (
        <svg {...common}>
          <ellipse cx="23" cy="70" rx="20" ry="4" fill="#7cc4e4" opacity=".4" />
          <path d="M6 70L12 30L18 70Z" fill="#bfe6f7" />
          <path d="M14 70L23 6L32 70Z" fill="#e6f6fc" stroke="#a9ddf1" />
          <path d="M28 70L36 24L42 70Z" fill="#a9ddf1" />
          <path d="M23 12L21 60" stroke="#fff" strokeWidth="2" />
        </svg>
      );
    case "lantern":
      return (
        <svg {...common}>
          <circle cx="20" cy="22" r="36" fill="#ffcf7a" opacity=".22" />
          <rect x="17" y="34" width="6" height="80" rx="3" fill="#a9ddf1" />
          <ellipse cx="20" cy="116" rx="14" ry="5" fill={SNOW} stroke="#d6eaf4" />
          <path d="M8 14H32L30 36H10Z" fill="#fff6d1" stroke="#c98b52" strokeWidth="2.5" />
          <path d="M6 14L20 2L34 14Z" fill="#8a5a3b" />
          <circle cx="20" cy="25" r="5" fill="#ffb347" />
        </svg>
      );
  }
}

/** 소품 하나를 바닥 중앙(x, y) 기준으로 배치. zIndex는 y (펭귄과 깊이 정렬) */
export const MapProps = memo(function MapProps({ xmas = false }: { xmas?: boolean }) {
  return (
    <>
      {PROPS.map((p, i) => {
        if (xmas && XMAS_REPLACES.has(p.id)) return null;
        const [w, h] = SIZE[p.kind];
        return (
          <div
            key={p.id}
            className="pointer-events-none absolute"
            style={{ left: p.x - w / 2, top: p.y - h, width: w, height: h, zIndex: Math.round(p.y) }}
          >
            <PropSvg kind={p.kind} variant={i} xmas={xmas} />
          </div>
        );
      })}
      {xmas && <XmasProps />}
      <EventBanner />
    </>
  );
});
