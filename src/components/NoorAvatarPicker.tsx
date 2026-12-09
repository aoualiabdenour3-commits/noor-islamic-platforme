/**
 * Adapted from Kokonut UI Avatar Picker v2.0.0 (MIT).
 * https://github.com/kokonut-labs/kokonutui
 */

import { Dices } from "lucide-react";
import {
  type AnimationPlaybackControls,
  animate,
  LayoutGroup,
  MotionConfig,
  type MotionValue,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import {
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { useLanguage } from "../i18n/LanguageContext";
import {
  AVATAR_VARIANT_COUNT,
  createAvatarConfiguration,
  type AvatarCategory,
  type AvatarConfiguration,
} from "../services/backend/profile";
import "./noor-avatar-picker.css";

type RGB = readonly [number, number, number];
type FaceShape = {
  headW: number;
  headH: number;
  headSquare: number;
  chin: number;
  hairVolume: number;
  hairFringe: number;
  hairPart: number;
  hairLength: number;
  eyeGap: number;
  eyeY: number;
  eyeRx: number;
  eyeRy: number;
  browTilt: number;
  browLift: number;
  browWeight: number;
  mouthW: number;
  mouthCurve: number;
  mouthOpen: number;
  nose: number;
  glasses: number;
  cheeks: number;
  shoulders: number;
};

type Face = {
  category: AvatarCategory;
  shape: FaceShape;
  bg: RGB;
  skin: RGB;
  hair: RGB;
  shirt: RGB;
  hijab: RGB;
  beardStyle: 0 | 1 | 2 | 3;
  hijabStyle: number;
};

const SHAPE_KEYS: (keyof FaceShape)[] = [
  "headW",
  "headH",
  "headSquare",
  "chin",
  "hairVolume",
  "hairFringe",
  "hairPart",
  "hairLength",
  "eyeGap",
  "eyeY",
  "eyeRx",
  "eyeRy",
  "browTilt",
  "browLift",
  "browWeight",
  "mouthW",
  "mouthCurve",
  "mouthOpen",
  "nose",
  "glasses",
  "cheeks",
  "shoulders",
];

const BACKGROUNDS: readonly RGB[] = [
  [228, 238, 229],
  [243, 234, 210],
  [226, 236, 234],
  [237, 224, 214],
  [223, 231, 219],
  [243, 239, 226],
];
const SKINS: readonly RGB[] = [
  [246, 233, 222],
  [236, 210, 187],
  [214, 176, 142],
  [176, 128, 96],
  [128, 88, 66],
];
const HAIRS: readonly RGB[] = [
  [39, 39, 42],
  [63, 45, 36],
  [92, 63, 45],
  [119, 97, 77],
  [75, 77, 74],
];
const CLOTHING: readonly RGB[] = [
  [7, 91, 70],
  [14, 105, 79],
  [184, 145, 74],
  [232, 224, 202],
  [73, 91, 76],
  [139, 86, 73],
  [57, 78, 91],
  [202, 190, 163],
];
const HIJABS: readonly RGB[] = [
  [7, 91, 70],
  [35, 91, 77],
  [176, 137, 68],
  [140, 91, 77],
  [71, 83, 91],
  [112, 121, 102],
  [226, 218, 196],
  [112, 77, 101],
];

type BrotherPreset = { clothing: number; bg: number; beard: 0 | 1 | 2 | 3; glasses: boolean };
type SisterPreset = {
  clothing: number;
  bg: number;
  hijab: number;
  style: number;
  glasses: boolean;
};

const BROTHER_PRESETS: readonly BrotherPreset[] = [
  { clothing: 0, bg: 0, beard: 2, glasses: false },
  { clothing: 3, bg: 1, beard: 1, glasses: true },
  { clothing: 4, bg: 2, beard: 3, glasses: false },
  { clothing: 6, bg: 3, beard: 0, glasses: false },
  { clothing: 1, bg: 4, beard: 2, glasses: true },
  { clothing: 7, bg: 5, beard: 1, glasses: false },
  { clothing: 5, bg: 2, beard: 3, glasses: true },
  { clothing: 0, bg: 3, beard: 1, glasses: false },
  { clothing: 3, bg: 0, beard: 0, glasses: true },
  { clothing: 4, bg: 1, beard: 2, glasses: false },
  { clothing: 6, bg: 4, beard: 3, glasses: false },
  { clothing: 1, bg: 5, beard: 1, glasses: true },
];

const SISTER_PRESETS: readonly SisterPreset[] = [
  { clothing: 0, bg: 0, hijab: 6, style: 0, glasses: false },
  { clothing: 3, bg: 1, hijab: 0, style: 1, glasses: true },
  { clothing: 4, bg: 2, hijab: 2, style: 2, glasses: false },
  { clothing: 6, bg: 3, hijab: 5, style: 0, glasses: true },
  { clothing: 1, bg: 4, hijab: 3, style: 1, glasses: false },
  { clothing: 7, bg: 5, hijab: 1, style: 2, glasses: true },
  { clothing: 5, bg: 2, hijab: 7, style: 0, glasses: false },
  { clothing: 0, bg: 3, hijab: 4, style: 2, glasses: true },
  { clothing: 3, bg: 0, hijab: 0, style: 1, glasses: false },
  { clothing: 4, bg: 1, hijab: 5, style: 0, glasses: true },
  { clothing: 6, bg: 4, hijab: 2, style: 2, glasses: false },
  { clothing: 1, bg: 5, hijab: 3, style: 1, glasses: true },
];

const INK = "#183b31";
const round2 = (value: number) => Math.round(value * 100) / 100;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function hashString(input: string) {
  let hash = 2_166_136_261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number) {
  let value = seed;
  return () => {
    value = (value + 0x6d_2b_79_f5) | 0;
    let next = Math.imul(value ^ (value >>> 15), 1 | value);
    next ^= next + Math.imul(next ^ (next >>> 7), 61 | next);
    return ((next ^ (next >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function pick<T>(items: readonly T[], random: number): T {
  return items[Math.min(items.length - 1, Math.floor(random * items.length))]!;
}

function createFace(configuration: AvatarConfiguration): Face {
  const variant =
    ((configuration.variant % AVATAR_VARIANT_COUNT) + AVATAR_VARIANT_COUNT) % AVATAR_VARIANT_COUNT;
  const random = mulberry32(hashString(configuration.seed));
  const brother = configuration.category === "brother";
  const brotherPreset = brother ? BROTHER_PRESETS[variant]! : null;
  const sisterPreset = brother ? null : SISTER_PRESETS[variant]!;
  const preset = brotherPreset ?? sisterPreset!;
  const shape: FaceShape = {
    headW: 18 + random() * 5,
    headH: 22 + random() * 4,
    headSquare: random(),
    chin: 0.78 + random() * 0.22,
    hairVolume: 0.18 + random() * 0.68,
    hairFringe: random(),
    hairPart: random() * 2 - 1,
    hairLength: random() * 0.18,
    eyeGap: 7.5 + random() * 3,
    eyeY: -2 + random() * 4,
    eyeRx: 1.7 + random() * 0.9,
    eyeRy: 1.9 + random() * 1.4,
    browTilt: -2 + random() * 4,
    browLift: 4.2 + random() * 2,
    browWeight: random() < 0.65 ? 1.3 + random() * 0.8 : 0,
    mouthW: 3.5 + random() * 3,
    mouthCurve: random() * 4.5,
    mouthOpen: random() < 0.3 ? 0.6 + random() * 0.4 : 0,
    nose: random(),
    glasses: preset.glasses ? 1 : 0,
    cheeks: random(),
    shoulders: random(),
  };
  for (const key of SHAPE_KEYS) shape[key] = round2(shape[key]);

  return {
    category: configuration.category,
    shape,
    bg: BACKGROUNDS[preset.bg]!,
    skin: pick(SKINS, random()),
    hair: pick(HAIRS, random()),
    shirt: CLOTHING[preset.clothing]!,
    hijab: brother ? HIJABS[0]! : HIJABS[sisterPreset!.hijab]!,
    beardStyle: brother ? brotherPreset!.beard : 0,
    hijabStyle: brother ? 0 : sisterPreset!.style,
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  const channel = (index: 0 | 1 | 2) => clamp(Math.round(lerp(a[index], b[index], t)), 0, 255);
  return [channel(0), channel(1), channel(2)];
}

function lerpFace(from: Face, to: Face, progress: number): Face {
  const shape = { ...to.shape };
  for (const key of SHAPE_KEYS) shape[key] = lerp(from.shape[key], to.shape[key], progress);
  const colorProgress = Math.min(1, progress);
  return {
    ...to,
    shape,
    bg: lerpRgb(from.bg, to.bg, colorProgress),
    skin: lerpRgb(from.skin, to.skin, colorProgress),
    hair: lerpRgb(from.hair, to.hair, colorProgress),
    shirt: lerpRgb(from.shirt, to.shirt, colorProgress),
    hijab: lerpRgb(from.hijab, to.hijab, colorProgress),
  };
}

const rgb = (color: RGB, opacity = 1) =>
  `rgb(${Math.round(color[0] * opacity)} ${Math.round(color[1] * opacity)} ${Math.round(color[2] * opacity)})`;

function blobPath(
  cx: number,
  cy: number,
  width: number,
  top: number,
  bottom: number,
  square: number,
  chin = 1,
) {
  const curve = 0.552 + square * 0.28;
  const lowerCurve = curve * chin;
  return [
    `M${round2(cx)} ${round2(cy - top)}`,
    `C${round2(cx + curve * width)} ${round2(cy - top)} ${round2(cx + width)} ${round2(cy - curve * top)} ${round2(cx + width)} ${round2(cy)}`,
    `C${round2(cx + width)} ${round2(cy + lowerCurve * bottom)} ${round2(cx + lowerCurve * width)} ${round2(cy + bottom)} ${round2(cx)} ${round2(cy + bottom)}`,
    `C${round2(cx - lowerCurve * width)} ${round2(cy + bottom)} ${round2(cx - width)} ${round2(cy + lowerCurve * bottom)} ${round2(cx - width)} ${round2(cy)}`,
    `C${round2(cx - width)} ${round2(cy - curve * top)} ${round2(cx - curve * width)} ${round2(cy - top)} ${round2(cx)} ${round2(cy - top)}Z`,
  ].join("");
}

function hairFrontPath(shape: FaceShape, cx: number, cy: number) {
  const { headW: width, headH: height } = shape;
  const temple = cy - height * 0.12;
  const crown = cy - height - 1.5 - shape.hairVolume * 4;
  const side = width + 1.5 + shape.hairVolume * 2.5;
  const curve = 0.552 + shape.headSquare * 0.28;
  const fringeY = cy - height * (0.66 - shape.hairFringe * 0.36);
  const partX = cx + shape.hairPart * width * 0.55;
  return [
    `M${round2(cx - side)} ${round2(temple)}`,
    `C${round2(cx - side)} ${round2(cy - height * curve - shape.hairVolume * 3)} ${round2(cx - curve * side)} ${round2(crown)} ${cx} ${round2(crown)}`,
    `C${round2(cx + curve * side)} ${round2(crown)} ${round2(cx + side)} ${round2(cy - height * curve - shape.hairVolume * 3)} ${round2(cx + side)} ${round2(temple)}`,
    `L${round2(cx + width - 1)} ${round2(temple)}`,
    `Q${round2(cx + width * 0.75)} ${round2(fringeY + 1 - shape.hairPart * 5)} ${round2(partX)} ${round2(fringeY - 2.5)}`,
    `Q${round2(cx - width * 0.75)} ${round2(fringeY + 1 + shape.hairPart * 5)} ${round2(cx - width + 1)} ${round2(temple)}Z`,
  ].join("");
}

function beardPath(shape: FaceShape, cx: number, cy: number, style: Face["beardStyle"]) {
  if (style === 0) return "";
  const width = shape.headW * (style === 3 ? 0.94 : 0.84);
  const top = cy + shape.headH * 0.23;
  const bottom = cy + shape.headH * (style === 3 ? 0.94 : style === 2 ? 0.82 : 0.68);
  return [
    `M${round2(cx - width)} ${round2(top)}`,
    `Q${cx} ${round2(top + 6)} ${round2(cx + width)} ${round2(top)}`,
    `Q${round2(cx + width * 0.82)} ${round2(bottom - 2)} ${cx} ${round2(bottom)}`,
    `Q${round2(cx - width * 0.82)} ${round2(bottom - 2)} ${round2(cx - width)} ${round2(top)}Z`,
  ].join("");
}

function hijabBackPath(shape: FaceShape, cx: number, cy: number, style: number) {
  const width = shape.headW + 7 + style * 1.2;
  const height = shape.headH + 10;
  return [
    `M${round2(cx - width)} ${round2(cy + 3)}`,
    `C${round2(cx - width - 1)} ${round2(cy - height * 0.65)} ${round2(cx - width * 0.52)} ${round2(cy - height - 5)} ${cx} ${round2(cy - height - 5)}`,
    `C${round2(cx + width * 0.52)} ${round2(cy - height - 5)} ${round2(cx + width + 1)} ${round2(cy - height * 0.65)} ${round2(cx + width)} ${round2(cy + 3)}`,
    `L${round2(cx + width + style * 2)} 100`,
    `Q${cx} ${round2(83 - style * 2)} ${round2(cx - width - style * 2)} 100Z`,
  ].join("");
}

function hijabFrontPath(shape: FaceShape, cx: number, cy: number, style: number) {
  const width = shape.headW + 3;
  const height = shape.headH;
  const band = 5 + style * 0.8;
  return [
    `M${round2(cx - width)} ${round2(cy - 1)}`,
    `C${round2(cx - width - 1)} ${round2(cy - height * 0.72)} ${round2(cx - width * 0.56)} ${round2(cy - height - band)} ${cx} ${round2(cy - height - band)}`,
    `C${round2(cx + width * 0.56)} ${round2(cy - height - band)} ${round2(cx + width + 1)} ${round2(cy - height * 0.72)} ${round2(cx + width)} ${round2(cy - 1)}`,
    `Q${round2(cx)} ${round2(cy - height + band * 0.4)} ${round2(cx - width)} ${round2(cy - 1)}Z`,
  ].join("");
}

type FaceArtProps = {
  face: Face;
  look?: { x: MotionValue<number>; y: MotionValue<number> };
  blinkRef?: RefObject<SVGGElement>;
  className?: string;
};

function FaceArt({ face, look, blinkRef, className }: FaceArtProps) {
  const shape = face.shape;
  const cx = 50;
  const cy = 50;
  const eyeY = cy + shape.eyeY;
  const mouthY = cy + shape.headH * 0.5;
  const glassesRadius = Math.max(shape.eyeRx, shape.eyeRy) + 3.2;
  const neckTop = cy + shape.headH - 6;
  const shoulderTop = cy + shape.headH + 3;
  const shoulderWidth = 30 + shape.shoulders * 8;

  return (
    <svg aria-hidden="true" className={className} viewBox="12 14 76 76">
      <rect fill={rgb(face.bg)} height="100" width="100" />
      {face.category === "sister" ? (
        <path d={hijabBackPath(shape, cx, cy, face.hijabStyle)} fill={rgb(face.hijab, 0.95)} />
      ) : (
        <path
          className="noor-avatar-hair"
          d={blobPath(
            cx,
            cy - shape.headH * 0.15,
            shape.headW + 1 + shape.hairVolume * 2.5,
            shape.headH * 0.85 + shape.hairVolume * 4,
            shape.headH * 0.15 + shape.hairLength * (shape.headH + 14),
            shape.headSquare * 0.6,
          )}
          fill={rgb(face.hair, 0.92)}
        />
      )}
      <path
        d={`M${round2(cx - shoulderWidth)} 100C${round2(cx - shoulderWidth)} ${round2(shoulderTop + 6)} ${round2(cx - shoulderWidth * 0.55)} ${round2(shoulderTop)} ${cx} ${round2(shoulderTop)}C${round2(cx + shoulderWidth * 0.55)} ${round2(shoulderTop)} ${round2(cx + shoulderWidth)} ${round2(shoulderTop + 6)} ${round2(cx + shoulderWidth)} 100Z`}
        fill={rgb(face.shirt)}
      />
      {face.category === "brother" && (
        <rect
          fill={rgb(face.skin, 0.9)}
          height={round2(shoulderTop - neckTop + 3)}
          rx="3"
          width="12"
          x={cx - 6}
          y={round2(neckTop)}
        />
      )}
      <ellipse
        cx={round2(cx - shape.headW)}
        cy={round2(cy + 2)}
        fill={rgb(face.skin, 0.95)}
        rx="3"
        ry="4.5"
      />
      <ellipse
        cx={round2(cx + shape.headW)}
        cy={round2(cy + 2)}
        fill={rgb(face.skin, 0.95)}
        rx="3"
        ry="4.5"
      />
      <path
        d={blobPath(cx, cy, shape.headW, shape.headH, shape.headH, shape.headSquare, shape.chin)}
        fill={rgb(face.skin)}
      />
      {face.category === "brother" ? (
        <>
          <path
            className="noor-avatar-hair"
            d={hairFrontPath(shape, cx, cy)}
            fill={rgb(face.hair)}
          />
          <path d={beardPath(shape, cx, cy, face.beardStyle)} fill={rgb(face.hair, 0.96)} />
        </>
      ) : (
        <>
          <path d={hijabFrontPath(shape, cx, cy, face.hijabStyle)} fill={rgb(face.hijab)} />
          <path
            d={`M${round2(cx - shape.headW - 1)} ${round2(cy - 2)}Q${round2(cx - shape.headW - 2)} ${round2(cy + 15)} ${round2(cx - shape.headW + 4)} ${round2(cy + shape.headH - 3)}L${round2(cx - shape.headW + 8)} ${round2(cy + shape.headH - 8)}Q${round2(cx - shape.headW + 2)} ${round2(cy + 12)} ${round2(cx - shape.headW + 3)} ${round2(cy - 1)}Z`}
            fill={rgb(face.hijab, 0.96)}
          />
          <path
            d={`M${round2(cx + shape.headW + 1)} ${round2(cy - 2)}Q${round2(cx + shape.headW + 2)} ${round2(cy + 15)} ${round2(cx + shape.headW - 4)} ${round2(cy + shape.headH - 3)}L${round2(cx + shape.headW - 8)} ${round2(cy + shape.headH - 8)}Q${round2(cx + shape.headW - 2)} ${round2(cy + 12)} ${round2(cx + shape.headW - 3)} ${round2(cy - 1)}Z`}
            fill={rgb(face.hijab, 0.96)}
          />
        </>
      )}
      <g fill={INK} opacity={round2(0.045 * shape.cheeks)}>
        <circle cx={round2(cx - shape.eyeGap - 3)} cy={round2(eyeY + 7)} r="3.4" />
        <circle cx={round2(cx + shape.eyeGap + 3)} cy={round2(eyeY + 7)} r="3.4" />
      </g>
      <g
        stroke={INK}
        strokeLinecap="round"
        strokeOpacity="0.85"
        strokeWidth={round2(Math.max(0, shape.browWeight))}
      >
        <path
          d={`M${round2(cx - shape.eyeGap - 3.2)} ${round2(eyeY - shape.browLift + shape.browTilt)}L${round2(cx - shape.eyeGap + 3.2)} ${round2(eyeY - shape.browLift - shape.browTilt)}`}
        />
        <path
          d={`M${round2(cx + shape.eyeGap - 3.2)} ${round2(eyeY - shape.browLift - shape.browTilt)}L${round2(cx + shape.eyeGap + 3.2)} ${round2(eyeY - shape.browLift + shape.browTilt)}`}
        />
      </g>
      <motion.g style={look ? { x: look.x, y: look.y } : undefined}>
        <g ref={blinkRef} className="noor-avatar-eyes">
          <ellipse
            cx={round2(cx - shape.eyeGap)}
            cy={round2(eyeY)}
            fill={INK}
            rx={round2(shape.eyeRx)}
            ry={round2(shape.eyeRy)}
          />
          <ellipse
            cx={round2(cx + shape.eyeGap)}
            cy={round2(eyeY)}
            fill={INK}
            rx={round2(shape.eyeRx)}
            ry={round2(shape.eyeRy)}
          />
        </g>
      </motion.g>
      <path
        d={`M${round2(cx - 1.5 - shape.nose)} ${round2(eyeY + 8 + shape.nose * 1.5)}Q${cx} ${round2(eyeY + 9.5 + shape.nose * 1.5)} ${round2(cx + 1.5 + shape.nose)} ${round2(eyeY + 8 + shape.nose * 1.5)}`}
        fill="none"
        stroke={INK}
        strokeLinecap="round"
        strokeOpacity="0.35"
        strokeWidth="1.2"
      />
      <path
        d={`M${round2(cx - shape.mouthW)} ${round2(mouthY)}Q${cx} ${round2(mouthY + shape.mouthCurve * 2)} ${round2(cx + shape.mouthW)} ${round2(mouthY)}Q${cx} ${round2(mouthY + shape.mouthCurve * 2 + shape.mouthOpen * 5)} ${round2(cx - shape.mouthW)} ${round2(mouthY)}Z`}
        fill={INK}
        stroke={INK}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.6"
      />
      <g fill="none" opacity={round2(shape.glasses)} stroke={INK} strokeWidth="1.2">
        <circle cx={round2(cx - shape.eyeGap)} cy={round2(eyeY)} r={round2(glassesRadius)} />
        <circle cx={round2(cx + shape.eyeGap)} cy={round2(eyeY)} r={round2(glassesRadius)} />
        <path
          d={`M${round2(cx - shape.eyeGap + glassesRadius)} ${round2(eyeY)}Q${cx} ${round2(eyeY - 2)} ${round2(cx + shape.eyeGap - glassesRadius)} ${round2(eyeY)}`}
        />
      </g>
    </svg>
  );
}

export function AvatarPortrait({
  configuration,
  label,
  className = "",
}: {
  configuration: AvatarConfiguration;
  label: string;
  className?: string;
}) {
  return (
    <span className={`noor-avatar-portrait ${className}`} role="img" aria-label={label}>
      <FaceArt face={createFace(configuration)} className="noor-avatar-art" />
    </span>
  );
}

const MORPH = { type: "spring", bounce: 0.22, visualDuration: 0.42 } as const;

function MorphingFace({
  configuration,
  morph = true,
  look,
  blinkRef,
}: {
  configuration: AvatarConfiguration;
  morph?: boolean;
  look?: { x: MotionValue<number>; y: MotionValue<number> };
  blinkRef?: RefObject<SVGGElement>;
}) {
  const [face, setFace] = useState(() => createFace(configuration));
  const shownRef = useRef(face);
  const settledRef = useRef(configuration.seed);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (settledRef.current === configuration.seed) return;
    const target = createFace(configuration);
    if (!morph || reduceMotion) {
      shownRef.current = target;
      settledRef.current = configuration.seed;
      setFace(target);
      return;
    }
    const from = shownRef.current;
    settledRef.current = "";
    const controls = animate(0, 1, {
      ...MORPH,
      onUpdate: (progress) => {
        const next = lerpFace(from, target, progress);
        shownRef.current = next;
        setFace(next);
      },
      onComplete: () => {
        settledRef.current = configuration.seed;
      },
    });
    return () => controls.stop();
  }, [configuration, morph, reduceMotion]);

  return <FaceArt face={face} look={look} blinkRef={blinkRef} className="noor-avatar-art" />;
}

const SLOT_COUNT = 5;
const COIN = 128;
const BEZEL = 176;
const TICKS = 60;
const DEGREES_PER_PIXEL = 180 / COIN;
const MAX_FLICK_STEPS = 10;
const TAP_SLOP = 4;
const DRAG_SPRING = { type: "spring", stiffness: 140, damping: 22 } as const;
const SHUFFLE_SPRING = { type: "spring", stiffness: 50, damping: 11 } as const;
const FLY = { type: "spring", bounce: 0.18, visualDuration: 0.45 } as const;

const normalizeVariant = (variant: number) =>
  ((variant % AVATAR_VARIANT_COUNT) + AVATAR_VARIANT_COUNT) % AVATAR_VARIANT_COUNT;

const TICK_LINES = Array.from({ length: TICKS }, (_, index) => {
  const angle = (index / TICKS) * Math.PI * 2;
  const long = index % 5 === 0;
  const outer = BEZEL / 2 - 3;
  const inner = outer - (long ? 7 : 4);
  const center = BEZEL / 2;
  return {
    key: index,
    long,
    x1: round2(center + Math.sin(angle) * inner),
    y1: round2(center - Math.cos(angle) * inner),
    x2: round2(center + Math.sin(angle) * outer),
    y2: round2(center - Math.cos(angle) * outer),
  };
});

function useInView(ref: RefObject<HTMLElement>) {
  const [active, setActive] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let onScreen = false;
    const update = () => setActive(onScreen && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = Boolean(entry?.isIntersecting);
      update();
    });
    observer.observe(element);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [ref]);
  return active;
}

function useLivingEyes(coinRef: RefObject<HTMLDivElement>, active: boolean) {
  const reduceMotion = useReducedMotion();
  const x = useSpring(0, { stiffness: 180, damping: 18 });
  const y = useSpring(0, { stiffness: 180, damping: 18 });
  const blinkRef = useRef<SVGGElement>(null);

  useEffect(() => {
    if (!active || reduceMotion) return;
    const eyeGroup = blinkRef.current;
    const onMove = (event: globalThis.PointerEvent) => {
      const element = coinRef.current;
      if (!element) return;
      const box = element.getBoundingClientRect();
      const dx = event.clientX - (box.left + box.width / 2);
      const dy = event.clientY - (box.top + box.height / 2);
      const distance = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, distance / 220);
      x.set((dx / distance) * reach * 1.8);
      y.set((dy / distance) * reach * 1.3);
    };
    let timer = 0;
    let closeTimer = 0;
    const blink = () => {
      const group = blinkRef.current;
      if (group) {
        group.style.transform = "scaleY(0.1)";
        closeTimer = window.setTimeout(() => {
          group.style.transform = "";
        }, 120);
      }
      timer = window.setTimeout(blink, 2600 + Math.random() * 3400);
    };
    timer = window.setTimeout(blink, 1800);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(closeTimer);
      if (eyeGroup) eyeGroup.style.transform = "";
      window.removeEventListener("pointermove", onMove);
    };
  }, [active, coinRef, reduceMotion, x, y]);

  return { look: { x, y }, blinkRef };
}

type DragState = {
  id: number;
  startX: number;
  startAngle: number;
  moved: boolean;
  samples: { x: number; time: number }[];
};

function releaseTarget(state: DragState, current: number, x: number, time: number) {
  const first = state.samples[0] ?? { x, time };
  const duration = Math.max(16, time - first.time) / 1000;
  const velocity = ((x - first.x) / duration) * DEGREES_PER_PIXEL;
  const start = Math.round(state.startAngle / 180);
  const projected = Math.round((current + velocity * 0.28) / 180);
  return {
    target: clamp(projected, start - MAX_FLICK_STEPS, start + MAX_FLICK_STEPS),
    velocity,
  };
}

function useSpinner(onLand: (steps: number) => void) {
  const angle = useMotionValue(0);
  const [step, setStep] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const controls = useRef<AnimationPlaybackControls | null>(null);
  const stepRef = useRef(0);
  const onLandRef = useRef(onLand);
  onLandRef.current = onLand;

  useMotionValueEvent(angle, "change", (value) => {
    const next = Math.round(value / 180);
    if (next !== stepRef.current) {
      stepRef.current = next;
      setStep(next);
    }
  });

  const land = useCallback(() => {
    controls.current = null;
    const current = Math.round(angle.get() / 180);
    angle.jump(0);
    stepRef.current = 0;
    setStep(0);
    setSpinning(false);
    if (current !== 0) onLandRef.current(current);
  }, [angle]);

  const stop = useCallback(() => {
    controls.current?.stop();
    controls.current = null;
  }, []);

  const spinTo = useCallback(
    (steps: number, transition: { stiffness: number; damping: number; velocity: number }) => {
      stop();
      setSpinning(true);
      controls.current = animate(angle, steps * 180, {
        type: "spring",
        ...transition,
        restDelta: 0.5,
        restSpeed: 4,
        onComplete: land,
      });
    },
    [angle, land, stop],
  );

  const jumpBy = useCallback(
    (steps: number) => {
      stop();
      angle.jump(steps * 180);
      land();
    },
    [angle, land, stop],
  );

  return { angle, step, spinning, setSpinning, spinTo, jumpBy, stop, land };
}

type Spinner = ReturnType<typeof useSpinner>;

function useDragSpin(spinner: Spinner, reduceMotion: boolean | null) {
  const drag = useRef<DragState | null>(null);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    spinner.stop();
    spinner.setSpinning(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      id: event.pointerId,
      startX: event.clientX,
      startAngle: spinner.angle.get(),
      moved: false,
      samples: [{ x: event.clientX, time: event.timeStamp }],
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    const dx = event.clientX - state.startX;
    if (Math.abs(dx) > TAP_SLOP) state.moved = true;
    spinner.angle.set(state.startAngle + dx * DEGREES_PER_PIXEL);
    state.samples.push({ x: event.clientX, time: event.timeStamp });
    if (state.samples.length > 6) state.samples.shift();
  };

  const settle = (target: number, velocity: number) => {
    if (reduceMotion) spinner.jumpBy(target);
    else spinner.spinTo(target, { ...DRAG_SPRING, velocity });
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    drag.current = null;
    const { target, velocity } = state.moved
      ? releaseTarget(state, spinner.angle.get(), event.clientX, event.timeStamp)
      : { target: Math.round(spinner.angle.get() / 180) + 1, velocity: 900 };
    settle(target, velocity);
  };

  const onPointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    drag.current = null;
    settle(Math.round(spinner.angle.get() / 180), 0);
  };

  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel };
}

type CoinProps = {
  layoutId: string;
  configuration: AvatarConfiguration;
  angle: MotionValue<number>;
  spinning: boolean;
  label: string;
  look: { x: MotionValue<number>; y: MotionValue<number> };
  blinkRef: RefObject<SVGGElement>;
  coinRef: RefObject<HTMLDivElement>;
  onTurn: () => void;
} & ReturnType<typeof useDragSpin>;

function Coin({
  layoutId,
  configuration,
  angle,
  spinning,
  label,
  look,
  blinkRef,
  coinRef,
  onTurn,
  ...handlers
}: CoinProps) {
  const tilt = useTransform(angle, (value) => value - 180 * Math.round(value / 180));
  const transform = useTransform(tilt, (value) => `rotateY(${round2(value)}deg)`);
  const shade = useTransform(tilt, (value) => round2((Math.abs(value) / 90) * 0.35));

  return (
    <motion.div
      className="noor-avatar-coin"
      layoutId={layoutId}
      ref={coinRef}
      style={{ width: COIN, height: COIN, perspective: 600 }}
      transition={FLY}
      role="button"
      tabIndex={0}
      aria-label={label}
      onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onTurn();
        }
      }}
      {...handlers}
    >
      <motion.div
        className="noor-avatar-coin-face"
        style={{ transform, transformStyle: "preserve-3d" }}
      >
        {[6, 5, 4, 3, 2, 1].map((depth) => (
          <div
            aria-hidden="true"
            className="noor-avatar-coin-side"
            key={depth}
            style={{ transform: `translateZ(-${depth}px)` }}
          />
        ))}
        <div className="noor-avatar-coin-surface">
          <MorphingFace
            blinkRef={blinkRef}
            configuration={configuration}
            look={look}
            morph={!spinning}
          />
          <motion.div className="noor-avatar-shade" style={{ opacity: shade }} />
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function NoorAvatarPicker({
  value,
  onChange,
  displayName,
}: {
  value: AvatarConfiguration;
  onChange: (value: AvatarConfiguration) => void;
  displayName: string;
}) {
  const { language, t } = useLanguage();
  const uid = useId();
  const reduceMotion = useReducedMotion();
  const [slots, setSlots] = useState(() =>
    Array.from({ length: SLOT_COUNT }, (_, index) => normalizeVariant(value.variant + index)),
  );
  const [selected, setSelected] = useState(0);
  const [focusIndex, setFocusIndex] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const coinRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const categoryRef = useRef(value.category);
  const latest = useRef({ ...value, selected });
  latest.current = { ...value, selected };

  useEffect(() => {
    if (categoryRef.current === value.category) return;
    categoryRef.current = value.category;
    setSlots(
      Array.from({ length: SLOT_COUNT }, (_, index) => normalizeVariant(value.variant + index)),
    );
    setSelected(0);
    setFocusIndex(0);
  }, [value.category, value.variant]);

  const emit = (category: AvatarCategory, variant: number) => {
    const next = createAvatarConfiguration(category, normalizeVariant(variant));
    onChange(next);
    setAnnouncement(
      `${t("profileAvatarSelected")}: ${category === "brother" ? t("profileAvatarBrother") : t("profileAvatarSister")}, ${next.variant + 1}`,
    );
  };

  const spinner = useSpinner((steps) => {
    const current = latest.current;
    const nextVariant = normalizeVariant(current.variant + steps);
    setSlots((previous) =>
      previous.map((slot, index) => (index === current.selected ? nextVariant : slot)),
    );
    emit(current.category, nextVariant);
  });

  const stopSpinner = spinner.stop;
  useEffect(() => stopSpinner, [stopSpinner]);

  const dragHandlers = useDragSpin(spinner, reduceMotion);
  const active = useInView(rootRef);
  const { look, blinkRef } = useLivingEyes(coinRef, active);
  const shownVariant = normalizeVariant(value.variant + spinner.step);
  const displayedConfiguration = createAvatarConfiguration(value.category, shownVariant);
  const slotConfiguration = (variant: number) => createAvatarConfiguration(value.category, variant);

  const turn = () => {
    if (reduceMotion) spinner.jumpBy(1);
    else spinner.spinTo(1, { ...DRAG_SPRING, velocity: 900 });
  };

  const shuffle = () => {
    const current = Math.round(spinner.angle.get() / 180);
    const steps = 5 + Math.floor(Math.random() * 4);
    if (reduceMotion) spinner.jumpBy(current + steps);
    else {
      spinner.spinTo(current + steps, {
        ...SHUFFLE_SPRING,
        velocity: steps * 180 * 1.6,
      });
    }
  };

  const choose = (index: number) => {
    if (index === selected) return;
    if (spinner.spinning) {
      spinner.stop();
      spinner.land();
    }
    setSelected(index);
    setFocusIndex(index);
    emit(value.category, slots[index] ?? 0);
  };

  const onSlotKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const moves: Record<string, number> = {
      ArrowRight: focusIndex + 1,
      ArrowDown: focusIndex + 1,
      ArrowLeft: focusIndex - 1,
      ArrowUp: focusIndex - 1,
      Home: 0,
      End: SLOT_COUNT - 1,
    };
    const target = moves[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const next = (target + SLOT_COUNT) % SLOT_COUNT;
    setFocusIndex(next);
    slotRefs.current[next]?.focus();
  };

  const changeCategory = (category: AvatarCategory) => {
    if (category === value.category) return;
    if (spinner.spinning) {
      spinner.stop();
      spinner.land();
    }
    emit(category, 0);
  };

  const bezelRotate = useTransform(spinner.angle, (value) => `rotate(${round2(value / 15)}deg)`);
  const diceRotate = useTransform(spinner.angle, (value) => `rotate(${round2(value / 4)}deg)`);
  const categoryLabel =
    value.category === "brother" ? t("profileAvatarBrother") : t("profileAvatarSister");

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="noor-avatar-picker"
        dir={language === "ar" ? "rtl" : "ltr"}
        lang={language}
        ref={rootRef}
      >
        <h3 className="noor-avatar-picker-title">{t("profileChooseAvatar")}</h3>
        <p className="noor-avatar-picker-description">{t("profileAvatarPickerHint")}</p>
        <div
          className="noor-avatar-categories"
          role="group"
          aria-label={t("profileAvatarCategory")}
        >
          {(["brother", "sister"] as const).map((category) => (
            <button
              aria-pressed={value.category === category}
              className={value.category === category ? "is-selected" : ""}
              key={category}
              onClick={() => changeCategory(category)}
              type="button"
            >
              {category === "brother" ? t("profileAvatarBrother") : t("profileAvatarSister")}
            </button>
          ))}
        </div>

        <LayoutGroup id={uid}>
          <div className="noor-avatar-stage">
            <div className="noor-avatar-bezel" style={{ width: BEZEL, height: BEZEL }}>
              <motion.svg
                aria-hidden="true"
                className="noor-avatar-ticks"
                style={{ transform: bezelRotate }}
                viewBox={`0 0 ${BEZEL} ${BEZEL}`}
              >
                {TICK_LINES.map((tick) => (
                  <line
                    key={tick.key}
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeOpacity={tick.long ? 1 : 0.56}
                    strokeWidth={tick.long ? 1.5 : 1}
                    x1={tick.x1}
                    x2={tick.x2}
                    y1={tick.y1}
                    y2={tick.y2}
                  />
                ))}
              </motion.svg>
              <span className="noor-avatar-index-mark" aria-hidden="true" />
              <Coin
                angle={spinner.angle}
                blinkRef={blinkRef}
                coinRef={coinRef}
                configuration={displayedConfiguration}
                key={`${value.category}-${selected}`}
                label={`${t("profileAvatarCurrent")}: ${categoryLabel}, ${shownVariant + 1}`}
                layoutId={`noor-avatar-face-${selected}`}
                look={look}
                onTurn={turn}
                spinning={spinner.spinning}
                {...dragHandlers}
              />
            </div>
            <div className="noor-avatar-caption">
              <strong>{displayName.trim() || t("profileFriend")}</strong>
              <span>{categoryLabel}</span>
              <span className="noor-avatar-number" dir="ltr">
                {String(shownVariant + 1).padStart(2, "0")} / {AVATAR_VARIANT_COUNT}
              </span>
            </div>
          </div>

          <div className="noor-avatar-picker-controls">
            <div
              aria-label={t("profileAvatarOptions")}
              className="noor-avatar-slots"
              role="toolbar"
            >
              {slots.map((variant, index) => {
                const isSelected = index === selected;
                const configuration = slotConfiguration(variant);
                return (
                  <button
                    aria-label={`${t("profileAvatarOption").replace("{number}", String(index + 1))}: ${categoryLabel} ${variant + 1}`}
                    aria-pressed={isSelected}
                    className={`noor-avatar-slot${isSelected ? " is-selected" : ""}`}
                    key={index}
                    onClick={() => choose(index)}
                    onFocus={() => setFocusIndex(index)}
                    onKeyDown={onSlotKeyDown}
                    ref={(element) => {
                      slotRefs.current[index] = element;
                    }}
                    tabIndex={index === focusIndex ? 0 : -1}
                    type="button"
                  >
                    {isSelected ? (
                      <span className="noor-avatar-slot-dot" aria-hidden="true" />
                    ) : (
                      <motion.span
                        className="noor-avatar-slot-face"
                        layoutId={`noor-avatar-face-${index}`}
                        transition={FLY}
                      >
                        <FaceArt face={createFace(configuration)} className="noor-avatar-art" />
                      </motion.span>
                    )}
                  </button>
                );
              })}
            </div>
            <button
              aria-label={t("profileAvatarShuffle")}
              className="noor-avatar-shuffle"
              onClick={shuffle}
              title={t("profileAvatarShuffle")}
              type="button"
            >
              <motion.span style={{ transform: diceRotate }}>
                <Dices aria-hidden="true" size={18} />
              </motion.span>
            </button>
          </div>
        </LayoutGroup>
        <p className="noor-avatar-live-region" aria-live="polite">
          {announcement}
        </p>
      </div>
    </MotionConfig>
  );
}
