import type { Vec3 } from '../core/math';

export interface Capsule {
  /** Start und Ende der Mittellinie. */
  readonly a: Vec3;
  readonly b: Vec3;
  readonly radius: number;
}

/**
 * Kürzester Abstand zwischen zwei Strecken im Raum (Christer Ericson, Real-Time Collision Detection, 5.1.9).
 */
export function segmentDistance(p1: Vec3, q1: Vec3, p2: Vec3, q2: Vec3): number {
  const d1 = sub(q1, p1);
  const d2 = sub(q2, p2);
  const r = sub(p1, p2);
  const a = dot(d1, d1);
  const e = dot(d2, d2);
  const f = dot(d2, r);
  let s: number;
  let t: number;

  if (a <= EPS && e <= EPS) {
    return length(sub(p1, p2));
  }
  if (a <= EPS) {
    s = 0;
    t = clamp01(f / e);
  } else {
    const c = dot(d1, r);
    if (e <= EPS) {
      t = 0;
      s = clamp01(-c / a);
    } else {
      const b = dot(d1, d2);
      const denom = a * e - b * b;
      s = denom > EPS ? clamp01((b * f - c * e) / denom) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = clamp01(-c / a);
      } else if (t > 1) {
        t = 1;
        s = clamp01((b - c) / a);
      }
    }
  }
  const c1 = add(p1, scale(d1, s));
  const c2 = add(p2, scale(d2, t));
  return length(sub(c1, c2));
}

/** Zwei Kapseln treffen sich, wenn ihre Mittellinien näher beieinander liegen als die Summe der Radien. */
export function capsulesOverlap(x: Capsule, y: Capsule): boolean {
  return segmentDistance(x.a, x.b, y.a, y.b) <= x.radius + y.radius;
}

const EPS = 1e-9;

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}
function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}
function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}
function scale(a: Vec3, k: number): Vec3 {
  return { x: a.x * k, y: a.y * k, z: a.z * k };
}
function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}
function length(a: Vec3): number {
  return Math.sqrt(dot(a, a));
}
