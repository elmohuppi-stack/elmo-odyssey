import { describe, expect, it } from 'vitest';
import {
  loadAttacksConfig,
  loadArenaConfig,
  loadCombatConfig,
  loadEnemiesConfig,
  parseArenaConfig,
  parseAttacksConfig,
  parseCombatConfig,
  parseEnemiesConfig,
  validateCombatReferences,
} from '../../src/data/combatData';
import { loadAnimationsConfig } from '../../src/data/loadData';

describe('Kampfdaten', () => {
  it('laden und bestehen die Schemas', () => {
    expect(() => loadAttacksConfig()).not.toThrow();
    expect(() => loadCombatConfig()).not.toThrow();
    expect(() => loadEnemiesConfig()).not.toThrow();
    expect(() => loadArenaConfig()).not.toThrow();
  });

  it('haben konsistente Querverweise', () => {
    expect(() => { validateCombatReferences(
        loadAttacksConfig(),
        loadCombatConfig(),
        loadEnemiesConfig(),
        loadArenaConfig(),
        loadAnimationsConfig(),
      ); },
    ).not.toThrow();
  });

  it('weisen doppelte Angriffs-IDs ab', () => {
    const attack = loadAttacksConfig().attacks[0];
    expect(() => parseAttacksConfig({ attacks: [attack, attack] })).toThrow(/Doppelte/);
  });

  it('weisen Cancel-Anteile außerhalb von 0–1 ab', () => {
    const raw = structuredClone(loadAttacksConfig());
    const first = raw.attacks[0];
    if (!first) throw new Error('fixture');
    first.cancelInto.dodge = 1.5;
    expect(() => parseAttacksConfig(raw)).toThrow();
  });

  it('weisen eine leere Kombo ab', () => {
    const raw = structuredClone(loadCombatConfig());
    raw.player.lightChain = [];
    expect(() => parseCombatConfig(raw)).toThrow();
  });

  it('weisen Gegnertypen ohne Angriff ab', () => {
    expect(() =>
      parseEnemiesConfig({
        enemies: [
          {
            id: 'x',
            maxHealth: 10,
            maxStance: 0,
            moveSpeed: 1,
            detectRange: 5,
            attackRange: 1,
            cooldownSeconds: 0,
            staggerSeconds: 0,
            tint: '#000000',
          },
        ],
      }),
    ).toThrow();
  });

  it('erkennen unbekannte Gegner in Wellen', () => {
    const arena = structuredClone(loadArenaConfig());
    arena.waves.push({ enemies: ['archer'] });
    expect(() => { validateCombatReferences(
        loadAttacksConfig(),
        loadCombatConfig(),
        loadEnemiesConfig(),
        parseArenaConfig(arena),
        loadAnimationsConfig(),
      ); },
    ).toThrow(/archer/);
  });

  it('erkennen Angriffe, deren Clip fehlt', () => {
    const attacks = structuredClone(loadAttacksConfig());
    const first = attacks.attacks[0];
    if (!first) throw new Error('fixture');
    first.pose = 'nicht_vorhanden';
    expect(() => { validateCombatReferences(
        attacks,
        loadCombatConfig(),
        loadEnemiesConfig(),
        loadArenaConfig(),
        loadAnimationsConfig(),
      ); },
    ).toThrow(/nicht_vorhanden/);
  });
});
