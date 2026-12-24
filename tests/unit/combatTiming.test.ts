import { describe, expect, it } from 'vitest';
import { AttackTimeline } from '../../src/combat/AttackTimeline';
import { Combo } from '../../src/combat/Combo';
import { Defense } from '../../src/combat/Defense';
import { Dodge } from '../../src/combat/Dodge';
import { TimeEffects } from '../../src/combat/TimeEffects';
import type { AttackDef } from '../../src/data/combatSchemas';

const light: AttackDef = {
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

describe('AttackTimeline', () => {
  it('durchläuft Vorlauf, Trefferzeit, Nachlauf und endet', () => {
    const t = new AttackTimeline(light);
    expect(t.phase).toBe('windup');
    t.update(0.09);
    expect(t.phase).toBe('windup');
    t.update(0.02);
    expect(t.phase).toBe('active');
    expect(t.hitActive).toBe(true);
    t.update(0.2);
    expect(t.phase).toBe('recovery');
    expect(t.hitActive).toBe(false);
    t.update(0.4);
    expect(t.phase).toBe('done');
    expect(t.finished).toBe(true);
  });

  it('meldet die Zeit bis zur Trefferzeit', () => {
    const t = new AttackTimeline(light);
    expect(t.secondsToImpact).toBeCloseTo(0.1);
    t.update(0.05);
    expect(t.secondsToImpact).toBeCloseTo(0.05);
    t.update(0.2);
    expect(t.secondsToImpact).toBe(0);
  });

  it('erlaubt Cancel nur im Nachlauf ab dem konfigurierten Anteil', () => {
    const t = new AttackTimeline(light);
    expect(t.canCancel('dodge')).toBe(false);
    t.update(0.3); // Trefferzeit vorbei, Nachlauf beginnt
    expect(t.canCancel('dodge')).toBe(false);
    t.update(0.2); // halber Nachlauf
    expect(t.recoveryProgress).toBeCloseTo(0.5);
    expect(t.canCancel('dodge')).toBe(true);
    expect(t.canCancel('light')).toBe(false);
    t.update(0.1);
    expect(t.canCancel('light')).toBe(true);
  });

  it('merkt sich getroffene Ziele, damit jedes Ziel nur einmal getroffen wird', () => {
    const t = new AttackTimeline(light);
    expect(t.markHit('enemy_1')).toBe(true);
    expect(t.markHit('enemy_1')).toBe(false);
    expect(t.markHit('enemy_2')).toBe(true);
  });
});

describe('Combo', () => {
  it('zählt die Kette durch und beginnt nach dem letzten Schlag wieder vorn', () => {
    const c = new Combo(3, 0.6);
    expect(c.take()).toBe(0);
    expect(c.take()).toBe(1);
    expect(c.take()).toBe(2);
    expect(c.take()).toBe(0);
  });

  it('setzt die Kette nach dem Timeout zurück', () => {
    const c = new Combo(3, 0.6);
    c.take();
    c.take();
    c.finish();
    c.update(0.5);
    expect(c.nextIndex).toBe(2);
    c.update(0.2);
    expect(c.nextIndex).toBe(0);
  });

  it('läuft während eines Angriffs nicht ab', () => {
    const c = new Combo(3, 0.6);
    c.take();
    c.update(5);
    expect(c.nextIndex).toBe(1);
  });
});

describe('Dodge', () => {
  const rules = { duration: 0.5, invulnerable: 0.2, perfectWindow: 0.15 };

  it('ist nur in den ersten 0,2 s unverwundbar und endet nach 0,5 s', () => {
    const d = new Dodge(rules);
    expect(d.start(null)).toBe(true);
    expect(d.invulnerable).toBe(true);
    d.update(0.19);
    expect(d.invulnerable).toBe(true);
    d.update(0.02);
    expect(d.invulnerable).toBe(false);
    expect(d.active).toBe(true);
    d.update(0.3);
    expect(d.active).toBe(false);
  });

  it('wird als perfekt gewertet, wenn der Treffer im perfekten Fenster bevorsteht', () => {
    const d = new Dodge(rules);
    d.start(0.1);
    expect(d.perfect).toBe(true);
    d.update(0.6);
    d.start(0.4);
    expect(d.perfect).toBe(false);
  });

  it('startet nicht neu, solange ein Ausweichen läuft', () => {
    const d = new Dodge(rules);
    d.start(null);
    expect(d.start(0.05)).toBe(false);
    expect(d.perfect).toBe(false);
  });
});

describe('Defense', () => {
  const rules = { parryWindow: 0.18, blockHoldSeconds: 0.2 };

  it('ist im Paradefenster offen, solange der Druck höchstens 0,18 s zurückliegt', () => {
    const d = new Defense(rules);
    expect(d.parryOpen).toBe(false);
    d.pressParry();
    d.update(0.1, false);
    expect(d.parryOpen).toBe(true);
    d.update(0.1, false);
    expect(d.parryOpen).toBe(false);
  });

  it('verbraucht das Fenster nach einer Parade', () => {
    const d = new Defense(rules);
    d.pressParry();
    d.consumeParry();
    d.update(0.01, false);
    expect(d.parryOpen).toBe(false);
  });

  it('blockt erst nach der Haltedauer und fällt beim Loslassen zurück', () => {
    const d = new Defense(rules);
    d.update(0.1, true);
    expect(d.blocking).toBe(false);
    d.update(0.15, true);
    expect(d.blocking).toBe(true);
    d.update(0.1, false);
    expect(d.blocking).toBe(false);
  });
});

describe('TimeEffects', () => {
  it('friert während des Hit-Stops ein und lässt danach die Zeit normal laufen', () => {
    const t = new TimeEffects();
    t.addHitStop(0.04);
    expect(t.advance(1 / 60)).toBe(0);
    expect(t.frozen).toBe(true);
    expect(t.advance(1 / 60)).toBe(0);
    expect(t.advance(1 / 60)).toBe(0);
    expect(t.advance(1 / 60)).toBe(1);
  });

  it('verlangsamt für die Zeitlupe auf den eingestellten Faktor', () => {
    const t = new TimeEffects();
    t.addSlowMotion(0.1, 0.35);
    expect(t.advance(0.05)).toBeCloseTo(0.35);
    expect(t.advance(0.05)).toBeCloseTo(0.35);
    expect(t.advance(0.05)).toBe(1);
  });
});
