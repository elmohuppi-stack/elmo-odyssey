import { DEG_TO_RAD } from './math';

/** Quaternion als [x, y, z, w]. Kleine Helfer ohne Three.js, damit Animationen testbar bleiben. */
export type Quat = readonly [number, number, number, number];
export type Angles = readonly [number, number, number];

/** Euler-Winkel in Grad (Reihenfolge XYZ wie `Object3D.rotation`) in eine Quaternion umrechnen. */
export function quatFromDegrees([x, y, z]: Angles): Quat {
  const half = DEG_TO_RAD / 2;
  const c1 = Math.cos(x * half);
  const c2 = Math.cos(y * half);
  const c3 = Math.cos(z * half);
  const s1 = Math.sin(x * half);
  const s2 = Math.sin(y * half);
  const s3 = Math.sin(z * half);
  return [
    s1 * c2 * c3 + c1 * s2 * s3,
    c1 * s2 * c3 - s1 * c2 * s3,
    c1 * c2 * s3 + s1 * s2 * c3,
    c1 * c2 * c3 - s1 * s2 * s3,
  ];
}

/** Umkehrung von `quatFromDegrees`. */
export function quatToDegrees([x, y, z, w]: Quat): [number, number, number] {
  const m13 = 2 * (x * z + w * y);
  const m23 = 2 * (y * z - w * x);
  const m33 = 1 - 2 * (x * x + y * y);
  const pitch = Math.asin(Math.min(1, Math.max(-1, m13)));
  if (Math.abs(m13) < 0.9999999) {
    const m12 = 2 * (x * y - w * z);
    const m11 = 1 - 2 * (y * y + z * z);
    return [
      Math.atan2(-m23, m33) / DEG_TO_RAD,
      pitch / DEG_TO_RAD,
      Math.atan2(-m12, m11) / DEG_TO_RAD,
    ];
  }
  const m32 = 2 * (y * z + w * x);
  const m22 = 1 - 2 * (x * x + z * z);
  return [Math.atan2(m32, m22) / DEG_TO_RAD, pitch / DEG_TO_RAD, 0];
}

/** Mischung auf dem kürzesten Drehweg, normiert (für kleine und mittlere Winkel wie Slerp). */
export function mixQuat(a: Quat, b: Quat, t: number): Quat {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const sign = dot < 0 ? -1 : 1;
  const angle = Math.acos(Math.min(1, Math.abs(dot)));
  let ka = 1 - t;
  let kb = t;
  if (angle > 1e-4) {
    const s = Math.sin(angle);
    ka = Math.sin((1 - t) * angle) / s;
    kb = Math.sin(t * angle) / s;
  }
  const out = [0, 1, 2, 3].map((i) => (a[i] ?? 0) * ka + (b[i] ?? 0) * sign * kb);
  const len = Math.hypot(...out) || 1;
  return [(out[0] ?? 0) / len, (out[1] ?? 0) / len, (out[2] ?? 0) / len, (out[3] ?? 0) / len];
}

/** Zwei Winkelsätze (Grad) auf dem kürzesten Drehweg mischen. */
export function mixDegrees(a: Angles, b: Angles, t: number): [number, number, number] {
  if (t <= 0) return [a[0], a[1], a[2]];
  if (t >= 1) return [b[0], b[1], b[2]];
  return quatToDegrees(mixQuat(quatFromDegrees(a), quatFromDegrees(b), t));
}
