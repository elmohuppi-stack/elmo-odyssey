import { describe, expect, it } from 'vitest';
import { buildMoveIntent } from '../../src/player/MoveIntent';

const CAMERA = {
  forward: { x: 0, z: -1 },
  right: { x: 1, z: 0 },
};
const NO_BUTTONS = { sprint: false, crouch: false, jumpPressed: false };

describe('buildMoveIntent', () => {
  it('geht bei Vorwärts in Blickrichtung der Kamera', () => {
    const intent = buildMoveIntent({ x: 0, y: 1 }, CAMERA, NO_BUTTONS);
    expect(intent.dirX).toBeCloseTo(0, 10);
    expect(intent.dirZ).toBeCloseTo(-1, 10);
    expect(intent.intensity).toBe(1);
  });

  it('geht bei Rechts nach rechts von der Kamera aus', () => {
    const intent = buildMoveIntent({ x: 1, y: 0 }, CAMERA, NO_BUTTONS);
    expect(intent.dirX).toBeCloseTo(1, 10);
    expect(intent.dirZ).toBeCloseTo(0, 10);
  });

  it('begrenzt die Stärke auf 1, auch bei diagonaler Eingabe', () => {
    const intent = buildMoveIntent({ x: 1, y: 1 }, CAMERA, NO_BUTTONS);
    expect(intent.intensity).toBe(1);
  });

  it('übernimmt Sprint, Ducken und Sprung', () => {
    const intent = buildMoveIntent({ x: 0, y: 0.5 }, CAMERA, {
      sprint: true,
      crouch: false,
      jumpPressed: true,
    });
    expect(intent.intensity).toBeCloseTo(0.5, 10);
    expect(intent.sprint).toBe(true);
    expect(intent.jumpPressed).toBe(true);
  });
});
