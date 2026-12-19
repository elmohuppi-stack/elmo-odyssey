import { describe, expect, it } from 'vitest';
import {
  loadAnimationsConfig,
  loadCameraConfig,
  loadControlsConfig,
  loadGameConfig,
  loadPlayerConfig,
  loadTestWorld,
  parseAnimationsConfig,
  parseCameraConfig,
  parseGameConfig,
  parsePlayerConfig,
  parseTestWorld,
  parseLookConfig,
} from '../../src/data/loadData';
import lookJson from '../../src/data/look.json';
import configJson from '../../src/data/config.json';
import playerJson from '../../src/data/player.json';
import cameraJson from '../../src/data/camera.json';
import animationsJson from '../../src/data/animations.json';
import testWorldJson from '../../src/data/testWorld.json';

describe('Daten in src/data', () => {
  it('alle Dateien sind gültig', () => {
    expect(() => loadGameConfig()).not.toThrow();
    expect(() => loadControlsConfig()).not.toThrow();
    expect(() => loadPlayerConfig()).not.toThrow();
    expect(() => loadCameraConfig()).not.toThrow();
    expect(() => loadAnimationsConfig()).not.toThrow();
    expect(() => loadTestWorld()).not.toThrow();
  });

  it('weist ungültige Werte mit Pfad zurück', () => {
    const broken = structuredClone(configJson);
    broken.simulation.hz = -60;
    expect(() => parseGameConfig(broken)).toThrow(/simulation\.hz/);
  });

  it('lehnt eine Farbe ohne Hex-Format ab', () => {
    const broken = structuredClone(lookJson);
    broken.sky.zenith = 'blau';
    expect(() => parseLookConfig(broken)).toThrow(/sky\.zenith/);
  });

  it('lehnt Spielerwerte außerhalb des Bereichs ab', () => {
    const broken = structuredClone(playerJson);
    broken.controller.maxSlopeClimbDeg = 120;
    expect(() => parsePlayerConfig(broken)).toThrow(/maxSlopeClimbDeg/);
  });

  it('lehnt eine verdrehte Neigungsgrenze der Kamera ab', () => {
    const broken = structuredClone(cameraJson);
    broken.pitchLimitsDeg = [60, -20];
    expect(() => parseCameraConfig(broken)).toThrow(/pitchLimitsDeg/);
  });

  it('lehnt Keyframes in falscher Reihenfolge ab', () => {
    const broken = structuredClone(animationsJson);
    const keys = broken.clips.walk.keys;
    keys.reverse();
    expect(() => parseAnimationsConfig(broken)).toThrow(/sortiert/);
  });

  it('lehnt einen Zustand ohne vorhandenen Clip ab', () => {
    const broken = structuredClone(animationsJson);
    broken.stateClips.run = 'gibtsNicht';
    expect(() => parseAnimationsConfig(broken)).toThrow(/gibtsNicht/);
  });

  it('lehnt eine Testwelt mit Quader ohne Maße ab', () => {
    const broken = structuredClone(testWorldJson);
    // @ts-expect-error absichtlich ungültig
    broken.boxes[0].halfExtents = [1, 1];
    expect(() => parseTestWorld(broken)).toThrow(/halfExtents/);
  });
});
