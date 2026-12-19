import { describe, expect, it } from 'vitest';
import { loadLookConfig, parseLookConfig } from '../../src/data/loadData';
import { loadEnemiesConfig } from '../../src/data/combatData';
import { validateLookReferences } from '../../src/data/lookSchemas';
import lookJson from '../../src/data/look.json';

describe('look.json', () => {
  it('ist gültig und hat ein Outfit für jeden Gegnertyp', () => {
    const look = loadLookConfig();
    const ids = loadEnemiesConfig().enemies.map((e) => e.id);
    expect(() => {
      validateLookReferences(look, ids);
    }).not.toThrow();
  });

  it('meldet Gegner ohne Outfit', () => {
    expect(() => {
      validateLookReferences(loadLookConfig(), ['archer']);
    }).toThrow(/archer/);
  });

  it('lehnt eine unbekannte Helmform ab', () => {
    const broken = structuredClone(lookJson) as { figures: { player: { helmet: string } } };
    broken.figures.player.helmet = 'topf';
    expect(() => parseLookConfig(broken)).toThrow(/figures\.player\.helmet/);
  });

  it('lehnt Dunst mit far <= near ab', () => {
    const broken = structuredClone(lookJson);
    broken.fog.far = 10;
    broken.fog.near = 20;
    expect(() => parseLookConfig(broken)).toThrow(/fog/);
  });

  it('lehnt eine fehlende Metallfarbe ab', () => {
    const broken = structuredClone(lookJson) as {
      figures: { player: { metal: Record<string, unknown> } };
    };
    delete broken.figures.player.metal.color;
    expect(() => parseLookConfig(broken)).toThrow(/metal\.color/);
  });
});
