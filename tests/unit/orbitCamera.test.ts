import { describe, expect, it } from 'vitest';
import { OrbitCamera } from '../../src/camera/OrbitCamera';
import { CameraModes } from '../../src/camera/CameraModes';
import { parseCameraConfig } from '../../src/data/loadData';
import cameraJson from '../../src/data/camera.json';

const config = parseCameraConfig(cameraJson);
const PIVOT = { x: 0, y: 1.6, z: 0 };
const explore = config.modes.explore;

function makeCamera(startYawDeg = 0, startPitchDeg = 0): OrbitCamera {
  return new OrbitCamera({ ...config, startYawDeg, startPitchDeg }, explore.distance);
}

describe('OrbitCamera', () => {
  it('stellt einen Gegner schräg neben die Figur und bleibt im erlaubten Winkel stehen', () => {
    const { minDeg, maxDeg } = config.combatFollow;
    const angleAfter = (focusDeg: number): number => {
      const cam = makeCamera(0, 0);
      for (let i = 0; i < 600; i++) cam.follow((focusDeg * Math.PI) / 180, 1 / 60);
      return focusDeg - (cam.yawRad * 180) / Math.PI;
    };
    expect(angleAfter(0)).toBeCloseTo(-minDeg, 1);
    expect(angleAfter(120)).toBeCloseTo(maxDeg, 1);
    expect(angleAfter((minDeg + maxDeg) / 2)).toBeCloseTo((minDeg + maxDeg) / 2, 5);
  });

  it('steht bei Gierwinkel 0 hinter der Figur (Kamera bei +Z, Blick nach −Z)', () => {
    const cam = makeCamera(0, 0);
    const pose = cam.pose(PIVOT, { ...explore, shoulder: 0 });
    expect(pose.position.z).toBeGreaterThan(PIVOT.z);
    expect(pose.position.x).toBeCloseTo(PIVOT.x, 10);
    expect(pose.position.y).toBeCloseTo(PIVOT.y, 10);
  });

  it('liegt mit positiver Neigung über dem Blickpunkt', () => {
    const cam = makeCamera(0, 30);
    const pose = cam.pose(PIVOT, { ...explore, shoulder: 0 });
    expect(pose.position.y).toBeGreaterThan(PIVOT.y);
  });

  it('hält den Abstand zwischen Kamera und Blickpunkt', () => {
    const cam = makeCamera(37, 20);
    const pose = cam.pose(PIVOT, { ...explore, shoulder: 0.6 });
    const dx = pose.position.x - pose.target.x;
    const dy = pose.position.y - pose.target.y;
    const dz = pose.position.z - pose.target.z;
    expect(Math.hypot(dx, dy, dz)).toBeCloseTo(cam.currentDistance, 6);
  });

  it('verschiebt den Blickpunkt bei Schulterversatz nach rechts', () => {
    const cam = makeCamera(0, 0);
    const pose = cam.pose(PIVOT, { ...explore, shoulder: 1 });
    expect(pose.target.x).toBeGreaterThan(PIVOT.x);
  });

  it('klemmt die Neigung in die Grenzen', () => {
    const cam = makeCamera(0, 0);
    cam.look(0, 100);
    expect(cam.pitchRad * (180 / Math.PI)).toBeCloseTo(config.pitchLimitsDeg[1], 6);
    cam.look(0, -500);
    expect(cam.pitchRad * (180 / Math.PI)).toBeCloseTo(config.pitchLimitsDeg[0], 6);
  });

  it('dreht bei positivem Input nach rechts (Blickrichtung dreht sich zur Rechten)', () => {
    const cam = makeCamera(0, 0);
    const before = cam.forwardFlat;
    cam.look(0.3, 0);
    const after = cam.forwardFlat;
    // Rechts von „vorne" ist die Richtung, in die sich der Blick dreht.
    const right = cam.rightFlat;
    expect(after.x * right.x + after.z * right.z).toBeGreaterThan(
      before.x * right.x + before.z * right.z,
    );
  });

  it('bleibt bei freiem Weg auf dem Wunschabstand', () => {
    const cam = makeCamera();
    for (let i = 0; i < 300; i++) cam.updateDistance(1 / 60, explore.distance, Infinity);
    expect(cam.currentDistance).toBeCloseTo(explore.distance, 4);
  });

  it('rückt bei einem Hindernis sofort ab, ohne in die Wand zu ragen', () => {
    const cam = makeCamera();
    cam.updateDistance(1 / 60, explore.distance, 1.2);
    expect(cam.currentDistance).toBeCloseTo(1.2, 10);
  });

  it('kehrt nach dem Hindernis langsam zum Wunschabstand zurück', () => {
    const cam = makeCamera();
    cam.updateDistance(1 / 60, explore.distance, 1.2);
    cam.updateDistance(1 / 60, explore.distance, Infinity);
    expect(cam.currentDistance).toBeLessThan(explore.distance);
    expect(cam.currentDistance).toBeGreaterThan(1.2);
  });
});

describe('CameraModes', () => {
  it('startet im Modus explore mit dessen Werten', () => {
    const modes = new CameraModes(config);
    expect(modes.mode).toBe('explore');
    expect(modes.params.distance).toBeCloseTo(explore.distance, 10);
  });

  it('blendet beim Moduswechsel über die Übergangszeit', () => {
    const modes = new CameraModes(config);
    modes.setMode('combat');
    modes.update(config.transitionSeconds / 2);
    const mid = modes.params.distance;
    expect(mid).toBeGreaterThan(explore.distance);
    expect(mid).toBeLessThan(config.modes.combat.distance);
    modes.update(config.transitionSeconds);
    expect(modes.params.distance).toBeCloseTo(config.modes.combat.distance, 10);
  });
});
