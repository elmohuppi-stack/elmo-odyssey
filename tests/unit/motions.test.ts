import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mixDegrees, quatFromDegrees, quatToDegrees } from '../../src/core/quat';
import { loadAttacksConfig } from '../../src/data/combatData';
import { loadAnimationsConfig, loadLookConfig, loadMotions } from '../../src/data/loadData';

const RAD = Math.PI / 180;

describe('quat', () => {
  const samples = [
    [10, 20, 30],
    [-80, 45, 120],
    [170, -60, -15],
  ] as const;

  it('stimmt mit der XYZ-Reihenfolge von three überein', () => {
    for (const [x, y, z] of samples) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x * RAD, y * RAD, z * RAD));
      const own = new THREE.Quaternion(...quatFromDegrees([x, y, z]));
      expect(Math.abs(q.dot(own))).toBeCloseTo(1, 6);
      const back = new THREE.Quaternion(
        ...quatFromDegrees(quatToDegrees(quatFromDegrees([x, y, z]))),
      );
      expect(Math.abs(q.dot(back))).toBeCloseTo(1, 6);
    }
  });

  it('mischt auf dem kurzen Weg', () => {
    const [x] = mixDegrees([170, 0, 0], [-170, 0, 0], 0.5);
    expect(Math.abs(x)).toBeCloseTo(180, 3);
  });
});

describe('motions.json', () => {
  it('ist für die Proportionen aus look.json gerechnet', () => {
    // Weichen sie ab, schweben oder versinken die Füße: `npm run bake:motions` neu ausführen.
    expect(loadMotions().body).toEqual(loadLookConfig().figures.proportions);
  });

  it('enthält jeden Clip, den ein Angriff nutzt, mit gültigem Ausschnitt', () => {
    const { clips } = loadAnimationsConfig();
    for (const def of loadAttacksConfig().attacks) {
      const clip = clips[def.pose];
      expect(clip, def.pose).toBeDefined();
      if (def.clip) expect(def.clip.to, def.id).toBeLessThanOrEqual((clip?.duration ?? 0) + 0.02);
    }
  });
});
