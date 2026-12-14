import { useEffect, useRef } from 'preact/hooks';
import { ELECTRODES, projectToHeadMap } from '../../engine/electrodes';
import { cssVar, electrodeName, regionVar, type LabelStyle } from './regions';

const SIZE = 240;
const C = SIZE / 2;
const RIM = 92; // px radius of the 10-20 rim (polar 90°)

function pos(name: string) {
  const e = ELECTRODES.find((x) => x.name === name)!;
  // Ear electrodes sit just outside the head outline, over the ears.
  const polar = e.region === 'ear' ? 104 : e.polar;
  const p = projectToHeadMap(polar, e.azimuth, RIM);
  return { x: C + p.x, y: C + p.y + 4 };
}

interface Props {
  /** Electrodes at input 1 / input 2 of the highlighted channel. */
  input1: string[];
  input2: string[];
  /** Average-reference voltages (µV) at the cursor, keyed by electrode, or null. */
  field: Record<string, number> | null;
  /** µV giving full colour saturation. */
  fieldScale: number;
  labelStyle: LabelStyle;
  onElectrode?: (name: string | null) => void;
  activeElectrode?: string | null;
}

export default function HeadMap({ input1, input2, field, fieldScale, labelStyle, onElectrode, activeElectrode }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const N = 72;
    cv.width = N * dpr;
    cv.height = N * dpr;
    const ctx = cv.getContext('2d')!;
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (!field) return;
    const pts = Object.entries(field).map(([name, v]) => ({ ...pos(name), v }));
    const neg = hexToRgb(cssVar('--field-neg'));
    const posC = hexToRgb(cssVar('--field-pos'));
    const bg = hexToRgb(cssVar('--viewer-bg'));
    const img = ctx.createImageData(N * dpr, N * dpr);
    const S = N * dpr;
    for (let j = 0; j < S; j++) {
      for (let i = 0; i < S; i++) {
        const x = ((i + 0.5) / S) * SIZE;
        const y = ((j + 0.5) / S) * SIZE;
        const dxc = x - C, dyc = y - C - 4;
        if (dxc * dxc + dyc * dyc > (RIM + 6) ** 2) continue;
        // Inverse-distance weighting (power 2): simple, smooth and fast.
        let num = 0, den = 0, exact: number | null = null;
        for (const p of pts) {
          const d2 = (p.x - x) ** 2 + (p.y - y) ** 2;
          if (d2 < 1) { exact = p.v; break; }
          const w = 1 / (d2 * d2) ** 0.5;
          num += w * p.v;
          den += w;
        }
        const v = exact ?? num / den;
        const t = Math.max(-1, Math.min(1, v / fieldScale));
        const c = t < 0 ? neg : posC;
        const a = Math.abs(t);
        const k = (j * S + i) * 4;
        img.data[k] = bg[0] + (c[0] - bg[0]) * a;
        img.data[k + 1] = bg[1] + (c[1] - bg[1]) * a;
        img.data[k + 2] = bg[2] + (c[2] - bg[2]) * a;
        img.data[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [field, fieldScale]);

  const in1 = new Set(input1);
  const in2 = new Set(input2.length > 6 ? [] : input2); // average/Laplacian refs: don't ring everything

  return (
    <div class="headmap">
      <canvas ref={canvas} class="headmap__field" aria-hidden="true" />
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} class="headmap__svg" role="group" aria-label="10-20 electrode map">
        {/* Head outline, nose and ears */}
        <g class="headmap__head" fill="none">
          <path d={`M ${C - 13} ${C - RIM - 1} L ${C} ${C - RIM - 16} L ${C + 13} ${C - RIM - 1}`} />
          <ellipse cx={C - RIM - 6} cy={C + 4} rx="7" ry="20" />
          <ellipse cx={C + RIM + 6} cy={C + 4} rx="7" ry="20" />
          <circle cx={C} cy={C + 4} r={RIM + 6} class="headmap__outline" />
          <line x1={C} y1={C - RIM + 2} x2={C} y2={C + RIM + 6} class="headmap__axis" />
          <line x1={C - RIM - 2} y1={C + 4} x2={C + RIM + 2} y2={C + 4} class="headmap__axis" />
        </g>
        {ELECTRODES.map((e) => {
          const p = pos(e.name);
          const color = `var(${regionVar(e.name)})`;
          const isIn1 = in1.has(e.name);
          const isIn2 = in2.has(e.name);
          const active = activeElectrode === e.name;
          const label = electrodeName(e.name, labelStyle);
          return (
            <g
              key={e.name}
              class={`headmap__el${isIn1 ? ' is-in1' : ''}${isIn2 ? ' is-in2' : ''}${active ? ' is-active' : ''}`}
              transform={`translate(${p.x} ${p.y})`}
              onPointerEnter={() => onElectrode?.(e.name)}
              onPointerLeave={() => onElectrode?.(null)}
            >
              <title>{`${label}${e.name !== e.classic ? ` (${e.name === label ? e.classic : e.name})` : ''}`}</title>
              <circle r="11" style={{ stroke: color }} />
              <text y="3.5" text-anchor="middle" style={{ fill: isIn1 ? 'var(--on-trace-mark)' : color }}>
                {label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  if (h.length !== 6) return [128, 128, 128];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
