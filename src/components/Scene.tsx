import { useId, type ReactNode } from 'react';
import type { SceneFocus, SceneSky } from '@/lib/ui/scene';

type Side = 'playa' | 'montana';

/** El corte entre las dos mitades, de arriba abajo. */
const CUT = 'M856,0 L744,560';
const HALF: Record<Side, string> = {
  playa: `${CUT} L-200,560 L-200,0 Z`,
  montana: `${CUT} L1800,560 L1800,0 Z`,
};
/** Dónde cae el sol: en la mitad que gana o, con empate, sobre el corte. */
const SUN: Record<Side | 'ambas', string> = {
  playa: 'translate(430 232)',
  montana: 'translate(1096 218)',
  ambas: 'translate(821 228)',
};

function Sun({ at }: { at: Side | 'ambas' }) {
  return (
    <g className="s-sun-g" transform={SUN[at]}>
      <circle className="s-sun-halo" r="68" />
      <path
        className="s-ray"
        d="M-84,-20 L-100,-24 M-62,-58 L-75,-70 M-23,-82 L-28,-98 M23,-82 L28,-98 M62,-58 L75,-70 M84,-20 L100,-24"
      />
      <circle className="s-sun" r="42" />
    </g>
  );
}

/**
 * La escena del veredicto: dos mitades enfrentadas, dibujadas a mano. A la izquierda, la
 * playa: el cabo con el faro, la arena y la ría con un velero y dos bateas. A la derecha,
 * el monte: el valle, los árboles y el sendero. La mitad que gana va a color y con el
 * sol; la otra, en gris. Es decorativa: el consejo se lee en el titular, no en el dibujo.
 * Los colores y lo que aparece en cada estado viven en `src/styles/scene.css`.
 */
export function Scene({ focus, sky }: { focus: SceneFocus; sky: SceneSky }) {
  // Ids propios por si la escena se pinta más de una vez en la misma página.
  const id = `sc${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const wins = (side: Side) => focus === side || focus === 'ambas';

  /* Cada mitad: su cielo, sus nubes y su paisaje, recortados por el corte. El sol y la
     lluvia solo caen en la que gana. */
  const half = (side: Side, clouds: ReactNode, land: ReactNode) => (
    <g className="s-side" data-side={side} data-tone={wins(side) ? 'color' : 'gris'}>
      <g clipPath={`url(#${id}-${side})`}>
        <rect className="s-sky" x="-200" width="2000" height="360" />
        <g className="s-shift">
          {focus === side && <Sun at={side} />}
          {clouds}
          {land}
        </g>
        {wins(side) && (
          <rect
            className="s-rain"
            x="-200"
            y="150"
            width="2000"
            height="410"
            fill={`url(#${id}-rain)`}
          />
        )}
      </g>
    </g>
  );
  const cloud = (cls: string, transform: string) => (
    <use href={`#${id}-cloud`} className={cls} transform={transform} />
  );

  return (
    <svg
      className="scene"
      data-focus={focus}
      data-sky={sky}
      viewBox="0 0 1600 560"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <g id={`${id}-pine`}>
          <path d="M0,-36 L11,-4 L-11,-4 Z" />
          <rect x="-1.5" y="-5" width="3" height="7" />
        </g>
        <g id={`${id}-euc`}>
          <ellipse cx="0" cy="-25" rx="8" ry="15" />
          <rect x="-1.3" y="-11" width="2.6" height="13" />
        </g>
        <path
          id={`${id}-cloud`}
          d="M20,60 a26,26 0 0 1 4,-52 a40,40 0 0 1 74,-10 a30,30 0 0 1 52,14 a24,24 0 0 1 -2,48 z"
        />
        <pattern
          id={`${id}-rain`}
          width="54"
          height="72"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(16)"
        >
          <line className="s-drop" x1="12" y1="6" x2="12" y2="28" />
          <line className="s-drop" x1="39" y1="42" x2="39" y2="64" />
        </pattern>
        <clipPath id={`${id}-playa`}>
          <path d={HALF.playa} />
        </clipPath>
        <clipPath id={`${id}-montana`}>
          <path d={HALF.montana} />
        </clipPath>
      </defs>

      {half(
        'playa',
        <>
          {cloud('s-cloud s-lone', 'translate(600 150) scale(0.62)')}
          <g className="s-bank">
            {cloud('s-cloud-2', 'translate(20 150) scale(1 0.85)')}
            {cloud('s-cloud', 'translate(150 166) scale(1.15 0.95)')}
            {cloud('s-cloud-2', 'translate(640 154) scale(1.15 0.95)')}
          </g>
        </>,
        <>
          <path
            className="s-far"
            d="M96,350 C114,340 138,320 168,318 C194,316 206,334 228,336 C248,338 262,310 292,304 C322,298 342,322 364,330 C382,336 396,332 412,336 C428,340 440,345 452,350 Z"
          />
          <path
            className="s-far"
            d="M540,350 C600,336 650,328 720,314 C800,298 860,264 950,252 C1030,242 1100,236 1170,222 C1240,208 1300,212 1380,220 C1460,228 1530,220 1600,208 L1800,208 L1800,356 L540,356 Z"
          />
          {/* Mar */}
          <rect className="s-sea1" x="-200" y="350" width="2000" height="210" />
          <path
            className="s-sea2"
            d="M-200,390 L0,390 C200,382 400,396 640,390 C860,384 1000,394 1200,388 C1400,384 1500,390 1600,388 L1600,560 L-200,560 Z"
          />
          <path
            className="s-sea3"
            d="M-200,452 L0,452 C240,440 460,462 700,452 C940,442 1100,460 1300,452 C1440,447 1540,452 1600,450 L1600,560 L-200,560 Z"
          />
          <path
            className="s-wave"
            d="M470,368 h40 M620,404 h54 M560,424 h30 M770,412 h46 M700,474 h60 M610,500 h36 M840,470 h34 M1010,372 h30 M420,372 h24"
          />

          {/* Velero y bateas */}
          <g className="s-boat" transform="translate(-92 0)">
            <path className="s-paper" d="M596,376 L596,330 L626,373 Z" />
            <path className="s-cloud-2" d="M591,376 L591,342 L570,373 Z" />
            <path className="s-ink" d="M562,378 L632,378 L620,390 L574,390 Z" />
          </g>
          <g className="s-bateas" transform="translate(-44 0)">
            <rect className="s-rock" x="690" y="364" width="50" height="4" rx="1" />
            <rect className="s-rock" x="736" y="378" width="82" height="6" rx="1.5" />
          </g>

          {/* Cabo con faro */}
          <path
            className="s-rock"
            d="M-200,408 L-200,268 L0,268 C36,256 82,256 116,270 C150,284 170,306 196,328 C222,350 250,374 304,396 L304,408 Z"
          />
          <path
            className="s-cape"
            d="M-200,268 L0,268 C36,256 82,256 116,270 C150,284 170,306 196,328 C168,318 150,308 120,300 C80,290 40,294 0,304 L-200,304 Z"
          />
          <g className="s-lighthouse">
            <path className="s-paper" d="M54,262 L58,214 L74,214 L78,262 Z" />
            <path className="s-stripe" d="M56.6,232 L75.4,232 L76.4,244 L55.6,244 Z" />
            <rect className="s-ink" x="54" y="209" width="24" height="5" rx="1" />
            <rect className="s-cyan" x="59.5" y="197" width="13" height="12" />
            <path className="s-accent" d="M56,197 L66,185 L76,197 Z" />
          </g>

          {/* Playa */}
          <path
            className="s-sand"
            d="M-200,560 L-200,394 L0,394 C90,382 196,388 304,404 C404,420 474,454 564,490 C634,518 704,542 756,560 Z"
          />
          <path
            className="s-sand-2"
            d="M-200,560 L-200,504 L0,504 C120,490 260,504 380,530 C430,541 470,551 500,560 Z"
          />
          <path
            className="s-shallow"
            d="M306,402 C406,418 476,452 566,488 C636,516 706,540 760,559 L846,560 C770,534 696,508 626,480 C536,444 456,410 356,397 Z"
          />
          <path className="s-foam" d="M306,402 C406,418 476,452 566,488 C636,516 706,540 760,559" />
          <ellipse className="s-rock" cx="470" cy="424" rx="17" ry="8" />
          <ellipse className="s-rock" cx="498" cy="434" rx="9" ry="5" />
          <g className="s-beach-kit" transform="translate(26 -44)">
            <path className="s-blue" d="M240,520 L306,510 L312,526 L246,536 Z" />
            <path className="s-paper" d="M262,517 L274,515 L280,531 L268,533 Z" />
            <path className="s-pole" d="M212,516 L212,452" />
            <path className="s-accent" d="M166,464 C172,428 252,428 258,464 Z" />
            <path
              className="s-paper"
              d="M196,464 C198,446 204,438 212,437 C220,438 226,446 228,464 Z"
            />
          </g>
        </>,
      )}

      {half(
        'montana',
        <>
          {cloud('s-cloud s-lone', 'translate(1350 140) scale(0.55)')}
          <g className="s-bank">
            {cloud('s-cloud-2', 'translate(846 162) scale(0.9 0.8)')}
            {cloud('s-cloud', 'translate(1306 150) scale(1.15 0.95)')}
          </g>
        </>,
        <>
          <path
            className="s-far"
            d="M540,350 C600,336 650,328 720,314 C800,298 860,264 950,252 C1030,242 1100,236 1170,222 C1240,208 1300,212 1380,220 C1460,228 1530,220 1600,208 L1800,208 L1800,356 L540,356 Z"
          />
          <path
            className="s-mid"
            d="M660,350 C716,340 770,338 836,324 C900,310 950,290 1020,286 C1100,282 1150,300 1230,294 C1320,286 1400,258 1490,254 C1540,252 1575,258 1600,262 L1800,262 L1800,356 L660,356 Z"
          />
          {/* El valle: en este lado no hay mar */}
          <path
            className="s-meadow"
            d="M640,372 C720,350 790,336 870,350 C960,368 1010,344 1100,338 C1240,328 1400,366 1800,330 L1800,560 L640,560 Z"
          />
          <path
            className="s-meadow-2"
            d="M640,414 C720,390 800,388 880,408 C960,428 1040,452 1160,470 L1160,560 L640,560 Z"
          />
          <g className="s-tree">
            <use href={`#${id}-pine`} transform="translate(852 408) scale(0.8)" />
            <use href={`#${id}-pine`} transform="translate(874 412) scale(1.05)" />
            <use href={`#${id}-euc`} transform="translate(898 420) scale(0.9)" />
          </g>
          {/* Monte */}
          <path
            className="s-hill"
            d="M852,560 C864,520 896,474 944,446 C1000,414 1044,396 1084,362 C1124,328 1140,282 1180,248 C1208,224 1240,206 1272,202 C1304,198 1330,210 1356,228 C1386,248 1404,254 1436,256 C1476,258 1500,240 1536,236 C1562,233 1584,238 1600,242 L1800,242 L1800,560 Z"
          />
          <g className="s-tree">
            <use href={`#${id}-pine`} transform="translate(986 426) scale(0.9)" />
            <use href={`#${id}-pine`} transform="translate(1012 412)" />
            <use href={`#${id}-euc`} transform="translate(1038 396) scale(0.95)" />
            <use href={`#${id}-pine`} transform="translate(1062 378) scale(0.9)" />
            <use href={`#${id}-pine`} transform="translate(1432 300) scale(0.9)" />
            <use href={`#${id}-euc`} transform="translate(1454 304) scale(1.1)" />
            <use href={`#${id}-pine`} transform="translate(1476 300) scale(1.25)" />
            <use href={`#${id}-pine`} transform="translate(1500 296) scale(0.85)" />
          </g>
          <path
            className="s-hill-hi"
            d="M1084,362 C1124,328 1140,282 1180,248 C1208,224 1240,206 1272,202 C1304,198 1330,210 1356,228 C1386,248 1404,254 1436,256 C1476,258 1500,240 1536,236 C1562,233 1584,238 1600,242 L1800,242 L1800,292 L1600,292 C1560,288 1524,312 1474,312 C1414,312 1384,288 1334,270 C1284,252 1244,262 1214,292 C1184,322 1152,352 1108,374 Z"
          />
          <path
            className="s-trail"
            d="M930,502 C980,482 1042,474 1088,436 C1120,408 1112,376 1140,350 C1170,322 1206,312 1220,282 C1232,256 1250,230 1278,206"
          />
          <ellipse className="s-stone" cx="1206" cy="232" rx="16" ry="9" />
          <ellipse className="s-stone" cx="1316" cy="212" rx="13" ry="8" />
          <ellipse className="s-stone" cx="1246" cy="212" rx="9" ry="6" />
          <g className="s-flag">
            <path className="s-pole" d="M1281,203 L1281,164" />
            <path className="s-accent" d="M1281,164 L1308,173 L1281,183 Z" />
          </g>
          <path
            className="s-hill-2"
            d="M1010,560 C1050,512 1110,470 1200,456 C1290,442 1360,468 1450,456 C1520,446 1570,428 1600,420 L1800,420 L1800,560 Z"
          />
          <g className="s-tree">
            <use href={`#${id}-pine`} transform="translate(1120 494) scale(1.3)" />
            <use href={`#${id}-euc`} transform="translate(1150 480) scale(1.2)" />
            <use href={`#${id}-pine`} transform="translate(1182 468) scale(1.5)" />
            <use href={`#${id}-pine`} transform="translate(1216 462) scale(1.1)" />
            <use href={`#${id}-euc`} transform="translate(1250 458) scale(1.4)" />
            <use href={`#${id}-pine`} transform="translate(1286 458) scale(1.6)" />
            <use href={`#${id}-pine`} transform="translate(1322 462) scale(1.2)" />
            <use href={`#${id}-euc`} transform="translate(1356 466) scale(1.3)" />
            <use href={`#${id}-pine`} transform="translate(1392 468) scale(1.5)" />
            <use href={`#${id}-pine`} transform="translate(1430 464) scale(1.2)" />
            <use href={`#${id}-euc`} transform="translate(1466 460) scale(1.5)" />
            <use href={`#${id}-pine`} transform="translate(1502 456) scale(1.7)" />
            <use href={`#${id}-pine`} transform="translate(1540 446) scale(1.3)" />
            <use href={`#${id}-euc`} transform="translate(1574 436) scale(1.5)" />
          </g>
        </>,
      )}

      <path className="s-cut" d={CUT} />
      {focus === 'ambas' && <Sun at="ambas" />}
    </svg>
  );
}
