import { ELECTRODES, RECORDED, angleBetween, electrode, sphericalToVector } from './electrodes';

/**
 * A scalp field: how strongly one source appears at each recorded electrode, in the order of
 * `RECORDED` (19 scalp electrodes + A1, A2). Values are gains (dimensionless), so a source
 * signal in µV times the field gives the referential potential at each electrode.
 */
export type Field = Float32Array;

export type Point = string | { polar: number; azimuth: number };

function toVector(p: Point): [number, number, number] {
  if (typeof p === 'string') return electrode(p).pos;
  return sphericalToVector(p.polar, p.azimuth);
}

export function emptyField(): Field {
  return new Float32Array(RECORDED.length);
}

/**
 * Smooth radial (surface-negative or -positive) field: a Gaussian falloff with angular
 * distance from `center`. `width` is the angular standard deviation in degrees; about 25–35°
 * gives a regional field, 60° or more a widespread one.
 */
export function gaussianField(center: Point, width: number, gain = 1): Field {
  const c = toVector(center);
  const s = (width * Math.PI) / 180;
  const f = emptyField();
  ELECTRODES.forEach((e, i) => {
    const d = angleBetween(c, e.pos);
    f[i] = gain * Math.exp(-0.5 * (d / s) ** 2);
  });
  return f;
}

/** Sum of fields with weights. */
export function combineFields(parts: Array<[Field, number]>): Field {
  const f = emptyField();
  for (const [g, w] of parts) for (let i = 0; i < f.length; i++) f[i] += g[i] * w;
  return f;
}

/** Field with a positive and a negative pole, as from a tangential source (or the eyes). */
export function dipoleField(positive: Point, negative: Point, width: number, gain = 1): Field {
  return combineFields([
    [gaussianField(positive, width), gain],
    [gaussianField(negative, width), -gain],
  ]);
}

/** Uniform field (same potential everywhere). */
export function uniformField(gain = 1): Field {
  return emptyField().fill(gain);
}

/** Quasi-uniform points over the upper head, for spatially correlated background noise. */
export function headPoints(count: number, maxPolar = 115): Array<{ polar: number; azimuth: number }> {
  const pts: Array<{ polar: number; azimuth: number }> = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  const zMin = Math.cos((maxPolar * Math.PI) / 180);
  for (let i = 0; i < count; i++) {
    const z = 1 - ((1 - zMin) * (i + 0.5)) / count;
    const polar = (Math.acos(z) * 180) / Math.PI;
    const azimuth = ((((i * golden * 180) / Math.PI) % 360) + 540) % 360 - 180;
    pts.push({ polar, azimuth });
  }
  return pts;
}
