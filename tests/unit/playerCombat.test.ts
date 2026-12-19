import { describe, expect, it } from 'vitest';
import { PlayerCombat, type CombatInput } from '../../src/combat/PlayerCombat';
import { loadAttacksConfig, loadCombatConfig } from '../../src/data/combatData';

const NONE: CombatInput = {
  light: false,
  heavy: false,
  dodge: false,
  parry: false,
  guardHeld: false,
};
const DT = 1 / 60;

function make(): PlayerCombat {
  const attacks = new Map(loadAttacksConfig().attacks.map((a) => [a.id, a]));
  return new PlayerCombat(loadCombatConfig().player, attacks);
}

/** Simuliert `seconds` Sekunden ohne Eingabe. */
function idle(c: PlayerCombat, seconds: number): void {
  for (let t = 0; t < seconds; t += DT) c.step(DT, NONE, null);
}

describe('PlayerCombat: Angriff und Kombo', () => {
  it('startet mit dem ersten Schlag und reiht den zweiten an', () => {
    const c = make();
    const first = c.step(DT, { ...NONE, light: true }, null).attackStarted;
    expect(first?.id).toBe('light1');
    expect(c.state).toBe('attack');
    idle(c, 0.5); // Angriff vorbei, Nachlauf vorbei
    expect(c.state).toBe('free');
    const second = c.step(DT, { ...NONE, light: true }, null).attackStarted;
    expect(second?.id).toBe('light2');
  });

  it('nimmt Schläge im Vorlauf nicht an', () => {
    const c = make();
    c.step(DT, { ...NONE, light: true }, null);
    const result = c.step(DT, { ...NONE, light: true }, null);
    expect(result.attackStarted).toBeNull();
  });

  it('setzt die Kette nach dem Timeout zurück', () => {
    const c = make();
    c.step(DT, { ...NONE, light: true }, null);
    idle(c, 1.5);
    const again = c.step(DT, { ...NONE, light: true }, null).attackStarted;
    expect(again?.id).toBe('light1');
  });

  it('der schwere Angriff ist eigenständig und setzt die Kette zurück', () => {
    const c = make();
    const heavy = c.step(DT, { ...NONE, heavy: true }, null).attackStarted;
    expect(heavy?.id).toBe('heavy');
    idle(c, 1.5);
    const light = c.step(DT, { ...NONE, light: true }, null).attackStarted;
    expect(light?.id).toBe('light1');
  });

  it('sperrt die Bewegung im Vorlauf und in der Trefferzeit', () => {
    const c = make();
    c.step(DT, { ...NONE, light: true }, null);
    expect(c.movementLocked).toBe(true);
    idle(c, 0.5);
    expect(c.movementLocked).toBe(false);
  });
});

describe('PlayerCombat: Ausweichen', () => {
  it('bricht einen Angriff im Nachlauf ab und weicht aus', () => {
    const c = make();
    c.step(DT, { ...NONE, light: true }, null);
    idle(c, 0.35); // Nachlauf läuft, Cancel in Ausweichen ab 60 % möglich
    const result = c.step(DT, { ...NONE, dodge: true }, null);
    expect(result.dodgeStarted).toBe(true);
    expect(c.state).toBe('dodge');
  });

  it('bricht nicht im Vorlauf ab', () => {
    const c = make();
    c.step(DT, { ...NONE, light: true }, null);
    const result = c.step(DT, { ...NONE, dodge: true }, null);
    expect(result.dodgeStarted).toBe(false);
    expect(c.state).toBe('attack');
  });

  it('meldet perfektes Ausweichen, wenn der Treffer kurz bevorsteht', () => {
    const c = make();
    expect(c.step(DT, { ...NONE, dodge: true }, 0.1).perfectDodge).toBe(true);
  });

  it('ist beim Ausweichen unverwundbar, danach nicht mehr', () => {
    const c = make();
    c.step(DT, { ...NONE, dodge: true }, null);
    expect(c.defenderState().invulnerable).toBe(true);
    idle(c, 0.3);
    expect(c.defenderState().invulnerable).toBe(false);
  });
});

describe('PlayerCombat: Treffer und Zustände', () => {
  it('verliert bei einem Treffer Leben und wird kurz getroffen', () => {
    const c = make();
    c.applyHit({ kind: 'hit', damage: 20, stanceDamage: 0, knockback: 0 });
    expect(c.vitals.health).toBe(80);
    expect(c.state).toBe('hurt');
    idle(c, 0.3);
    expect(c.state).toBe('free');
  });

  it('gewinnt bei einer Parade Adrenalin und verbraucht das Paradefenster', () => {
    const c = make();
    c.step(DT, { ...NONE, parry: true }, null);
    expect(c.defenderState().parryOpen).toBe(true);
    c.applyHit({ kind: 'parried' });
    expect(c.adrenaline.value).toBe(1);
    expect(c.defenderState().parryOpen).toBe(false);
  });

  it('Block hält länger als die Haltedauer und fällt beim Loslassen zurück', () => {
    const c = make();
    for (let t = 0; t < 0.3; t += DT) c.step(DT, { ...NONE, guardHeld: true }, null);
    expect(c.state).toBe('guard');
    c.step(DT, NONE, null);
    expect(c.state).toBe('free');
  });

  it('wird nach gebrochener Haltung kurz wehrlos und erholt sich danach', () => {
    const c = make();
    c.applyHit({ kind: 'hit', damage: 0, stanceDamage: 100, knockback: 0 });
    expect(c.state).toBe('stagger');
    expect(c.movementLocked).toBe(true);
    idle(c, 2.5);
    expect(c.state).toBe('free');
    expect(c.vitals.stance).toBe(c.vitals.maxStance);
  });

  it('ist nach dem Tod handlungsunfähig und wird durch reset wieder frei', () => {
    const c = make();
    c.applyHit({ kind: 'hit', damage: 1000, stanceDamage: 0, knockback: 0 });
    expect(c.state).toBe('dead');
    expect(c.step(DT, { ...NONE, light: true }, null).attackStarted).toBeNull();
    c.reset();
    expect(c.state).toBe('free');
    expect(c.vitals.health).toBe(c.vitals.maxHealth);
  });
});
