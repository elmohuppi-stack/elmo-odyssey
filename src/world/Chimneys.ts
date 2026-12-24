import { DEG_TO_RAD } from '../core/math';
import type { SceneryConfig } from '../data/sceneryData';
import type { IslandConfig } from '../data/worldSchemas';
import type { Terrain } from './Terrain';

/** Weltpunkte aller Rauchöffnungen: je Bauwerk mit Eintrag, gedreht wie das Bauwerk. */
export function chimneyPoints(
  island: IslandConfig,
  terrain: Terrain,
  sources: SceneryConfig['wildlife']['smoke']['sources'],
): Array<{ x: number; y: number; z: number }> {
  return island.structures.flatMap((place) => {
    const source = sources.find((s) => s.structure === place.id);
    if (!source) return [];
    const cos = Math.cos(place.yawDeg * DEG_TO_RAD);
    const sin = Math.sin(place.yawDeg * DEG_TO_RAD);
    const ground = place.y ?? terrain.heightAt(place.x, place.z);
    return [
      {
        x: place.x + source.x * cos + source.z * sin,
        y: ground + source.y,
        z: place.z - source.x * sin + source.z * cos,
      },
    ];
  });
}
