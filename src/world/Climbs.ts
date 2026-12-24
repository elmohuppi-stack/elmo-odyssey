import { DEG_TO_RAD, wrapAngle, type Vec3 } from '../core/math';
import type { ExplorationConfig } from '../data/exploreData';

/**
 * Kletterkante in Weltkoordinaten: `face` liegt unten auf der Wandfläche, `yaw` blickt zur Wand
 * (Figurenkonvention: 0 = nach −Z).
 */
export interface ClimbLink {
  readonly face: Vec3;
  readonly yaw: number;
  readonly height: number;
  readonly reach: number;
}

/** Fester Weg einer Kletterei: erst hoch bis über die Kante, dann nach vorn. Fußhöhen. */
export interface ClimbRoute {
  readonly bottom: Vec3;
  readonly edge: Vec3;
  readonly top: Vec3;
  readonly yaw: number;
}

export function climbRoute(link: ClimbLink, standoff: number): ClimbRoute {
  const dx = -Math.sin(link.yaw);
  const dz = -Math.cos(link.yaw);
  const { face, height, reach, yaw } = link;
  const bottom = { x: face.x - dx * standoff, y: face.y, z: face.z - dz * standoff };
  const edge = { x: bottom.x, y: face.y + height, z: bottom.z };
  const top = { x: face.x + dx * reach, y: edge.y, z: face.z + dz * reach };
  return { bottom, edge, top, yaw };
}

/** Die Kante, an der die Figur gerade klettern kann: nah am Einstieg und zur Wand gedreht. */
export function findClimb(
  links: readonly ClimbLink[],
  feet: Vec3,
  facing: number,
  rules: ExplorationConfig['climb'],
): ClimbLink | null {
  for (const link of links) {
    const { bottom } = climbRoute(link, rules.standoff);
    if (Math.hypot(feet.x - bottom.x, feet.z - bottom.z) > rules.reachSide) continue;
    if (Math.abs(feet.y - bottom.y) > rules.reachHeight) continue;
    if (Math.abs(wrapAngle(link.yaw - facing)) > rules.facingDeg * DEG_TO_RAD) continue;
    return link;
  }
  return null;
}
