import { describe, expect, it } from 'vitest';
import { attackClipTime } from '../../src/animation/AttackClip';
import { directionClip, toLocalMove } from '../../src/animation/StanceClips';
import { InputBuffer } from '../../src/combat/InputBuffer';
import { lungeSpeed, lungeTravel } from '../../src/combat/Lunge';
import { NO_CONTEXT, selectMove } from '../../src/combat/MoveSelector';
import { pickTarget } from '../../src/combat/Targeting';
import { weaponCapsule } from '../../src/combat/WeaponCapsule';
import { loadAttacksConfig, loadCombatConfig } from '../../src/data/combatData';
import type { AttackDef } from '../../src/data/combatSchemas';

const config = loadCombatConfig();
const attacks = new Map(loadAttacksConfig().attacks.map((a) => [a.id, a]));

function attack(id: string): AttackDef {
  const def = attacks.get(id);
  if (!def) throw new Error(`Angriff ${id} fehlt`);
  return def;
}

describe('Angriffswahl nach Situation (COMBAT_MOVES §4)', () => {
  const near = { ...NO_CONTEXT, distance: 1.4, enemiesNear: 1 };
  const pick = (button: 'light' | 'heavy', extra: object): string | null =>
    selectMove(config.player.moves, button, { ...near, ...extra });

  it('bleibt nah am Gegner bei Kombo und schwerem Hieb', () => {
    expect(pick('light', {})).toBeNull();
    expect(pick('heavy', {})).toBeNull();
  });

  it.each([
    ['light', { distance: 3.5 }, 'leap'],
    ['heavy', { distance: 3.5 }, 'thrust'],
    ['light', { afterDodge: true }, 'dashSlash'],
    ['heavy', { targetGuarding: true }, 'kick'],
    ['light', { guarding: true }, 'shieldBash'],
    ['heavy', { enemiesNear: 2 }, 'spin'],
    ['light', { targetOpen: true }, 'counter'],
    ['light', { targetDown: true }, 'finisher'],
  ] as const)('%s bei %j ergibt %s', (button, extra, expected) => {
    expect(pick(button, extra)).toBe(expected);
  });
});

describe('Schritt und Clip eines Angriffs', () => {
  const leap = attack('leap');

  it('endet vor dem Ziel und nie weiter als die Strecke', () => {
    const max = leap.lunge?.distance ?? 0;
    expect(max).toBeGreaterThan(0);
    expect(lungeTravel(leap, 100, 1)).toBe(max);
    expect(lungeTravel(leap, 1.5, 1)).toBeCloseTo(0.5);
    expect(lungeTravel(leap, 0.5, 1)).toBe(0);
    expect(lungeTravel(leap, null, 1)).toBe(max);
  });

  it('legt insgesamt genau die Strecke zurück', () => {
    const dt = 1 / 1000;
    let sum = 0;
    for (let t = 0; t < 2; t += dt) sum += lungeSpeed(leap, t, 2) * dt;
    expect(sum).toBeCloseTo(2, 1);
  });

  it('legt den Clip-Treffer auf den Beginn der Trefferzeit', () => {
    for (const def of attacks.values()) {
      if (!def.clip) continue;
      expect(attackClipTime(def, 0)).toBeCloseTo(def.clip.from);
      expect(attackClipTime(def, def.windup)).toBeCloseTo(def.clip.hit);
      expect(attackClipTime(def, 99)).toBeCloseTo(def.clip.to);
    }
  });
});

describe('Richtung in Kampfstellung', () => {
  const clips = config.player.stance.clips;

  it('rechnet Weltrichtung in Blickrichtung um', () => {
    expect(toLocalMove(0, -1, 0).forward).toBeCloseTo(1);
    expect(toLocalMove(1, 0, 0).side).toBeCloseTo(1);
    expect(toLocalMove(-1, 0, Math.PI / 2).forward).toBeCloseTo(1);
  });

  it('wählt den passenden Clip', () => {
    expect(directionClip({ forward: 0, side: 0 }, clips)).toBe(clips.idle);
    expect(directionClip({ forward: 1, side: 0.2 }, clips)).toBe(clips.forward);
    expect(directionClip({ forward: -1, side: 0 }, clips)).toBe(clips.back);
    expect(directionClip({ forward: 0.2, side: 1 }, clips)).toBe(clips.right);
    expect(directionClip({ forward: 0, side: -1 }, clips)).toBe(clips.left);
  });
});

describe('InputBuffer', () => {
  const none = { attack: false, dodge: false };

  it('merkt einen Schlag und vergisst ihn nach Ablauf', () => {
    const buffer = new InputBuffer(0.1);
    buffer.press('light');
    buffer.advance(0.05, none);
    expect(buffer.pressed.light).toBe(true);
    buffer.advance(0.06, none);
    expect(buffer.pressed.light).toBe(false);
  });

  it('löscht verbrauchte Tasten und lässt eine Parade nur einen Schritt gelten', () => {
    const buffer = new InputBuffer(0.2);
    buffer.press('light');
    buffer.advance(0.01, { attack: true, dodge: false });
    expect(buffer.pressed.light).toBe(false);
    buffer.press('parry');
    expect(buffer.pressed.parry).toBe(true);
    buffer.advance(0.01, none);
    expect(buffer.pressed.parry).toBe(false);
  });
});

describe('Ziel und Trefferform', () => {
  const at = (x: number, z: number): { center: { x: number; y: number; z: number } } => ({
    center: { x, y: 0, z },
  });
  const origin = { x: 0, y: 0, z: 0 };

  it('nimmt den nächsten Gegner, mit Richtungswunsch den in dieser Richtung', () => {
    const front = at(0, -2);
    const side = at(3, 0);
    expect(pickTarget([front, side], origin, 5, { x: 0, z: 0 })).toBe(front);
    expect(pickTarget([front, side], origin, 5, { x: 1, z: 0 })).toBe(side);
    expect(pickTarget([side], origin, 2, { x: 0, z: 0 })).toBeNull();
  });

  it('Rundum-Angriffe treffen um den Körper, andere nach vorn', () => {
    const spin = weaponCapsule(origin, 0, attack('spin'));
    expect(spin.a).toEqual(spin.b);
    const hit = weaponCapsule(origin, 0, attack('light1'));
    expect(hit.b.z).toBeLessThan(hit.a.z);
  });
});
