/** Überträgt Knochen-Bewegungen auf die Gelenke von `FigureRig` (docs/specs/COMBAT_MOVES.md §3). */
import { Euler, Quaternion, Vector3 } from 'three';
import { worldPose } from './glb.js';

/** Knochennamen je Paket, zugeordnet zu unseren Gelenken. */
export const SKELETONS = {
  kaykit: {
    hipsRot: 'hips',
    torso: 'chest',
    head: 'head',
    armL: 'upperarm.l',
    elbowL: 'lowerarm.l',
    wristL: 'hand.l',
    armR: 'upperarm.r',
    elbowR: 'lowerarm.r',
    wristR: 'hand.r',
    legL: 'upperleg.l',
    kneeL: 'lowerleg.l',
    ankleL: 'foot.l',
    toeL: 'toes.l',
    legR: 'upperleg.r',
    kneeR: 'lowerleg.r',
    ankleR: 'foot.r',
    toeR: 'toes.r',
  },
  ual: {
    hipsRot: 'pelvis',
    torso: 'spine_03',
    head: 'Head',
    armL: 'upperarm_l',
    elbowL: 'lowerarm_l',
    wristL: 'hand_l',
    armR: 'upperarm_r',
    elbowR: 'lowerarm_r',
    wristR: 'hand_r',
    legL: 'thigh_l',
    kneeL: 'calf_l',
    ankleL: 'foot_l',
    toeL: 'ball_l',
    legR: 'thigh_r',
    kneeR: 'calf_r',
    ankleR: 'foot_r',
    toeR: 'ball_r',
  },
};

/** Reihenfolge der Gelenke in einem Bild; je Gelenk drei Winkel in Grad. Muss zu MotionClips.ts passen. */
export const JOINT_ORDER = [
  'hipsRot',
  'torso',
  'head',
  'armL',
  'elbowL',
  'wristL',
  'armR',
  'elbowR',
  'wristR',
  'legL',
  'kneeL',
  'ankleL',
  'legR',
  'kneeR',
  'ankleR',
];

const PARENT = {
  hipsRot: null,
  torso: 'hipsRot',
  head: 'torso',
  armL: 'torso',
  elbowL: 'armL',
  wristL: 'elbowL',
  armR: 'torso',
  elbowR: 'armR',
  wristR: 'elbowR',
  legL: 'hipsRot',
  kneeL: 'legL',
  ankleL: 'kneeL',
  legR: 'hipsRot',
  kneeR: 'legR',
  ankleR: 'kneeR',
};

const HALF = Math.PI / 2;
const euler = (x, y, z) => new Quaternion().setFromEuler(new Euler(x, y, z));
/** Quelle blickt nach +Z, unsere Figur nach −Z. */
const TURN = euler(0, Math.PI, 0);
const TURN_BACK = TURN.clone().invert();
const NONE = new Quaternion();
/** Ruhehaltung der Quelle (T-Pose) aus Sicht unserer Figur (Arme hängen, Klinge zeigt nach unten). */
const REST = {
  armL: euler(0, 0, -HALF),
  elbowL: euler(0, 0, -HALF),
  wristL: euler(0, 0, -HALF),
  armR: euler(0, 0, HALF),
  elbowR: euler(0, 0, HALF),
  wristR: euler(0, 0, HALF),
};
/** Die Waffe sitzt quer in der rechten Faust (wie `WEAPON_GRIP` in `FigureRig`). */
const GRIP = euler(0, 0, HALF)
  .invert()
  .multiply(euler(HALF, 0, 0));

/** Welt-Drehung je Gelenk unserer Figur zur Zeit `t`, dazu die Lage der Quelle. */
export function solveFrame(glb, bones, rest, clip, t, scale) {
  const pose = worldPose(glb, clip, t);
  const world = {};
  for (const joint of JOINT_ORDER) {
    const i = glb.index.get(bones[joint]);
    const delta = pose[i].q.clone().multiply(rest[i].q.clone().invert());
    world[joint] = TURN.clone()
      .multiply(delta)
      .multiply(TURN_BACK)
      .multiply(REST[joint] ?? NONE);
  }
  const hips = glb.index.get(bones.hipsRot);
  const shift = pose[hips].p.clone().sub(rest[hips].p).multiplyScalar(scale);
  let lift = Infinity;
  for (const name of ['ankleL', 'toeL', 'ankleR', 'toeR']) {
    const i = glb.index.get(bones[name]);
    lift = Math.min(lift, pose[i].p.y - rest[i].p.y);
  }
  return { world, shift: { x: -shift.x, y: shift.y, z: -shift.z }, lift: lift * scale };
}

/** Tiefster Punkt beider Sohlen relativ zum Becken. */
export function lowestSole(world, body) {
  let lowest = Infinity;
  for (const [side, x] of [
    ['L', -1],
    ['R', 1],
  ]) {
    const p = new Vector3(x * body.hipWidth, 0, 0).applyQuaternion(world.hipsRot);
    p.add(new Vector3(0, -body.legLength / 2, 0).applyQuaternion(world[`leg${side}`]));
    p.add(new Vector3(0, -body.legLength / 2, 0).applyQuaternion(world[`knee${side}`]));
    for (const z of [body.heelZ, body.toeZ]) {
      const corner = new Vector3(0, -body.soleDrop, z).applyQuaternion(world[`ankle${side}`]);
      lowest = Math.min(lowest, p.y + corner.y);
    }
  }
  return lowest;
}

export function localAngles(world) {
  const out = [];
  for (const joint of JOINT_ORDER) {
    const parent = PARENT[joint];
    const q = parent ? world[parent].clone().invert().multiply(world[joint]) : world[joint].clone();
    const e = new Euler().setFromQuaternion(q);
    out.push(...[e.x, e.y, e.z].map((v) => Math.round((v * 1800) / Math.PI) / 10 + 0));
  }
  return out;
}

/** Klingenspitze relativ zum Becken, für die Suche nach dem Trefferzeitpunkt. */
export function bladeTip(world, body, shift) {
  const p = new Vector3(shift.x, shift.y, shift.z);
  p.add(new Vector3(0.27, 0.52, 0).applyQuaternion(world.torso));
  p.add(new Vector3(0, -body.armLength / 2, 0).applyQuaternion(world.armR));
  p.add(new Vector3(0, -body.armLength / 2, 0).applyQuaternion(world.elbowR));
  return p.add(new Vector3(0, -0.75, 0).applyQuaternion(world.wristR.clone().multiply(GRIP)));
}
