import { describe, expect, it } from 'vitest';
import { loadControlsConfig, loadGameConfig, parseGameConfig } from '../../src/data/loadData';
import configJson from '../../src/data/config.json';

describe('Daten in src/data', () => {
  it('config.json ist gültig', () => {
    expect(() => loadGameConfig()).not.toThrow();
  });

  it('controls.json ist gültig', () => {
    expect(() => loadControlsConfig()).not.toThrow();
  });

  it('weist ungültige Werte mit Pfad zurück', () => {
    const broken = structuredClone(configJson);
    broken.simulation.hz = -60;

    expect(() => parseGameConfig(broken)).toThrow(/simulation\.hz/);
  });

  it('lehnt eine Farbe ohne Hex-Format ab', () => {
    const broken = structuredClone(configJson);
    broken.sandbox.cube.color = 'orange';

    expect(() => parseGameConfig(broken)).toThrow(/sandbox\.cube\.color/);
  });
});
