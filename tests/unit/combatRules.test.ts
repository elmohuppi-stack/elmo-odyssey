import { describe, expect, it } from 'vitest';
import { resolveHit, type DefenderState } from '../../src/combat/DamageResolver';
import { Adrenaline } from '../../src/combat/Adrenaline';
import { Director } from '../../src/combat/Director';
import { capsulesOverlap, segmentDistance } from '../../src/combat/HitGeometry';
import { Vitals } from '../../src/combat/Vitals';
import { WaveTracker } from '../../src/combat/WaveTracker';
import { EnemyBrain } from '../../src/enemy/EnemyBrain';
import type { AttackDef } from '../../src/data/combatSchemas';

const attack: AttackDef = {
  id: 'light1',
  windup: 0.1,
  active: 0.2,
  recovery: 0.4,
  cancelInto: { dodge: 0.5, light: 0.75 },
  damage: 10,
  stanceDamage: 5,
  reach: { radius: 0.3, length: 1.5 },
  parryable: true,
  knockback: 0.4,
  hitStop: 0.05,
  pose: 'slash',
  reaction: 'hitLight',
  radial: false,
  guardBreak: false,
};
const red: AttackDef = { ...attack, id: 'enemy_heavy', parryable: false, damage: 20 };

const open: DefenderState = {
  invulnerable: false,
  perfectDodge: false,
  parryOpen: false,
  parryable: true,
  blocking: false,
  blockDamageFactor: 0.3,
  blockStanceCost: 15,
};

describe('resolveHit (Reihenfolge §5.3)', () => {
  it('Ausweichen schlägt alles: I-Frames machen den Treffer wirkungslos', () => {
    const result = resolveHit(attack, { ...open, invulnerable: true, parryOpen: true });
    expect(result).toEqual({ kind: 'dodged', perfect: false });
  });

  it('meldet perfektes Ausweichen, wenn das Ausweichen perfekt war', () => {
    const result = resolveHit(attack, { ...open, invulnerable: true, perfectDodge: true });
    expect(result).toEqual({ kind: 'dodged', perfect: true });
  });

  it('parriert parierbare Angriffe bei offenem Paradefenster', () => {
    expect(resolveHit(attack, { ...open, parryOpen: true })).toEqual({ kind: 'parried' });
  });

  it('kann rote Angriffe nicht parieren, auch nicht bei offenem Fenster', () => {
    const result = resolveHit(red, { ...open, parryOpen: true });
    expect(result.kind).toBe('hit');
  });

  it('blockt mit reduziertem Schaden und Haltungskosten', () => {
    const result = resolveHit(red, { ...open, blocking: true });
    expect(result).toEqual({ kind: 'blocked', damage: 6, stanceDamage: 15 });
  });

  it('macht ohne Verteidigung vollen Schaden und Rückstoß', () => {
    expect(resolveHit(attack, open)).toEqual({
      kind: 'hit',
      damage: 10,
      stanceDamage: 5,
      knockback: 0.4,
    });
  });

  it('multipliziert den Schaden für Konter', () => {
    const result = resolveHit(attack, open, { damageMultiplier: 2.5 });
    expect(result).toEqual({ kind: 'hit', damage: 25, stanceDamage: 12.5, knockback: 0.4 });
  });
});

describe('Vitals', () => {
  const rules = { maxHealth: 100, maxStance: 100, regenPerSecond: 10, regenDelay: 1 };

  it('zieht Leben ab und stirbt bei 0', () => {
    const v = new Vitals(rules);
    v.takeDamage(60);
    expect(v.health).toBe(40);
    v.takeDamage(100);
    expect(v.health).toBe(0);
    expect(v.dead).toBe(true);
  });

  it('bricht die Haltung und meldet den Bruch genau einmal', () => {
    const v = new Vitals(rules);
    expect(v.takeStanceDamage(60)).toBe(false);
    expect(v.takeStanceDamage(60)).toBe(true);
    expect(v.stanceBroken).toBe(true);
    expect(v.takeStanceDamage(10)).toBe(false);
  });

  it('regeneriert Haltung erst nach der Pause ohne Schaden', () => {
    const v = new Vitals(rules);
    v.takeStanceDamage(50);
    v.update(0.5);
    expect(v.stance).toBe(50);
    v.update(1);
    expect(v.stance).toBeCloseTo(55, 5);
  });

  it('bleibt nach Wiederherstellung der Haltung eine gültige Zahl', () => {
    const v = new Vitals(rules);
    v.takeStanceDamage(50);
    v.restoreStance();
    v.update(0.5);
    v.update(2);
    expect(Number.isFinite(v.stance)).toBe(true);
    expect(v.stance).toBe(100);
  });

  it('hat ohne Haltungsleiste keine Haltung', () => {
    const v = new Vitals({ ...rules, maxStance: 0 });
    expect(v.takeStanceDamage(50)).toBe(false);
    expect(v.stanceBroken).toBe(false);
  });
});

describe('Adrenaline', () => {
  it('deckelt bei den Segmenten und verbraucht nur, wenn genug da ist', () => {
    const a = new Adrenaline(4);
    a.gain(3);
    a.gain(3);
    expect(a.value).toBe(4);
    expect(a.spend(5)).toBe(false);
    expect(a.spend(2)).toBe(true);
    expect(a.value).toBe(2);
  });
});

describe('HitGeometry', () => {
  it('misst den Abstand paralleler und windschiefer Strecken', () => {
    expect(
      segmentDistance(
        { x: 0, y: 0, z: 0 },
        { x: 1, y: 0, z: 0 },
        { x: 0, y: 2, z: 0 },
        { x: 1, y: 2, z: 0 },
      ),
    ).toBeCloseTo(2);
    expect(
      segmentDistance(
        { x: 0, y: 0, z: 0 },
        { x: 1, y: 0, z: 0 },
        { x: 2, y: 1, z: 0 },
        { x: 2, y: 1, z: 1 },
      ),
    ).toBeCloseTo(Math.SQRT2);
  });

  it('erkennt Kapseln, die sich berühren, und lehnt entfernte ab', () => {
    const a = { a: { x: 0, y: 0, z: 0 }, b: { x: 0, y: 1.8, z: 0 }, radius: 0.3 };
    const near = { a: { x: 0.5, y: 0, z: 0 }, b: { x: 0.5, y: 1.8, z: 0 }, radius: 0.3 };
    const far = { a: { x: 1.2, y: 0, z: 0 }, b: { x: 1.2, y: 1.8, z: 0 }, radius: 0.3 };
    expect(capsulesOverlap(a, near)).toBe(true);
    expect(capsulesOverlap(a, far)).toBe(false);
  });
});

describe('Director', () => {
  it('vergibt höchstens so viele Tokens wie erlaubt', () => {
    const d = new Director(2);
    expect(d.request('a')).toBe(true);
    expect(d.request('b')).toBe(true);
    expect(d.request('c')).toBe(false);
    d.release('a');
    expect(d.request('c')).toBe(true);
    expect(d.inUse).toBe(2);
  });

  it('gibt einem Gegner, der schon einen Token hält, ihn weiter', () => {
    const d = new Director(1);
    expect(d.request('a')).toBe(true);
    expect(d.request('a')).toBe(true);
    expect(d.inUse).toBe(1);
  });
});

describe('WaveTracker', () => {
  it('spawnt Welle 1 nach der Pause, dann nach dem Leerräumen die nächste', () => {
    const w = new WaveTracker([['soldier'], ['soldier', 'soldier']], 1);
    expect(w.update(0.5, 0)).toBeNull();
    expect(w.update(0.6, 0)).toEqual({ type: 'spawn', wave: 1, enemies: ['soldier'] });
    expect(w.update(0.1, 1)).toBeNull();
    expect(w.update(0.1, 0)).toBeNull();
    expect(w.update(1, 0)).toEqual({ type: 'spawn', wave: 2, enemies: ['soldier', 'soldier'] });
  });

  it('meldet den Sieg, wenn die letzte Welle besiegt ist', () => {
    const w = new WaveTracker([['soldier']], 0.5);
    w.update(0.6, 0);
    expect(w.update(0, 0)).toEqual({ type: 'won' });
    expect(w.finished).toBe(true);
    expect(w.update(10, 0)).toBeNull();
  });
});

describe('EnemyBrain', () => {
  const rules = { detectRange: 10, attackRange: 2, cooldownSeconds: 1 };

  it('bleibt untätig, bis der Spieler in Erkennungsreichweite ist', () => {
    const b = new EnemyBrain(rules);
    expect(b.update(0.1, { distance: 12, busy: false }).mode).toBe('idle');
    expect(b.update(0.1, { distance: 9, busy: false }).mode).toBe('approach');
  });

  it('nähert sich bis zur Angriffsreichweite und verlangt dann einen Angriff', () => {
    const b = new EnemyBrain(rules);
    b.update(0.1, { distance: 5, busy: false });
    expect(b.update(0.1, { distance: 3, busy: false })).toEqual({
      mode: 'approach',
      wantsAttack: false,
    });
    expect(b.update(0.1, { distance: 1.5, busy: false })).toEqual({
      mode: 'hold',
      wantsAttack: true,
    });
  });

  it('wartet nach einem Angriff die Abklingzeit ab', () => {
    const b = new EnemyBrain(rules);
    b.update(0.1, { distance: 1.5, busy: false });
    b.notifyAttackEnded();
    expect(b.update(0.5, { distance: 1.5, busy: false }).wantsAttack).toBe(false);
    expect(b.update(0.6, { distance: 1.5, busy: false }).wantsAttack).toBe(true);
  });

  it('verliert den Spieler erst bei 1,5-facher Erkennungsreichweite', () => {
    const b = new EnemyBrain(rules);
    b.update(0.1, { distance: 5, busy: false });
    expect(b.update(0.1, { distance: 14, busy: false }).mode).toBe('approach');
    expect(b.update(0.1, { distance: 16, busy: false }).mode).toBe('idle');
    expect(b.isEngaged).toBe(false);
  });
});
