import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../src/core/Random';
import { AttackPlan } from '../../src/enemy/AttackPlan';
import { EnemyBrain } from '../../src/enemy/EnemyBrain';
import { Footwork } from '../../src/enemy/Footwork';

describe('AttackPlan', () => {
  const options = [
    { id: 'nah', weight: 1, minRange: 0, maxRange: 2 },
    { id: 'mittel', weight: 1, minRange: 0, maxRange: 3 },
    { id: 'fern', weight: 1, minRange: 2.5, maxRange: 5 },
  ];

  it('wiederholt sich nicht direkt und plant nah am Spieler keinen Fernangriff', () => {
    const plan = new AttackPlan(options, seededRandom(3));
    for (let i = 0; i < 50; i++) {
      const before = plan.next.id;
      plan.advance(1);
      expect(plan.next.id).not.toBe(before);
      expect(plan.next.id).not.toBe('fern');
    }
  });

  it('prüft die Reichweite des geplanten Angriffs', () => {
    const plan = new AttackPlan([{ id: 'fern', weight: 1, minRange: 2, maxRange: 4 }], () => 0);
    expect(plan.inRange(1)).toBe(false);
    expect(plan.inRange(3)).toBe(true);
    expect(plan.inRange(5)).toBe(false);
  });
});

describe('Footwork', () => {
  const rules = {
    ringDistance: 3,
    tolerance: 0.4,
    speed: 1.5,
    switchSeconds: [0.5, 1] as [number, number],
    restChance: 0.2,
  };

  it('hält den Ringabstand', () => {
    const feet = new Footwork(rules, seededRandom(1));
    expect(feet.update(0.1, 5).toward).toBe(1.5);
    expect(feet.update(0.1, 3.1).toward).toBe(0);
    expect(feet.update(0.1, 1).toward).toBe(-1.5);
  });

  it('umkreist in beide Richtungen und ruht auch', () => {
    const feet = new Footwork(rules, seededRandom(5));
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) seen.add(Math.sign(feet.update(0.1, 3).around));
    expect([...seen].sort((a, b) => a - b)).toEqual([-1, 0, 1]);
  });
});

describe('EnemyBrain: Pause auf dem Ring', () => {
  it('wartet die Pause im Ring ab und greift danach an', () => {
    const brain = new EnemyBrain({ detectRange: 10, attackRange: 2, cooldownSeconds: 1 });
    const input = { distance: 3, busy: false, range: 2, ring: 3.5 };
    brain.notifyAttackEnded();
    expect(brain.update(0.1, input).mode).toBe('hold');
    brain.ready();
    expect(brain.update(0.1, input).mode).toBe('approach');
    expect(brain.update(0.1, { ...input, distance: 1.5 }).wantsAttack).toBe(true);
  });
});
